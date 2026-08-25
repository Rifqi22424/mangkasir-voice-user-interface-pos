import { VoiceIntent, VoiceSlots, VOICE_SYNONYMS } from '../contants/voice';
import { normalizeVoiceText } from './normalizeVoiceText';
import { ParsedVoiceCommand, parseIndonesianNumber } from './parseIntent';

export type DiscountOption = {
  key: string;
  value: string;
};

type ParsePaymentMethodOptions = {
  discountOptions?: DiscountOption[];
  useLevenshtein?: boolean;
};

let _useLevenshtein = true;

type PaymentMethodName = 'cash' | 'transfer' | 'qris';

const MONTH_ALIASES: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agst: 8,
  agu: 8,
  september: 9,
  sep: 9,
  oktober: 10,
  okt: 10,
  november: 11,
  nov: 11,
  desember: 12,
  des: 12,
};

const METHOD_ALIASES: Record<PaymentMethodName, string[]> = {
  cash: ['cash', 
    'tunai', 'kontan', 'cashless'
  ],
  transfer: ['transfer',
     'tf', 'bank transfer', 'wire transfer'
    ],
  qris: [
    'qris', 
    'qyuris', 'tiris', 'qiris', 'curis', 'kiris', 'keris', 'curis', 'kyuris', 'quoris', 'kuoris', 'kuris', 'kris'
  ],
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasAnyKeyword = (text: string, keywords: string[]) => {
  if (keywords.length === 0) return false;
  const pattern = keywords.map(escapeRegExp).join('|');
  return new RegExp(`\\b(${pattern})\\b`, 'i').test(text);
};

const containsAny = (text: string, keywords: string[]) => hasAnyKeyword(text, keywords);

const normalizeTextForMatch = (text: string) => normalizeVoiceText(text).replace(/\b\d+(?:[.,]\d+)?\b/g, ' ').replace(/\s+/g, ' ').trim();

const firstNumericValue = (text: string): number | undefined => {
  const digitMatch = text.match(/\d+(?:[.,]\d+)?/);
  if (!digitMatch) return undefined;
  const value = Number(digitMatch[0].replace(',', '.'));
  return Number.isFinite(value) ? value : undefined;
};

const toNumericString = (value: number): string => {
  if (Number.isInteger(value)) return String(value);
  return String(value).replace(/\.0+$/, '');
};

const tokenize = (text: string) => text.split(' ').filter(Boolean);

const isNumericToken = (token: string): boolean => /^\d+(?:[.,]\d+)?$/.test(token);

const levenshteinDistance = (a: string, b: string): number => {
  if (a === b) return 0;
  if (!a) return b.length;
  if (!b) return a.length;

  const rows = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));

  for (let i = 0; i <= a.length; i += 1) rows[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) rows[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      );
    }
  }

  return rows[a.length][b.length];
};

const normalizeMethodToken = (text: string): PaymentMethodName | null => {
  const normalized = text.trim().toLowerCase();

  for (const method of Object.keys(METHOD_ALIASES) as PaymentMethodName[]) {
    if (METHOD_ALIASES[method].some(alias => normalized === alias)) {
      return method;
    }
  }

  return null;
};

const resolvePaymentMethod = (normalized: string): PaymentMethodName | null => {
  const tokens = tokenize(normalized).filter(token => !containsAny(token, ['bayar', 'pembayaran', 'metode', 'cara', 'menggunakan', 'pakai', 'pake', 'melalui', 'metode pembayaran']));
  if (tokens.length === 0) return null;
  const phrases = [normalized, ...tokens, tokens.slice(0, 2).join(' ')].filter(Boolean);

  for (const phrase of phrases) {
    const direct = normalizeMethodToken(phrase);
    if (direct) return direct;
  }

  if (!_useLevenshtein) return null;

  let bestMethod: PaymentMethodName | null = null;
  let bestDistance = Infinity;

  for (const method of Object.keys(METHOD_ALIASES) as PaymentMethodName[]) {
    const candidates = METHOD_ALIASES[method].concat(method);
    for (const candidate of candidates) {
      for (const phrase of phrases) {
        const distance = levenshteinDistance(phrase.replace(/\s+/g, ''), candidate.replace(/\s+/g, ''));
        if (distance < bestDistance) {
          bestDistance = distance;
          bestMethod = method;
        }
      }
    }
  }

  const threshold = Math.max(1, Math.round(Math.min(normalized.length, 10) * 0.3));
  return bestDistance <= threshold ? bestMethod : null;
};

