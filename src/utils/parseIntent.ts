import {
  VoiceIntent,
  VoiceSlots,
  VOICE_FALLBACK_SUGGESTIONS,
  VOICE_SYNONYMS,
} from '../contants/voice';
import { normalizeVoiceText } from './normalizeVoiceText';
import { extractPriceSlot, extractSlotsForProduct } from './extractSlots';

export type ParsedVoiceCommand = {
  intent: VoiceIntent;
  slots: VoiceSlots;
  confidence: number;
  raw: string;
  normalized: string;
  suggestions?: string[];
};

const scoreIntent = (
  matchesOrDistance: boolean | number,
  maxDistanceOrBase: number = 0.6,
  base?: number,
): number => {
  if (typeof matchesOrDistance === 'boolean') {
    const matches = matchesOrDistance;
    const b = maxDistanceOrBase as number;
    return matches ? b : 0;
  }
  const distance = matchesOrDistance as number;
  const maxDistance = maxDistanceOrBase as number;
  const baseVal = base ?? 0.6;
  if (maxDistance <= 0) return baseVal;
  const proximity = 1 - Math.min(distance, maxDistance) / maxDistance;
  return Math.max(0, Math.min(1, baseVal + (1 - baseVal) * proximity));
};

const CONFIDENCE_THRESHOLD = 0.65;

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasAnySynonym = (text: string, list: readonly string[]) => {
  if (list.length === 0) return false;
  const pattern = list.map(escapeRegExp).join('|');
  return new RegExp(`\\b(${pattern})\\b`).test(text);
};

const intentKeywordSet: Set<string> = new Set([
  ...VOICE_SYNONYMS.add,
  ...VOICE_SYNONYMS.delete,
  ...VOICE_SYNONYMS.change,
]);

const isIntentBoundary = (token: string) =>
  hasAnySynonym(token, [
    ...VOICE_SYNONYMS.add,
    ...VOICE_SYNONYMS.delete,
    ...VOICE_SYNONYMS.change,
    ...VOICE_SYNONYMS.decrease,
  ]);

const splitByIntentKeywords = (normalized: string): string[] => {
  const tokens = normalized.split(' ').filter(Boolean);
  const segments: string[] = [];
  let current: string[] = [];

  tokens.forEach(token => {
    if (isIntentBoundary(token) && current.length > 0) {
      segments.push(current.join(' '));
      current = [token];
      return;
    }
    current.push(token);
  });

  if (current.length > 0) {
    segments.push(current.join(' '));
  }

  return segments;
};

const isActionKeywordPresent = (normalized: string): boolean => {
  return normalized.split(' ').some(token => isIntentBoundary(token));
};

const splitByProductQty = (normalized: string): string[] => {
  const tokens = normalized.split(' ').filter(Boolean);
  const segments: string[] = [];
  let current: string[] = [];

  let i = 0;
  while (i < tokens.length) {
    const qtyRead = readQtyAt(tokens, i);
    if (qtyRead !== null) {
      for (let j = 0; j < qtyRead.tokensConsumed; j++) {
        current.push(tokens[i + j]);
      }
      segments.push(current.join(' '));
      current = [];
      i += qtyRead.tokensConsumed;
    } else {
      current.push(tokens[i]);
      i++;
    }
  }

  if (current.length > 0) {
    segments.push(current.join(' '));
  }

  return segments;
};

/**
 * Handles the cross-segment add pattern where products appear before the
 * action keyword:  PRODUCT(S) + (semua) + ADD_KEYWORD + QTY
 *
 * Examples:
 *   "ayam goreng tambahin 4"          → segments: ["ayam goreng", "tambahin 4"]
 *   "ikan nasi semuanya tambahin 3"   → segments: ["ikan nasi semuanya", "tambahin 3"]
 *
 * Without this merger, splitByIntentKeywords separates products from their
 * quantity, causing qty=1 for every product instead of the intended value.
 */
const tryMergeCrossSegmentAdd = (
  segments: string[],
  productNames?: string[],
): ParsedVoiceCommand[] | null => {
  console.log("segments.length ", segments.length);
  console.log("segments", segments);
  
  if (segments.length < 2 || !productNames || productNames.length === 0) return null;

  // Only merge when the LAST segment has an add keyword
  const lastSegment = segments[segments.length - 1];
  const normalizedLast = normalizeVoiceText(lastSegment);

  console.log(
  'add keyword?',
  hasAnySynonym(normalizedLast, VOICE_SYNONYMS.add),
  normalizedLast,
);

  if (!hasAnySynonym(normalizedLast, VOICE_SYNONYMS.add)) return null;

  // All previous segments must be product-only (no action keywords)
  const productSegments = segments.slice(0, -1);
  const hasAnyAction = productSegments.some(seg => {
    const n = normalizeVoiceText(seg);
    return (
      hasAnySynonym(n, VOICE_SYNONYMS.add) ||
      hasAnySynonym(n, VOICE_SYNONYMS.delete) ||
      hasAnySynonym(n, VOICE_SYNONYMS.change)
    );
  });
  if (hasAnyAction) return null;

  // Extract qty from the add-keyword segment
  const addTokens = normalizedLast.split(' ').filter(Boolean);
  let mergeQty: number | null = null;
  for (let i = 0; i < addTokens.length; i++) {
    const qtyRead = readQtyAt(addTokens, i);
    if (qtyRead !== null) {
      mergeQty = qtyRead.qty;
      break;
    }
  }
  if (mergeQty === null) return null;

  // Merge product segments and strip bulk keywords (semua, semuanya, etc.)
  const productText = productSegments.join(' ');
  const normalizedProductText = normalizeVoiceText(productText);
  const BULK_STRIP = /\b(semua|semuanya|masing-masing|masing masing|tiap-tiap|tiap tiap|tiap|all|each|rata-rata|rata rata|rata)\b/gi;
  const cleanProductText = normalizedProductText.replace(BULK_STRIP, ' ').replace(/\s+/g, ' ').trim();

  if (!cleanProductText) return null;

  const productCommands = extractAddCommandsByProducts(cleanProductText, productNames);
  if (productCommands.length === 0) return null;

  // Apply the extracted qty to every matched product
  return productCommands.map(cmd => ({
    ...cmd,
    slots: { ...cmd.slots, qty: mergeQty as number },
  }));
};