// ─── Keyword-anchored amount extraction ──────────────────────────────────────

/**
 * Unlike extractAmount (which scans the whole text), this only looks for a
 * number that appears AFTER one of the given keyword phrases. This prevents
 * unrelated numbers earlier in the utterance (e.g. product quantities) from
 * being mistaken for a payment amount.
 *
 * Returns undefined if the keyword is found but no number follows it —
 * callers should treat that as "no amount detected", not fall back to
 * scanning elsewhere.
 */
const extractAmountAfterKeyword = (
  normalized: string,
  keywords: string[],
): number | undefined => {
  const tokens = tokenize(normalized);

  // longest phrase first ("total bayar" before "total")
  const sortedKeywords = [...keywords].sort(
    (a, b) => b.split(' ').length - a.split(' ').length,
  );

  for (let i = 0; i < tokens.length; i += 1) {
    for (const keyword of sortedKeywords) {
      const kwTokens = keyword.split(' ');
      const slice = tokens.slice(i, i + kwTokens.length).join(' ');
      if (slice !== keyword) continue;

      const afterText = tokens.slice(i + kwTokens.length).join(' ');
      const amount = extractAmount(afterText);
      if (amount != null) return amount;
      // keyword matched but nothing numeric follows it — keep scanning in
      // case the SAME keyword (or a longer one) appears again later, but
      // don't fall back to numbers that appeared BEFORE this keyword.
    }
  }

  return undefined;
};

// ─── Indonesian amount parser (word-number → integer) ──────────────────────
// Indonesian uses digit-before-scale word order (lima puluh = "five ten" = 50),
// so a naive accumulator ("lima" then "×10") produces the wrong scale when a
// digit follows a hundreds group (e.g. "tiga ratus lima puluh" would wrongly
// become 3050). The fix is the classic two-variable accumulator:
//
//   result     — value flushed past the current scale (thousands/millions)
//   current    — value of the in-progress hundreds group (0–999)
//   lastDigit  — the most recent raw digit added, so a trailing scale word
//                ("puluh"/"ratus"/"belas") acts on THAT digit only, not the
//                whole group.
//
// Examples:
//   seratus lima puluh ribu  → 150000
//   tiga ratus lima puluh    → 350
//   dua ratus ribu           → 200000
//   seribu lima ratus        → 1500
//   dua puluh satu           → 21
//   seratus dua puluh tiga   → 123
//   dua belas ribu           → 12000

const ONES: Record<string, number> = {
  nol: 0, kosong: 0,
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5,
  enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
};

// "se-" shorthands already encode a scale + the digit 1.
const SE_PREFIX: Record<string, number> = {
  sepuluh: 10,
  sebelas: 11,
  seratus: 100,
  seribu: 1000,
  sejuta: 1_000_000,
};

// Tokens to ignore mid-phrase so they don't terminate the number.
const SKIP_TOKENS = new Set(['rupiah', 'rp', 'dan', 'perak']);

/**
 * Greedily consume an Indonesian number phrase starting at `start`.
 * Returns the parsed value and how many tokens it consumed, or null when no
 * number word starts at `start`.
 */