const WORD_TO_NUM: Record<string, number> = {
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  selusin: 12,
  lusin: 12,
};

export const hasQtyToken = (normalized: string): boolean => {
  if (/\b\d+(?:[.,]\d+)?\b/.test(normalized)) return true;
  const tokens = normalized.split(' ').filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    if (parseIndonesianNumberAt(tokens, i) !== null) return true;
  }
  return false;
};

// const parseQtyToken = (token: string): number | null => {
//   if (!token) return null;
//   const lower = token.toLowerCase();
//   if (WORD_TO_NUM[lower] != null) return WORD_TO_NUM[lower];
//   if (!/^\d+(?:[.,]\d+)?$/.test(token)) return null;
//   const value = Number(token.replace(',', '.'));
//   return Number.isFinite(value) ? value : null;
// };

type ProductCandidate = {
  name: string;
  normalized: string;
  wordCount: number;
};

type ProductMatchSpan = {
  match: ProductCandidate;
  start: number;
  length: number;
};

const buildProductCandidates = (productNames: string[]): ProductCandidate[] => {
  return productNames
    .map(name => {
      const normalized = normalizeVoiceText(name);
      return {
        name,
        normalized,
        wordCount: normalized.split(' ').filter(Boolean).length,
      };
    })
    .filter(candidate => candidate.normalized.length > 0);
};

const levenshteinDistance = (a: string, b: string): number => {
  if (a === b) return 0;
  if (!a) return b.length;
  if (!b) return a.length;

  const dp = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );

  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }

  return dp[a.length][b.length];
};

const isDistanceAcceptable = (distance: number, length: number): boolean => {
  const threshold = Math.max(1, Math.round(length * 0.25));
  return distance <= threshold;
};

let _useLevenshtein = true;

const findBestProductMatch = (
  phrase: string,
  candidates: ProductCandidate[],
): { match: ProductCandidate; distance: number } | null => {
  if (!_useLevenshtein) {
    // Exact match only — no Levenshtein fallback
    const exact = candidates.find(c => c.normalized === phrase);
    return exact ? { match: exact, distance: 0 } : null;
  }

  let best: ProductCandidate | null = null;
  let bestDistance = Infinity;

  candidates.forEach(candidate => {
    const distance = levenshteinDistance(phrase, candidate.normalized);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  });

  if (!best) return null;
  return isDistanceAcceptable(bestDistance, phrase.length)
    ? { match: best, distance: bestDistance }
    : null;
};

const extractAddCommandsByProducts = (
  normalized: string,
  productNames?: string[],
): ParsedVoiceCommand[] => {
  if (!productNames || productNames.length === 0) return [];

  const candidates = buildProductCandidates(productNames);
  if (candidates.length === 0) return [];

  const maxWords = Math.max(...candidates.map(item => item.wordCount));
  const tokens = normalized.split(' ').filter(Boolean);
  const results: ParsedVoiceCommand[] = [];

  let index = 0;
  while (index < tokens.length) {
    let matched = false;
    for (
      let len = Math.min(maxWords, tokens.length - index);
      len >= 1;
      len -= 1
    ) {
      const phraseTokens = tokens.slice(index, index + len);
      if (phraseTokens.some(token => parseQtyToken(token) != null)) {
        continue;
      }
      const phrase = phraseTokens.join(' ');
      const matchObj = findBestProductMatch(phrase, candidates);
      if (matchObj) {
        const { match, distance } = matchObj;
        const maxDistance = Math.max(phrase.length, match.normalized.length);
        results.push({
          intent: 'add_product',
          slots: { product_name: match.name, qty: 1 },
          confidence: scoreIntent(distance, maxDistance, 0.7),
          raw: phrase,
          normalized: phrase,
        });
        index += len;
        matched = true;
        break;
      }
    }

    if (!matched) {
      index += 1;
    }
  }

  return results;
};