function parseIndonesianAmountAt(
  tokens: string[],
  start: number,
): { value: number; end: number } | null {
  let result = 0;       // flushed (thousands / millions)
  let current = 0;      // in-progress hundreds group (0–999)
  let lastDigit = 0;    // last raw digit added (0–9), for "puluh"/"ratus"/"belas"
  let consumed = false; // did we actually eat a number token?
  let i = start;

  while (i < tokens.length) {
    const tok = tokens[i];

    // ── digit string: "50", "100.000", "100,000", "1500" ──────────────────
    // Indonesian grouping uses '.' for thousands, ',' for decimals.
    if (/^\d+(?:[.,]\d+)*$/.test(tok)) {
      const clean = tok.replace(/\./g, '').replace(',', '.');
      const value = Number(clean);
      if (!Number.isFinite(value)) break;
      // A bare digit terminates the word-phrase: fold it in and stop.
      current += value;
      consumed = true;
      i += 1;
      break;
    }

    // ── "se-" shorthands: seratus, seribu, sepuluh, sebelas, sejuta ───────
    if (tok in SE_PREFIX) {
      const v = SE_PREFIX[tok];
      if (tok === 'seribu' || tok === 'sejuta') {
        // Scale word → flush the whole group.
        result += (current || 1) * v;
        current = 0;
        lastDigit = 0;
      } else {
        // sepuluh/sebelas/seratus are additive within the group.
        current += v;
        lastDigit = tok === 'seratus' ? 1 : v % 10;
      }
      consumed = true;
      i += 1;
      continue;
    }

    // ── plain unit (0–9) ──────────────────────────────────────────────────
    if (tok in ONES) {
      current += ONES[tok];
      lastDigit = ONES[tok];
      consumed = true;
      i += 1;
      continue;
    }

    // ── scale words that act on the LAST digit only ───────────────────────
    // The digit was already added to `current`, so subtract it, scale it, and
    // add it back — this keeps "tiga ratus lima puluh" at 350, not 3050.
    if (tok === 'puluh') {
      current = current - lastDigit + lastDigit * 10;
      lastDigit = 0;
      consumed = true;
      i += 1;
      continue;
    }
    if (tok === 'belas') {
      current = current - lastDigit + 10 + lastDigit;
      lastDigit = 0;
      consumed = true;
      i += 1;
      continue;
    }
    if (tok === 'ratus') {
      current = current - lastDigit + lastDigit * 100;
      lastDigit = 0;
      consumed = true;
      i += 1;
      continue;
    }

    // ── large multipliers → flush the group into result ───────────────────
    if (tok === 'ribu') {
      result += (current || 1) * 1_000;
      current = 0;
      lastDigit = 0;
      consumed = true;
      i += 1;
      continue;
    }
    if (tok === 'juta') {
      result += (current || 1) * 1_000_000;
      current = 0;
      lastDigit = 0;
      consumed = true;
      i += 1;
      continue;
    }
    if (tok === 'miliar' || tok === 'milyar') {
      result += (current || 1) * 1_000_000_000;
      current = 0;
      lastDigit = 0;
      consumed = true;
      i += 1;
      continue;
    }

    // ── harmless filler inside a number phrase ────────────────────────────
    if (SKIP_TOKENS.has(tok)) {
      i += 1;
      continue;
    }

    // Unknown token → end of the number phrase.
    break;
  }

  if (!consumed) return null;
  return { value: result + current, end: i };
}

/**
 * Extract the first Indonesian amount (digit- or word-based) from `text`.
 * Handles full multi-group phrases: "seratus lima puluh ribu" → 150000.
 */
const extractAmount = (text: string): number | undefined => {
  const tokens = tokenize(text);

  for (let i = 0; i < tokens.length; i += 1) {
    // Try to parse a number phrase starting at each token; the first token
    // that begins a phrase wins. parseIndonesianAmountAt handles digit
    // strings inline, so no separate digit branch is needed.
    const parsed = parseIndonesianAmountAt(tokens, i);
    if (parsed !== null && parsed.value > 0) {
      // Bare hundreds/tens (e.g. "150") are thousand-based in Indonesian pricing.
      return parsed.value < 1000 ? parsed.value * 1000 : parsed.value;
    }
  }

  return undefined;
};

const removeKeywordTokens = (text: string, keywords: string[]): string => {
  let output = text;
  keywords.forEach(keyword => {
    const re = new RegExp(`\\b${escapeRegExp(keyword)}\\b`, 'gi');
    output = output.replace(re, ' ');
  });
  return output.replace(/\s+/g, ' ').trim();
};

const formatMonthValue = (month: number): string => String(month).padStart(2, '0');

const formatDateValue = (d: Date): string => [
  String(d.getDate()).padStart(2,'0'),
  String(d.getMonth() + 1).padStart(2, '0'),
  d.getFullYear(),
].join('-');

const DATE_UNITS: Record<string, number> = {
  nol: 0,
  kosong: 0,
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
};

const DATE_TENS: Record<string, number> = {
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
};

const parseIndonesianDateDayAt = (
  tokens: string[],
  pos: number,
): { value: number; nextPos: number } | null => {
  if (pos >= tokens.length) return null;

  const token = tokens[pos];
  if (/^\d+(?:[.,]\d+)?$/.test(token)) {
    const value = Number(token.replace(',', '.'));
    if (Number.isFinite(value)) return { value, nextPos: pos + 1 };
  }

  const unitValue = DATE_UNITS[token];
  if (unitValue !== undefined) {
    if (token === 'sebelas') {
      return { value: 11, nextPos: pos + 1 };
    }

    if (DATE_TENS[token] !== undefined && tokens[pos + 1] === 'belas') {
      return { value: 10 + DATE_TENS[token], nextPos: pos + 2 };
    }

    if (DATE_TENS[token] !== undefined && tokens[pos + 1] === 'puluh') {
      const tens = DATE_TENS[token] * 10;
      const nextUnit = DATE_UNITS[tokens[pos + 2]];
      if (nextUnit !== undefined) {
        return { value: tens + nextUnit, nextPos: pos + 3 };
      }
      return { value: tens, nextPos: pos + 2 };
    }

    if (
      DATE_TENS[token] !== undefined &&
      DATE_UNITS[tokens[pos + 1]] !== undefined
    ) {
      return {
        value: DATE_TENS[token] * 10 + DATE_UNITS[tokens[pos + 1]],
        nextPos: pos + 2,
      };
    }

    return { value: unitValue, nextPos: pos + 1 };
  }

  return null;
};

// ---- generic relative-date parsing ----

const RELATIVE_UNIT_TO_MS_FIELD: Record<string, 'date' | 'month' | 'year'> = {
  hari: 'date',
  minggu: 'date', // multiply by 7 separately
  bulan: 'month',
  tahun: 'year',
};

const RELATIVE_UNIT_ALIASES: Record<string, string> = {
  hari: 'hari',
  minggu: 'minggu',
  pekan: 'minggu',
  bulan: 'bulan',
  tahun: 'tahun',
};

const applyRelativeOffset = (
  now: Date,
  unit: string,
  amount: number,
): string => {
  const d = new Date(now);
  switch (unit) {
    case 'hari':
      d.setDate(d.getDate() - amount);
      break;
    case 'minggu':
      d.setDate(d.getDate() - amount * 7);
      break;
    case 'bulan':
      d.setMonth(d.getMonth() - amount);
      break;
    case 'tahun':
      d.setFullYear(d.getFullYear() - amount);
      break;
  }
  return formatDateValue(d);
};

// normalize loose suffixes/typos before matching keywords
const cleanRelativeText = (normalized: string): string =>
  normalized
    .replace(/kemarinan/g, 'kemarin')
    .replace(/\byll\b/g, 'yang lalu')
    .replace(/\bygy?\b/g, 'yang')
    .replace(/seminggu/g, '1 minggu')
    .replace(/sebulan/g, '1 bulan')
    .replace(/setahun/g, '1 tahun')
    .replace(/sehari/g, '1 hari');