const matchAllQtyPattern = (text: string): { remainingText: string; qty: number } | null => {
  const BULK_KEYWORDS = [
    'semuanya',
    'semua',
    'masing-masing',
    'masing masing',
    'tiap-tiap',
    'tiap tiap',
    'tiap',
    'all',
    'each',
    'rata-rata',
    'rata rata',
    'rata',
  ];

  const sortedKeywords = [...BULK_KEYWORDS].sort((a, b) => b.length - a.length);
  
  let matchIndex = -1;
  let matchLength = 0;

  for (const keyword of sortedKeywords) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    const match = text.match(regex);
    if (match && match.index !== undefined) {
      if (matchIndex === -1 || match.index < matchIndex) {
        matchIndex = match.index;
        matchLength = match[0].length;
      }
    }
  }

  if (matchIndex === -1) return null;

  const leftText = text.substring(0, matchIndex).trim();
  const rightText = text.substring(matchIndex + matchLength).trim();

  const leftTokens = leftText.split(/\s+/).filter(Boolean);
  const rightTokens = rightText.split(/\s+/).filter(Boolean);

  const CONNECTOR_WORDS = new Set([
    'jadi', 'minta', 'dibikin', 'dibuat', 'set', 'di-set', 'ada',
    ...VOICE_SYNONYMS.add,
    ...VOICE_SYNONYMS.change,
    'sebanyak', 'jumlah', 'jumlahnya', 'itu', 'buat', 'dapet', 'dapat',
    'ya', 'deh', 'sih', 'dong', 'porsi', 'pcs', 'biji', 'buah', 'piring',
    'mangkok', 'bungkus', 'gelas', 'cup', 'item', 'paket', 'untuk', 'ke',
    'maupun', 'dan', 'sama', 'juga', 'tolong', 'silakan', 'mohon', 'bikin',
    'buatkan', 'jadikan'
  ]);

  // 1. Try to find qty in rightTokens first (e.g., "semuanya 20")
  let rightQty: number | null = null;
  let rightQtyStartIdx = -1;
  let rightQtyLength = 0;

  for (let i = 0; i < rightTokens.length; i++) {
    const token = rightTokens[i].toLowerCase();
    const parsed = readQtyAt(rightTokens, i);
    if (parsed !== null) {
      rightQty = parsed.qty;
      rightQtyStartIdx = i;
      rightQtyLength = parsed.tokensConsumed;
      break;
    }
    if (!CONNECTOR_WORDS.has(token)) {
      break;
    }
  }

  if (rightQty !== null) {
    let afterQtyIdx = rightQtyStartIdx + rightQtyLength;
    while (afterQtyIdx < rightTokens.length && CONNECTOR_WORDS.has(rightTokens[afterQtyIdx].toLowerCase())) {
      afterQtyIdx++;
    }
    const remainingRight = rightTokens.slice(afterQtyIdx).join(' ');
    const remainingText = [leftText, remainingRight].filter(Boolean).join(' ');
    return { remainingText, qty: rightQty };
  }

  // 2. Try to find qty in leftTokens (e.g., "20 semuanya")
  let leftQty: number | null = null;
  let leftQtyStartIdx = -1;
  let leftQtyLength = 0;

  let endIdx = leftTokens.length - 1;
  while (endIdx >= 0 && CONNECTOR_WORDS.has(leftTokens[endIdx].toLowerCase())) {
    endIdx--;
  }

  for (let start = endIdx; start >= Math.max(0, endIdx - 4); start--) {
    const parsed = readQtyAt(leftTokens, start);
    if (parsed !== null && start + parsed.tokensConsumed - 1 === endIdx) {
      leftQty = parsed.qty;
      leftQtyStartIdx = start;
      leftQtyLength = parsed.tokensConsumed;
      break;
    }
  }

  if (leftQty !== null) {
    const remainingLeft = leftTokens.slice(0, leftQtyStartIdx).join(' ');
    const remainingText = [remainingLeft, rightText].filter(Boolean).join(' ');
    return { remainingText, qty: leftQty };
  }

  return null;
};

const extractAddCommandsByProductsWithQty = (
  normalized: string,
  productNames?: string[],
  isAdd: Boolean = true,
): ParsedVoiceCommand[] => {
  if (!productNames || productNames.length === 0) return [];

  // Check for the "semuanya Q" pattern
  const allQtyMatch = matchAllQtyPattern(normalized);
  if (allQtyMatch) {
    const baseCommands = extractAddCommandsByProducts(
      allQtyMatch.remainingText,
      productNames,
    );
    if (baseCommands.length > 0) {
      return baseCommands.map(cmd => ({
        ...cmd,
        slots: {
          ...cmd.slots,
          qty: allQtyMatch.qty,
        },
      }));
    }
  }

  const candidates = buildProductCandidates(productNames);
  if (candidates.length === 0) return [];

  const maxWords = Math.max(...candidates.map(item => item.wordCount));
  const tokens = normalized.split(' ').filter(Boolean);
  const results: ParsedVoiceCommand[] = [];

  // detect qty-first mode: first token(s) form a number
  const firstQty = readQtyAt(tokens, 0);
  const qtyFirstMode = firstQty !== null;

  let index = 0;
  let pendingQty: number | null = null;
  let pendingQtyTokens = 0;

  while (index < tokens.length) {
    // consume a leading qty if present
    const qtyRead = readQtyAt(tokens, index);
    if (qtyRead !== null) {
      pendingQty = qtyRead.qty;
      pendingQtyTokens = qtyRead.tokensConsumed;
      index += qtyRead.tokensConsumed;
      continue;
    }

    let matched = false;
    for (
      let len = Math.min(maxWords, tokens.length - index);
      len >= 1;
      len -= 1
    ) {
      const phraseTokens = tokens.slice(index, index + len);
      // skip phrase windows that contain a number token
      if (phraseTokens.some(t => readQtyAt([t], 0) !== null)) continue;

      const phrase = phraseTokens.join(' ');
      const matchObj = findBestProductMatch(phrase, candidates);
      if (matchObj) {
        const { match, distance } = matchObj;
        let qty = pendingQty ?? 1;
        pendingQty = null;
        pendingQtyTokens = 0;

        // qty-after mode: read multi-token qty that follows the product
        if (!qtyFirstMode) {
          const afterQty = readQtyAt(tokens, index + len);
          if (afterQty !== null) {
            qty = afterQty.qty;
            index += afterQty.tokensConsumed; // skip the qty tokens
          }
        }

        const maxDistance = Math.max(phrase.length, match.normalized.length);
        results.push({
          intent: isAdd ? 'add_product' : 'edit_quantity',
          slots: { product_name: match.name, qty },
          confidence: scoreIntent(distance, maxDistance, 0.7),
          raw: phrase,
          normalized: phrase,
        });
        index += len;
        matched = true;
        break;
      }
    }

    if (!matched) {
      index += 1;
    }
  }

  return results;
};