const extractRelativeDate = (
  normalizedRaw: string,
): string | undefined => {
  const now = new Date();
  const normalized = cleanRelativeText(normalizedRaw);

  if (normalized.includes('kemarin')) {
    return applyRelativeOffset(now, 'hari', 1);
  }

  if (normalized.includes('lusa')) {
    // "lusa" = day after tomorrow, included for completeness
    const d = new Date(now);
    d.setDate(d.getDate() + 2);
    return formatDateValue(d);
  }

  // generic: "<number/word> <unit> (yang) lalu", unit ∈ hari|minggu|pekan|bulan|tahun
  const tokens = tokenize(normalized);

  for (let i = 0; i < tokens.length; i++) {
    const unitRaw = tokens[i];
    const unit = RELATIVE_UNIT_ALIASES[unitRaw];
    if (!unit) continue;

    // "lalu" must follow (optionally with "yang" in between)
    const lalu1 = tokens[i + 1] === 'lalu';
    const lalu2 = tokens[i + 1] === 'yang' && tokens[i + 2] === 'lalu';
    if (!lalu1 && !lalu2) continue;

    // look backwards for the amount (number or spelled-out)
    const amountToken = tokens[i - 1];
    let amount = 1;

    if (amountToken) {
      if (/^\d+$/.test(amountToken)) {
        amount = Number(amountToken);
      } else {
        const parsedAmount = parseIndonesianDateDayAt(tokens, i - 1);
        if (parsedAmount && parsedAmount.nextPos === i) {
          amount = parsedAmount.value;
        }
      }
    }

    return applyRelativeOffset(now, unit, amount);
  }

  // explicit special-cases kept as fallback for robustness
  if (normalized.includes('bulan lalu')) {
    return applyRelativeOffset(now, 'bulan', 1);
  }

  const fallback = extractDateValue(normalizedRaw);

  // Only return if the value is a fully-formed DD-MM-YYYY date.
  // extractDateValue can produce partial results like "2026" or "11"
  // when it only finds a year or month — those must not trigger change_tx_date.
  if (fallback && /^\d{2}-\d{2}-\d{4}$/.test(fallback)) {
    return fallback;
  }

  return undefined;
};

// ---- improved year-word parser: "dua ribu dua puluh enam" -> 2026 ----

export const parseIndonesianYearAt = (
  tokens: string[],
  pos: number,
): { value: number; nextPos: number } | null => {
  if (pos >= tokens.length) return null;

  const token = tokens[pos];

  if (/^\d{4}$/.test(token)) {
    return { value: Number(token), nextPos: pos + 1 };
  }

  if (/^\d+$/.test(token)) {
    // bare 2-digit year like "26" -> assume 2000s
    const n = Number(token);
    return { value: n < 100 ? 2000 + n : n, nextPos: pos + 1 };
  }

  if (token === 'dua' && tokens[pos + 1] === 'ribu') {
    let nextPos = pos + 2;
    let remainder = 0;

    const tail = parseIndonesianDateDayAt(tokens, nextPos);
    if (tail) {
      remainder = tail.value;
      nextPos = tail.nextPos;
    }

    return { value: 2000 + remainder, nextPos };
  }

  return null;
};

const extractDateValue = (text: string): string | undefined => {
  const normalized = normalizeVoiceText(text);
  const tokens = tokenize(normalized);
  const cleaned: string[] = [];
  const skipWords = new Set([
    'ubah',
    'ganti',
    'jadi',
    'menjadi',
    'tanggal',
    'tgl',
    'bulan',
    'tahun',
    'payment',
    'metode',
    'cara',
  ]);

  let day: number | undefined;
  let month: number | undefined;
  let year: number | undefined;
  let yearContext = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (skipWords.has(token)) {
      yearContext = token === 'tahun';
      continue;
    }

    const monthValue = MONTH_ALIASES[token];
    if (monthValue !== undefined) {
      month = monthValue;
      yearContext = false;
      continue;
    }

    if (yearContext) {
      const parsedYear = parseIndonesianYearAt(tokens, i);
      if (parsedYear) {
        year = parsedYear.value;
        i = parsedYear.nextPos - 1;
        yearContext = false;
        continue;
      }
    }

    const parsedDay = parseIndonesianDateDayAt(tokens, i);
    if (parsedDay) {
      const value = parsedDay.value;

      if (day == null) {
        day = value;
      } else if (month == null && value >= 1 && value <= 12) {
        month = value;
      } else if (year == null) {
        year = value;
      } else {
        cleaned.push(String(value));
      }

      i += parsedDay.nextPos - i - 1;
      continue;
    }

    cleaned.push(token);
  }

  if (day != null) {
    let finalMonth = month;
    let finalYear = year;
    if (finalMonth == null || finalYear == null) {
      const now = new Date();
      if (finalMonth == null) {
        finalMonth = now.getMonth() + 1;
      }
      if (finalYear == null) {
        finalYear = now.getFullYear();
      }
    }
    const parts = [
      String(day).padStart(2, '0'),
      formatMonthValue(finalMonth),
      String(finalYear),
    ];
    return parts.join('-');
  }

  if (year != null) {
    return String(year);
  }

  if (month != null) {
    return formatMonthValue(month);
  }

  const result = cleaned.join(' ').replace(/\s+/g, ' ').trim();
  return result.length > 0 ? result : undefined;
};

const extractDiscountValue = (
  text: string,
): { percent?: number; nominal?: number; label?: string } => {
  const normalized = normalizeVoiceText(text);
  const isRemoveDiscount = containsAny(normalized, ['hapus diskon', 'hapus potongan', 'remove discount', 'delete discount']);
  const hasPercentContext = containsAny(normalized, ['persen', 'percent', 'pct', '%']);
  const hasNominalContext = containsAny(normalized, ['nominal', 'rupiah', 'rp', 'uang']);

  if (isRemoveDiscount) {
    return { label: 'diskon' };
  }

  const amount = extractAmount(normalized);
  const cleanedLabel = removeKeywordTokens(normalized, [
    'tambah',
    'ubah',
    'ganti',
    'diskon',
    'potongan',
    'promo',
    'discount',
    'persen',
    'percent',
    'pct',
    '%',
    'nominal',
    'rupiah',
    'rp',
    'uang',
    'jadi',
    'menjadi',
  ]);

  const label = cleanedLabel.length > 0 ? cleanedLabel : undefined;

  if (hasPercentContext || (amount != null && !hasNominalContext)) {
    return {
      percent: amount,
      label,
    };
  }

  return {
    nominal: amount,
    label,
  };
};

const discountOptionToSlots = (option: DiscountOption, parsed?: { percent?: number; nominal?: number; label?: string }): VoiceSlots => {
  const numericValue = firstNumericValue(option.value);
  const label = normalizeTextForMatch(option.key) || normalizeTextForMatch(option.value) || option.key || option.value;

  return {
    discount_id: option.key,
    label,
    percent: parsed?.percent ?? (numericValue != null ? numericValue : undefined),
    nominal: parsed?.nominal,
  };
};

const findBestDiscountOption = (
  normalized: string,
  options?: DiscountOption[],
  parsed?: { percent?: number; nominal?: number; label?: string },
): DiscountOption | null => {
  if (!options || options.length === 0) return null;

  // Strip "diskon"/"potongan"/"discount" keywords before matching
  const searchText = normalizeTextForMatch(
    removeKeywordTokens(normalized, ['diskon', 'potongan', 'discount']),
  );
  const searchAmount = parsed?.percent ?? parsed?.nominal;

  let best: DiscountOption | null = null;
  let bestDistance = Infinity;

  options.forEach(option => {
    const optionText = normalizeTextForMatch(option.key) || normalizeTextForMatch(option.value);
    const optionValueText = normalizeTextForMatch(option.value);
    const optionAmount = firstNumericValue(option.value);

    const exactKeywordMatch = [optionText, optionValueText]
      .filter(Boolean)
      .some(candidate => new RegExp(`\\b${escapeRegExp(candidate)}\\b`, 'i').test(searchText));

    if (exactKeywordMatch) {
      best = option;
      bestDistance = 0;
      return;
    }

    if (searchAmount != null && optionAmount != null && Math.abs(optionAmount - searchAmount) < 0.001) {
      best = option;
      bestDistance = 0;
      return;
    }

    if (searchText === optionText) {
      best = option;
      bestDistance = 0;
      return;
    }

    if (!_useLevenshtein) return;

    console.log("optionText k1", optionText.replace(/\s+/g, ''));
    console.log("optionValueText k1", optionValueText.replace(/\s+/g, ''));
    console.log("searchText k1", searchText.replace(/\s+/g, ''));

    const distance = Math.min(
      levenshteinDistance(searchText.replace(/\s+/g, ''), optionText.replace(/\s+/g, '')),
      levenshteinDistance(searchText.replace(/\s+/g, ''), optionValueText.replace(/\s+/g, '')),
    );
    console.log(`${searchText.replace(/\s+/g, '')} ${optionText.replace(/\s+/g, '')} ${distance}`)
    if (distance < bestDistance) {
      bestDistance = distance;
      best = option;
    }
  });

  if (!best) return null;

  const threshold = Math.max(1, Math.round(Math.max(searchText.length, 4) * 0.35));
  console.log("threshold ", threshold);
  return bestDistance <= threshold ? best : null;
};