const findFirstProductMatch = (
  normalized: string,
  productNames?: string[],
): ProductCandidate | null => {
  if (!productNames || productNames.length === 0) return null;

  const candidates = buildProductCandidates(productNames);
  if (candidates.length === 0) return null;

  const maxWords = Math.max(...candidates.map(item => item.wordCount));
  const tokens = normalized.split(' ').filter(Boolean);

  let index = 0;
  while (index < tokens.length) {
    for (
      let len = Math.min(maxWords, tokens.length - index);
      len >= 1;
      len -= 1
    ) {
      const phrase = tokens.slice(index, index + len).join(' ');
      const matchObj = findBestProductMatch(phrase, candidates);
      if (matchObj) {
        return matchObj.match;
      }
    }
    index += 1;
  }

  return null;
};

const findFirstProductMatchSpan = (
  normalized: string,
  productNames?: string[],
): ProductMatchSpan | null => {
  if (!productNames || productNames.length === 0) return null;

  const candidates = buildProductCandidates(productNames);
  if (candidates.length === 0) return null;

  const maxWords = Math.max(...candidates.map(item => item.wordCount));
  const tokens = normalized.split(' ').filter(Boolean);

  let index = 0;
  while (index < tokens.length) {
    for (
      let len = Math.min(maxWords, tokens.length - index);
      len >= 1;
      len -= 1
    ) {
      const phrase = tokens.slice(index, index + len).join(' ');
      const matchObj = findBestProductMatch(phrase, candidates);
      if (matchObj) {
        return {
          match: matchObj.match,
          start: index,
          length: len,
        };
      }
    }
    index += 1;
  }

  return null;
};

const removeTokenIndices = (tokens: string[], indices: Set<number>): string => {
  return tokens
    .filter((_, idx) => !indices.has(idx))
    .join(' ')
    .trim();
};

const parseIntentWithProducts = (
  rawText: string,
  productNames?: string[],
): ParsedVoiceCommand => {
  const normalized = normalizeVoiceText(rawText);

  const isAdd = hasAnySynonym(normalized, VOICE_SYNONYMS.add);
  const isDecrease = hasAnySynonym(normalized, VOICE_SYNONYMS.decrease);
  const isDelete = hasAnySynonym(normalized, VOICE_SYNONYMS.delete);
  const isChange = hasAnySynonym(normalized, VOICE_SYNONYMS.change);
  const hasPrice = hasAnySynonym(normalized, VOICE_SYNONYMS.price);
  const baseSlots = extractSlotsForProduct(normalized);

  const productMatch = findFirstProductMatch(normalized, productNames);
  const matchedName = productMatch?.name;

  if ((isDelete || isChange) && !matchedName) {
    return {
      intent: 'unknown',
      slots: {},
      confidence: 0,
      raw: rawText,
      normalized,
      suggestions: VOICE_FALLBACK_SUGGESTIONS,
    };
  }

  if (matchedName) {
    baseSlots.product_name = matchedName;
  } else if (productNames && productNames.length > 0) {
    baseSlots.product_name = undefined;
  }

  // Inside parseIntentWithProducts, replace the isAdd block:
  console.log("isAdd2 ", isAdd);
  console.log("matchedName3 ", matchedName);
if (isAdd && (matchedName !== undefined)) {
  if (baseSlots.qty == null) {
    // re-derive qty from normalized using multi-token parser
    const tokens = normalized.split(' ').filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
      const qtyRead = readQtyAt(tokens, i);
      if (qtyRead !== null) {
        baseSlots.qty = qtyRead.qty;
        break;
      }
    }
    if (baseSlots.qty == null) baseSlots.qty = 1;
  }
  console.log("add 1");
  console.log("matchedName ", matchedName);
  return {
    intent: 'add_product',
    slots: baseSlots,
    confidence: scoreIntent(true, 0.8),
    raw: rawText,
    normalized,
  };
}

  if (isDecrease) {
    if (baseSlots.qty == null) {
      const tokens = normalized.split(' ').filter(Boolean);
      for (let i = 0; i < tokens.length; i++) {
        const qtyRead = readQtyAt(tokens, i);
        if (qtyRead !== null) {
          baseSlots.qty = qtyRead.qty;
          break;
        }
      }
      if (baseSlots.qty == null) baseSlots.qty = 1;
    }
    return {
      intent: 'decrease_product',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.8),
      raw: rawText,
      normalized,
    };
  }

  if (isDelete) {
    return {
      intent: 'delete_product',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.8),
      raw: rawText,
      normalized,
    };
  }

  // if (isChange && hasPrice) {
  //   baseSlots.price = extractPriceSlot(normalized);
  //   return {
  //     intent: 'change_price',
  //     slots: baseSlots,
  //     confidence: scoreIntent(true, 0.75),
  //     raw: rawText,
  //     normalized,
  //   };
  // }

  const hasImplicitSetQty = /\bjadi\b/.test(normalized) && baseSlots.qty != null;
  if (hasImplicitSetQty) {
    return {
      intent: 'edit_quantity',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.7),
      raw: rawText,
      normalized,
    };
  }

  if (isChange) {
    return {
      intent: 'edit_quantity',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.75),
      raw: rawText,
      normalized,
    };
  }

  if (baseSlots.product_name) {
    if (baseSlots.qty == null) {
      baseSlots.qty = 1;
    }
    return {
      intent: 'add_product',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.6),
      raw: rawText,
      normalized,
    };
  }

  return {
    intent: 'unknown',
    slots: {},
    confidence: 0,
    raw: rawText,
    normalized,
    suggestions: VOICE_FALLBACK_SUGGESTIONS,
  };
};