const isClearCart = (normalized: string): boolean =>
  containsAny(normalized, ['hapus keranjang', 'hapus pesanan', 'clear cart', 'kosongkan keranjang', 'hapus semua', 'kosongkan']);

const isFinishPayment = (normalized: string): boolean =>
  containsAny(normalized, ['selesai', 'finish', 'done', 'ok', 'udah', 'beres', 'udah gitu', 'selesaikan']);

const isPaymentMethodContext = (normalized: string): boolean => {
  if (containsAny(normalized, ['bayar', 'dibayar', 'pembayaran', 'payment', 'metode', 'cara', 'menggunakan', 'pakai', 'pake', 'melalui', 'metode pembayaran'])) return true;
  for (const aliases of Object.values(METHOD_ALIASES)) {
    if (containsAny(normalized, aliases)) return true;
  }
  return false;
};

const isDateContext = (normalized: string): boolean =>
  containsAny(normalized, ['tanggal', 'tgl', 'bulan', 'tahun', 'waktu']);

const isDiscountContext = (normalized: string): boolean =>
  containsAny(normalized, ['diskon', 'potongan', 'discount', 'promo']);

// const isTotalPaymentContext = (normalized: string): boolean =>
//   containsAny(normalized, ['total belanja', 'total pembayaran', 'bayar total', 'total']);

const isExactPayment = (normalized: string): boolean =>
  containsAny(normalized, ['pas', 'uang pas', 'exact', 'tepat']);

const isNominalPaymentContext = (normalized: string): boolean =>
  containsAny(normalized, ['dibayar', 'nominal','total bayar', 'bayar', 'uang', 'uangnya', 'total pembayaran', 'bayar total', 'total']);

const isPaymentCommandComplete = (command: ParsedVoiceCommand): boolean => {
  switch (command.intent) {
    case 'clear_cart':
    case 'finish':
      return true;
     case 'add_discount':
      return Boolean(
        command.slots.discount_id ||
          command.slots.percent != null ||
          command.slots.nominal != null,
      );
    case 'remove_discount':
      return true;
    case 'change_tx_date':
      return Boolean(command.slots.date);
    case 'change_payment_method':
      return Boolean(command.slots.method);
    case 'change_total_payment':
    case 'add_nominal_payment':
      return Boolean(command.slots.amount != null);
    default:
      return false;
  }
};

const NUMERIC_CONTINUATION_TOKENS = new Set([
  'nol',
  'kosong',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
  'belas',
  'puluh',
  'ratus',
  'ribu',
  'selusin',
  'lusin',
]);

const isNumericContinuationToken = (token: string): boolean =>
  isNumericToken(token) || NUMERIC_CONTINUATION_TOKENS.has(token);