export const parseIntent = (rawText: string): ParsedVoiceCommand => {
  const normalized = normalizeVoiceText(rawText);

  const isAdd = hasAnySynonym(normalized, VOICE_SYNONYMS.add);
  const isDelete = hasAnySynonym(normalized, VOICE_SYNONYMS.delete);
  const isChange = hasAnySynonym(normalized, VOICE_SYNONYMS.change);
  const hasQty = hasAnySynonym(normalized, VOICE_SYNONYMS.qty);
  const hasPrice = hasAnySynonym(normalized, VOICE_SYNONYMS.price);
  const baseSlots = extractSlotsForProduct(normalized);

  if (isAdd) {
    if (baseSlots.qty == null) {
      baseSlots.qty = 1;
    }

  console.log("add 2");
    return {
      intent: 'add_product',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.8),
      raw: rawText,
      normalized,
    };
  }

  if (isDelete) {
    return {
      intent: 'delete_product',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.8),
      raw: rawText,
      normalized,
    };
  }

  if (isChange && hasPrice) {
    baseSlots.price = extractPriceSlot(normalized);
    return {
      intent: 'change_price',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.75),
      raw: rawText,
      normalized,
    };
  }

    if (isChange) {
    return {
      intent: 'edit_quantity',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.75),
      raw: rawText,
      normalized,
    };
  }

  if (baseSlots.product_name) {
    if (baseSlots.qty == null) {
      baseSlots.qty = 1;
    }
    return {
      intent: 'add_product',
      slots: baseSlots,
      confidence: scoreIntent(true, 0.6),
      raw: rawText,
      normalized,
    };
  }

  return {
    intent: 'unknown',
    slots: {},
    confidence: 0,
    raw: rawText,
    normalized,
    suggestions: VOICE_FALLBACK_SUGGESTIONS,
  };
};

const splitGapAtBoundary = (gapTokens: string[]): { left: string[]; right: string[] } => {
  const boundaryIdx = gapTokens.findIndex(isIntentBoundary);
  if (boundaryIdx === -1) {
    return { left: gapTokens, right: [] };
  }
  return {
    left: gapTokens.slice(0, boundaryIdx),
    right: gapTokens.slice(boundaryIdx),
  };
};

/**
 * Product-anchored command parser. Instead of splitting on intent
 * keywords first (which breaks when the product is mentioned before
 * the intent, e.g. "ayam goreng tambahin 12"), this scans the whole
 * utterance for product spans and assigns the surrounding intent/qty
 * tokens to whichever product they're adjacent to.
 *
 * Rule: only the FIRST product span gets to claim tokens before it.
 * Every span's "after" context runs up to the start of the next
 * product span (or end of string for the last one). This is why it
 * naturally handles chained commands:
 *
 *   ayam tambahin 2 es teh hapus kopi tambahin 3
 *   └─product0─┘└──gap0(after p0)──┘└product1┘└gap1(after p1)┘└product2┘└─gap2(after p2)─┘
 *
 * gap0 -> belongs to ayam      -> add, qty 2
 * gap1 -> belongs to es teh    -> delete
 * gap2 -> belongs to kopi      -> add, qty 3
 */
const parseProductAnchoredCommands = (
  normalized: string,
  productNames?: string[],
): ParsedVoiceCommand[] | null => {
  if (!productNames || productNames.length === 0) return null;

  const candidates = buildProductCandidates(productNames);
  if (candidates.length === 0) return null;

  const tokens = normalized.split(' ').filter(Boolean);
  if (tokens.length === 0) return null;

    // ── Bulk pattern: "ayam goreng ikan semuanya 12" ────────────────────
  const bulkMatch = matchAllQtyPattern(normalized);
  if (bulkMatch) {
    const baseCommands = extractAddCommandsByProducts(
      bulkMatch.remainingText,
      productNames,
    );
    if (baseCommands.length > 0) {
      // Determine intent: explicit keyword wins, otherwise default to edit_quantity
      const isExplicitAdd = hasAnySynonym(normalized, VOICE_SYNONYMS.add);
      const isExplicitChange = hasAnySynonym(normalized, VOICE_SYNONYMS.change);
      const bulkIntent: VoiceIntent = isExplicitAdd ? 'add_product'
        : isExplicitChange ? 'edit_quantity'
        : 'edit_quantity';

      return baseCommands.map(cmd => ({
        ...cmd,
        intent: bulkIntent,
        slots: { ...cmd.slots, qty: bulkMatch.qty },
      }));
    }
  }

  const maxWords = Math.max(...candidates.map(c => c.wordCount));

  // 1. Find non-overlapping product spans, left to right, skipping
  //    windows that contain a qty token (so "12" never gets matched
  //    as part of a product phrase).
  const spans: ProductMatchSpan[] = [];
  let i = 0;
  while (i < tokens.length) {
    let matched = false;
    for (let len = Math.min(maxWords, tokens.length - i); len >= 1; len -= 1) {
      const phraseTokens = tokens.slice(i, i + len);
      if (phraseTokens.some(t => readQtyAt([t], 0) !== null)) continue;
      const phrase = phraseTokens.join(' ');
      const matchObj = findBestProductMatch(phrase, candidates);
      if (matchObj) {
        spans.push({ match: matchObj.match, start: i, length: len });
        i += len;
        matched = true;
        break;
      }
    }
    if (!matched) i += 1;
  }

  if (spans.length === 0) return null;

  // 2. Distribute the gap between each pair of products: tokens before
  //    the first intent keyword in the gap are a trailing modifier for
  //    the PRECEDING product ("nasi jadi 2"); the keyword onward is a
  //    leading verb for the FOLLOWING product ("kurangin mie kuah").
  const before: string[][] = spans.map(() => []);
  const after: string[][] = spans.map(() => []);

  before[0] = tokens.slice(0, spans[0].start);

  for (let idx = 0; idx < spans.length; idx += 1) {
    const gapStart = spans[idx].start + spans[idx].length;
    const gapEnd = idx < spans.length - 1 ? spans[idx + 1].start : tokens.length;
    const gapTokens = tokens.slice(gapStart, gapEnd);

    if (idx === spans.length - 1) {
      // trailing gap after the last product belongs entirely to it
      after[idx] = after[idx].concat(gapTokens);
      continue;
    }

    const { left, right } = splitGapAtBoundary(gapTokens);
    after[idx] = after[idx].concat(left);
    before[idx + 1] = before[idx + 1].concat(right);
  }

  const commands: ParsedVoiceCommand[] = spans.map((span, idx) => {
    const phrase = [...before[idx], span.match.name, ...after[idx]].join(' ');
    return parseIntentWithProducts(phrase, productNames);
  });

  return commands;
};

// ─── Payment-context stripping ───────────────────────────────────────────────

// Keywords that signal "everything from here on is payment metadata,
// not a product or quantity". Once one of these is hit, we cut the
// string there — this also covers "atas nama X menggunakan transfer
// dibayar rp 100.000" since "dibayar"/"transfer" anchors the cut.
const PAYMENT_CONTEXT_KEYWORDS = new Set([
  'dibayar',
  'bayar',
  'pembayaran',
  'menggunakan',
  'nominal',
  'uangnya',
  'uang',
  'transfer',
  'tunai',
  'cash',
  'qris',
  'rp',
  'total', // "total belanja", "total pembayaran", "total bayar"
]);

export const stripPaymentContext = (
  normalized: string,
): { text: string; paymentClause?: string } => {
  const tokens = normalized.split(' ').filter(Boolean);

  for (let i = 0; i < tokens.length; i++) {
    if (PAYMENT_CONTEXT_KEYWORDS.has(tokens[i])) {
      return {
        text: tokens.slice(0, i).join(' ').trim(),
        paymentClause: tokens.slice(i).join(' ').trim(),
      };
    }
  }

  return { text: normalized };
};