export const parsePaymentMethod = (
  rawText: string,
  options?: ParsePaymentMethodOptions,
): ParsedVoiceCommand => {
  _useLevenshtein = options?.useLevenshtein ?? true;
  const normalized = normalizeVoiceText(rawText);

  if (isClearCart(normalized)) {
    return {
      intent: 'clear_cart',
      slots: {},
      confidence: 0.95,
      raw: rawText,
      normalized,
    };
  }

  if (isFinishPayment(normalized)) {
    return {
      intent: 'finish',
      slots: {},
      confidence: 0.95,
      raw: rawText,
      normalized,
    };
  }

  if (isDateContext(normalized)) {
    const date = extractRelativeDate(normalized);
    if (date) {
      return {
      intent: 'change_tx_date',
      slots: date ? ({ date } satisfies VoiceSlots) : {},
      confidence: date ? 0.92 : 0.65,
      raw: rawText,
      normalized,
    };
    }
  }

  if (isDiscountContext(normalized)) {
    const discount = extractDiscountValue(normalized);
    const matchedDiscount = findBestDiscountOption(normalized, options?.discountOptions, discount);

    if (containsAny(normalized, ['hapus diskon', 'hapus potongan', 'remove discount', 'delete discount'])) {
      return {
        intent: 'remove_discount',
        slots: {},
        confidence: 0.95,
        raw: rawText,
        normalized,
      };
    }

    if (matchedDiscount) {
      return {
        intent: 'add_discount',
        slots: discountOptionToSlots(matchedDiscount, discount),
        confidence: 0.95,
        raw: rawText,
        normalized,
      };
    }

    return {
      intent: 'unknown' as VoiceIntent,
      slots: {},
      confidence: 0.2,
      raw: rawText,
      normalized,
    };
  }

  if (isExactPayment(normalized)) {
    return {
      intent: 'add_nominal_payment',
      slots: { amount: 'exact' },
      confidence: 0.95,
      raw: rawText,
      normalized,
    };
  }

  if (isNominalPaymentContext(normalized)) {
    const amount = extractAmountAfterKeyword(normalized, ['dibayar', 'nominal','total bayar', 'bayar', 'uang', 'uangnya', 'total pembayaran', 'bayar total', 'total']);
    if (amount != null) {
      return {
        intent: 'add_nominal_payment',
        slots: { amount } satisfies VoiceSlots,
        confidence: 0.9,
        raw: rawText,
        normalized,
      };
    }
  }

  // if (isTotalPaymentContext(normalized)) {
  //   const amount = extractAmountAfterKeyword(normalized, ['total belanja', 'total pembayaran', 'bayar total', 'total']);
  //   return {
  //     intent: amount != null ? 'change_total_payment' : 'unknown' as VoiceIntent,
  //     slots: amount != null ? ({ amount } satisfies VoiceSlots) : {},
  //     confidence: amount != null ? 0.9 : 0,
  //     raw: rawText,
  //     normalized,
  //   };
  // }

  if (isPaymentMethodContext(normalized)) {
    const method = resolvePaymentMethod(normalized);
    if (method) {
      return {
        intent: 'change_payment_method',
        slots: { method } satisfies VoiceSlots,
        confidence: 0.95,
        raw: rawText,
        normalized,
      };
    }
  }

  return {
    intent: 'unknown' as VoiceIntent,
    slots: {},
    confidence: 0,
    raw: rawText,
    normalized,
  };
};

export const parsePaymentMethodStream = (
  rawText: string,
  options?: ParsePaymentMethodOptions,
): ParsedVoiceCommand[] => {
  const normalized = normalizeVoiceText(rawText);
  const tokens = tokenize(normalized);

  if (tokens.length === 0) {
    return [parsePaymentMethod(rawText)];
  }

  const results: ParsedVoiceCommand[] = [];
  let index = 0;

  while (index < tokens.length) {
    let matched = false;

    for (let end = index + 1; end <= tokens.length; end += 1) {
      const segment = tokens.slice(index, end).join(' ');
      const parsed = parsePaymentMethod(segment, options);
      if (parsed.intent === 'unknown') continue;
      // if (
      //   parsed.intent === 'change_tx_date' &&
      //   end < tokens.length &&
      //   (MONTH_ALIASES[tokens[end]] !== undefined || isNumericContinuationToken(tokens[end]))
      // ) {
      //   continue;
      // }
      if (!isPaymentCommandComplete(parsed)) continue;
      if (end < tokens.length && isNumericContinuationToken(tokens[end])) continue;

      results.push(parsed);
      index = end;
      matched = true;
      break;
    }

    if (!matched) {
      index += 1;
    }
  }

  return results.length > 0 ? results : [parsePaymentMethod(rawText, options)];
};