export const parseIntentStream = (
  rawText: string,
  productNames?: string[],
  useLevenshtein = true,
): ParsedVoiceCommand[] => {
  _useLevenshtein = useLevenshtein;
  const fullyNormalized = normalizeVoiceText(rawText);

  const { text: normalized } = stripPaymentContext(fullyNormalized);

  // ── Product-anchored parsing: handles any ordering of
  // product/intent/qty, including product-first utterances like
  // "ayam goreng tambahin 12" and chained multi-product commands. ──
  console.log("normalized result ", normalized);
  const anchored = parseProductAnchoredCommands(normalized, productNames);
  if (anchored && anchored.length > 0) {
    const maxConf = Math.max(...anchored.map(c => c.confidence ?? 0));
    if (maxConf >= CONFIDENCE_THRESHOLD) {
      return anchored;
    }
  }

  const segments = splitByIntentKeywords(normalized);

  const parseSegment = (segment: string): ParsedVoiceCommand[] => {
    const hasAdd = hasAnySynonym(segment, VOICE_SYNONYMS.add);
    const hasDelete = hasAnySynonym(segment, VOICE_SYNONYMS.delete);
    const hasChange = hasAnySynonym(segment, VOICE_SYNONYMS.change);

    if (hasChange && !hasDelete) {
      const normalizedSegment = normalizeVoiceText(segment);
      const matchSpan = findFirstProductMatchSpan(
        normalizedSegment,
        productNames,
      );

      if (matchSpan) {
        const changeCommand = parseIntentWithProducts(
          segment,
          productNames,
        );

        const tokens = normalizedSegment.split(' ').filter(Boolean);
        const removeIndices = new Set<number>();

        tokens.forEach((token, idx) => {
          if (isIntentBoundary(token)) {
            removeIndices.add(idx);
          }
        });

        for (let i = 0; i < matchSpan.length; i += 1) {
          removeIndices.add(matchSpan.start + i);
        }

        const beforeIdx = matchSpan.start - 1;
        const afterIdx = matchSpan.start + matchSpan.length;
        if (beforeIdx >= 0 && parseQtyToken(tokens[beforeIdx]) != null) {
          removeIndices.add(beforeIdx);
        } else if (
          afterIdx < tokens.length &&
          parseQtyToken(tokens[afterIdx]) != null
        ) {
          removeIndices.add(afterIdx);
        }

        const remaining = removeTokenIndices(tokens, removeIndices);
        const addMatches = remaining
          ? extractAddCommandsByProductsWithQty(remaining, productNames, hasAdd)
          : [];

        return [changeCommand, ...addMatches];
      }
    }

    if (!hasDelete && !hasChange) {
      console.log("semuanya");
      console.log("segment d5", segment);
      const productMatches = extractAddCommandsByProductsWithQty(
        segment,
        productNames,
        hasAdd
      );
      if (productMatches.length > 0) {
        return productMatches;
      }
      if (hasAdd && productNames && productNames.length > 0) {
        return [];
      }
    }

    if (!isActionKeywordPresent(segment)) {
      const qtySegments = splitByProductQty(segment);
      if (qtySegments.length > 1) {
        return qtySegments.flatMap(item => {
          if (!hasQtyToken(item)) {
            const productMatches = extractAddCommandsByProducts(
              item,
              productNames,
            );
            if (productMatches.length > 0) {
              return productMatches;
            }
          }
          return [parseIntentWithProducts(item, productNames)];
        });
      }
      if (!hasQtyToken(segment)) {
        const productMatches = extractAddCommandsByProducts(
          segment,
          productNames,
        );
        if (productMatches.length > 0) {
          return productMatches;
        }
      }
    }

    return [parseIntentWithProducts(segment, productNames)];
  };

  if (segments.length <= 1) {
    const parsed = parseSegment(normalized);
    if (parsed.length === 0) return [parseIntentWithProducts(rawText, productNames)];
    const maxConf = Math.max(...parsed.map(p => p.confidence ?? 0));
    if (maxConf < CONFIDENCE_THRESHOLD) {
      return [parseIntentWithProducts(rawText, productNames)];
    }
    return parsed;
  }
  return segments.flatMap(segment => {
    const parsed = parseSegment(segment);
    return parsed.length > 0
      ? parsed
      : [parseIntentWithProducts(segment, productNames)];
  });
};

// ─── Atomic lookup tables ────────────────────────────────────────────────────

const UNITS: Record<string, number> = {
  nol: 0, kosong: 0,
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5,
  enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
  sepuluh: 10, sebelas: 11,
};

// which words can serve as a tens multiplier before "puluh"
const TENS_MULTIPLIER: Record<string, number> = {
  dua: 2, tiga: 3, empat: 4, lima: 5,
  enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
};

// fixed multi-token phrases checked before anything else
const SPECIAL_PHRASES: Array<[string, number]> = [
  ['satu lusin', 12],
  ['selusin', 12],
  ['lusin', 12],
  ['seratus', 100],
  ['seribu', 1000],
];

// ─── Core parser ─────────────────────────────────────────────────────────────

/**
 * Try to parse an Indonesian number phrase starting at `pos`.
 * Returns { value, nextPos } or null if no number found.
 *
 * Handles:
 *   dua puluh satu      → 21
 *   dua dua             → 22   (retail shorthand)
 *   tiga lima           → 35
 *   seratus dua puluh tiga → 123
 *   seribu lima ratus   → 1500
 */
const parseIndonesianNumberAt = (
  tokens: string[],
  pos: number,
): { value: number; nextPos: number } | null => {
  if (pos >= tokens.length) return null;

  // ── 1. Try special fixed phrases (longest match first) ───────────────────
  for (const [phrase, val] of SPECIAL_PHRASES) {
    const words = phrase.split(' ');
    const slice = tokens.slice(pos, pos + words.length).join(' ');
    if (slice === phrase) {
      return { value: val, nextPos: pos + words.length };
    }
  }

  // ── 2. "ratus" construction: <unit> ratus [remainder] ────────────────────
  //    e.g. dua ratus lima puluh tiga → 253
  const unitVal = UNITS[tokens[pos]];
  if (unitVal !== undefined && unitVal >= 1 && unitVal <= 9) {
    if (tokens[pos + 1] === 'ratus') {
      const hundreds = unitVal * 100;
      const rest = parseIndonesianNumberAt(tokens, pos + 2);
      return {
        value: hundreds + (rest?.value ?? 0),
        nextPos: rest?.nextPos ?? pos + 2,
      };
    }
  }

  // ── 3. "ribu" construction: <unit|tens> ribu [remainder] ─────────────────
  //    e.g. dua ribu lima ratus → 2500
  if (unitVal !== undefined) {
    const afterUnit = pos + 1;
    // check for a "puluh" tens first: dua puluh ribu → 20000
    let tensVal: number | undefined;
    let afterTens = afterUnit;
    if (TENS_MULTIPLIER[tokens[pos]] !== undefined && tokens[afterUnit] === 'puluh') {
      tensVal = TENS_MULTIPLIER[tokens[pos]] * 10;
      // optional unit after puluh before ribu
      const maybeUnit = UNITS[tokens[afterUnit + 1]];
      if (maybeUnit !== undefined && tokens[afterUnit + 2] === 'ribu') {
        tensVal += maybeUnit;
        afterTens = afterUnit + 2;
      } else if (tokens[afterUnit + 1] === 'ribu') {
        afterTens = afterUnit + 1;
      }
    }
    if (tokens[afterTens] === 'ribu') {
      const thousands = (tensVal ?? unitVal) * 1000;
      const rest = parseIndonesianNumberAt(tokens, afterTens + 1);
      return {
        value: thousands + (rest?.value ?? 0),
        nextPos: rest?.nextPos ?? afterTens + 1,
      };
    }
  }

  // ── 4. "puluh" construction: <tens_word> puluh [unit] ────────────────────
  //    e.g. dua puluh → 20, dua puluh satu → 21
  const tensBase = TENS_MULTIPLIER[tokens[pos]];
  if (tensBase !== undefined && tokens[pos + 1] === 'puluh') {
    const tens = tensBase * 10;
    const nextUnit = UNITS[tokens[pos + 2]];
    if (nextUnit !== undefined) {
      return { value: tens + nextUnit, nextPos: pos + 3 };
    }
    return { value: tens, nextPos: pos + 2 };
  }

  // ── 5. Plain unit (satu…sebelas, nol, kosong) ────────────────────────────
  if (unitVal !== undefined) {
    // ── 5a. Retail shorthand: dua dua → 22, tiga lima → 35 ─────────────────
    //        two consecutive unit tokens where first is 2-9 (acts as tens digit)
    const secondUnit = UNITS[tokens[pos + 1]];
    if (
      unitVal >= 2 &&
      unitVal <= 9 &&
      secondUnit !== undefined &&
      // avoid consuming two unrelated products ("tiga apel dua jeruk")
      // only treat as shorthand when the second token is also a raw digit word
      tokens[pos + 1] in UNITS
    ) {
      return { value: unitVal * 10 + secondUnit, nextPos: pos + 2 };
    }
    return { value: unitVal, nextPos: pos + 1 };
  }

  return null;
};

// ─── Public helpers (drop-in replacements) ───────────────────────────────────

/**
 * Try to parse a full Indonesian number phrase from a token array.
 * Returns { value, length } where length = number of tokens consumed.
 */
export const parseIndonesianNumber = (
  tokens: string[],
  startPos = 0,
): { value: number; length: number } | null => {
  const result = parseIndonesianNumberAt(tokens, startPos);
  if (result === null) return null;
  return { value: result.value, length: result.nextPos - startPos };
};

/**
 * Drop-in replacement for the old parseQtyToken.
 * Accepts a single token (digit or word).
 */
export const parseQtyToken = (token: string): number | null => {
  if (!token) return null;

  // numeric string first (handles "3", "3.5", "3,5")
  if (/^\d+(?:[.,]\d+)?$/.test(token)) {
    const value = Number(token.replace(',', '.'));
    return Number.isFinite(value) ? value : null;
  }

  // single word lookup
  const lower = token.toLowerCase();
  const result = parseIndonesianNumberAt([lower], 0);
  return result ? result.value : null;
};

/**
 * Scan a full normalized string and return the first number found
 * (digit or word-based, including compounds like "dua puluh satu").
 */
export const extractIndonesianNumber = (text: string): number | undefined => {
  // digit takes priority
  const digitMatch = text.match(/\d+(?:[.,]\d+)?/);
  if (digitMatch) {
    const value = Number(digitMatch[0].replace(',', '.'));
    if (Number.isFinite(value)) return value;
  }

  const tokens = text.toLowerCase().split(/\s+/).filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    const result = parseIndonesianNumberAt(tokens, i);
    if (result !== null) return result.value;
  }

  return undefined;
};

// ─── NEW helper ──────────────────────────────────────────────────────────────
// Reads a qty (possibly multi-token) starting at `pos`.
// Returns { qty, tokensConsumed } or null if no number found.
function readQtyAt(
  tokens: string[],
  pos: number,
): { qty: number; tokensConsumed: number } | null {
  if (pos >= tokens.length) return null;

  // numeric digit first ("3", "3,5")
  const token = tokens[pos];
  if (/^\d+(?:[.,]\d+)?$/.test(token)) {
    const value = Number(token.replace(',', '.'));
    if (Number.isFinite(value)) return { qty: value, tokensConsumed: 1 };
  }

  // multi-token Indonesian number ("dua puluh satu", "dua dua", etc.)
  const result = parseIndonesianNumberAt(tokens, pos);
  if (result !== null) {
    return { qty: result.value, tokensConsumed: result.nextPos - pos };
  }

  return null;
}