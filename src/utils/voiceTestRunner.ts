import { normalizeVoiceText } from './normalizeVoiceText';
import { parseIntentStream, type ParsedVoiceCommand } from './parseIntent';
import { parseCustomerSelectionStream } from './parseCustomerSelection';
import { parsePaymentMethodStream, type DiscountOption } from './parsePaymentMethod';
import { parsePostPaymentStream } from './parsePostPayment';
import type { VoiceTestMode } from './voiceInteraction';

// ─── Levenshtein Distance ─────────────────────────────────────────────────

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
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }

  return dp[a.length][b.length];
};

const isDistanceAcceptable = (distance: number, length: number, ratio = 0.25): boolean => {
  const threshold = Math.max(1, Math.round(length * ratio));
  return distance <= threshold;
};

/**
 * Mirrors normalizeTextForMatch in parsePaymentMethod.ts:
 * Strips numeric tokens (digits, percentages) then collapses whitespace.
 */
const normalizeTextForMatch = (text: string): string =>
  normalizeVoiceText(text).replace(/\b\d+(?:[.,]\d+)?\b/g, ' ').replace(/\s+/g, ' ').trim();

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ─── Matching Functions (mirrors the production pipeline) ──────────────────

const findBestMatch = (
  phrase: string,
  candidates: string[],
  thresholdRatio = 0.25,
): { match: string; distance: number } | null => {
  if (!candidates || candidates.length === 0 || !phrase) return null;

  const normalized = phrase.toLowerCase().trim();
  let best: string | null = null;
  let bestDistance = Infinity;

  candidates.forEach(candidate => {
    const candidateNorm = normalizeVoiceText(candidate).toLowerCase().trim();
    const distance = levenshteinDistance(normalized, candidateNorm);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  });

  if (!best) return null;
  return isDistanceAcceptable(bestDistance, normalized.length, thresholdRatio)
    ? { match: best, distance: bestDistance }
    : null;
};

const findBestProductFromInput = (
  rawInput: string,
  productNames: string[],
): { match: string; distance: number } | null => {
  const normalized = normalizeVoiceText(rawInput);
  const candidates = productNames.map(name => ({
    name,
    normalized: normalizeVoiceText(name),
    wordCount: normalizeVoiceText(name).split(' ').filter(Boolean).length,
  })).filter(c => c.normalized.length > 0);

  if (candidates.length === 0) return null;

  const maxWords = Math.max(...candidates.map(c => c.wordCount));
  const tokens = normalized.split(' ').filter(Boolean);

  const isQtyLike = (t: string) => /^\d+(?:[.,]\d+)?$/.test(t);

  let bestOverall: { match: string; distance: number } | null = null;

  // Greedy left-to-right: at each position try longest phrase first and
  // commit to the first match (mirrors parseProductAnchoredCommands in
  // parseIntent.ts). This prevents a shorter phrase from stealing the
  // match when a longer phrase fits better — e.g. "mie kucing" → "Mi Kuning"
  // should win over "mie" → "Mi".
  let i = 0;
  while (i < tokens.length) {
    if (isQtyLike(tokens[i])) { i++; continue; }

    let matched = false;
    for (let len = Math.min(maxWords, tokens.length - i); len >= 1; len -= 1) {
      const phraseTokens = tokens.slice(i, i + len);
      if (phraseTokens.some(t => isQtyLike(t))) continue;
      const phrase = phraseTokens.join(' ');
      const match = findBestMatch(phrase, productNames, 0.3);
      if (match) {
        if (!bestOverall || match.distance < bestOverall.distance) {
          bestOverall = match;
        }
        i += len;
        matched = true;
        break;
      }
    }

    if (!matched) i++;
  }

  return bestOverall;
};

const findBestCustomerFromInput = (
  rawInput: string,
  customerNames: string[],
): { match: string; distance: number } | null => {
  const normalized = normalizeVoiceText(rawInput);
  const stopwords = new Set([
    'pelanggan', 'nama', 'namanya', 'atas', 'customer', 'client', 'member',
    'baru', 'new', 'buat', 'create', 'daftar', 'tambah', 'cari', 'search',
    'pilih', 'select', 'yang', 'tab', 'tamu', 'walkin', 'walk', 'in',
    'cepat', 'alamat', 'jadi', 'menjadi', 'ubah', 'ganti', 'edit',
  ]);

  const tokens = normalized.split(' ').filter(Boolean);
  const nameTokens = tokens.filter(t => !stopwords.has(t));
  const phrase = nameTokens.join(' ').trim();

  if (!phrase) return null;
  return findBestMatch(phrase, customerNames, 0.3);
};

const PAYMENT_METHOD_ALIASES: Record<string, string[]> = {
  cash: ['cash', 
    // 'tunai', 'kontan', 'cashless'
  ],
  transfer: ['transfer', 
    // 'tf', 'bank transfer', 'wire transfer'
  ],
  qris: ['qris',
    //  'qyuris', 'curis', 'kiris', 'keris', 'curis', 'kyuris', 'quoris', 'kuoris', 'kuris'
    ],
};

const findBestPaymentMethodFromInput = (
  rawInput: string,
): { match: string; distance: number } | null => {
  const normalized = normalizeVoiceText(rawInput);
  const filterWords = new Set([
    'bayar', 'pembayaran', 'metode', 'cara', 'menggunakan', 'pakai', 'pake',
    'melalui', 'metode pembayaran',
  ]);
  const tokens = normalized.split(' ').filter(Boolean);
  const cleaned = tokens.filter(t => !filterWords.has(t));
  const phrases = [normalized, ...cleaned, cleaned.slice(0, 2).join(' ')].filter(Boolean);

  let bestMethod: string | null = null;
  let bestDistance = Infinity;

  for (const [method, aliases] of Object.entries(PAYMENT_METHOD_ALIASES)) {
    for (const alias of aliases) {
      for (const phrase of phrases) {
        const distance = levenshteinDistance(
          phrase.replace(/\s+/g, ''),
          alias.replace(/\s+/g, ''),
        );
        if (distance < bestDistance) {
          bestDistance = distance;
          bestMethod = method;
        }
      }
    }
  }

  if (!bestMethod) return null;
  const threshold = Math.max(1, Math.round(Math.min(normalized.length, 10) * 0.3));
  return bestDistance <= threshold ? { match: bestMethod, distance: bestDistance } : null;
};

/**
 * Mirrors findBestDiscountOption in parsePaymentMethod.ts.
 * 
 * For each discount option:
 * 1. Build match texts from both key and value (via normalizeTextForMatch)
 * 2. Try exact keyword match first
 * 3. Fall back to Levenshtein (spaces stripped)
 */
const findBestDiscountMatch = (
  rawInput: string,
  discountOptions: DiscountOption[],
): { match: DiscountOption; distance: number } | null => {
  if (!discountOptions || discountOptions.length === 0) return null;

  // Strip "diskon"/"potongan"/"discount" keywords before matching
  // (mirrors production: findBestDiscountOption uses removeKeywordTokens)
  const stripped = ['diskon', 'potongan', 'discount'].reduce(
    (text, kw) => text.replace(new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'gi'), ' '),
    normalizeVoiceText(rawInput),
  );
  const searchText = normalizeTextForMatch(stripped);

  let best: DiscountOption | null = null;
  let bestDistance = Infinity;

  discountOptions.forEach(option => {
    const optionKeyText = normalizeTextForMatch(option.key);
    const optionValueText = normalizeTextForMatch(option.value);

    // 1. Exact keyword match (word-boundary)
    const exactMatch = [optionKeyText, optionValueText]
      .filter(Boolean)
      .some(candidate => new RegExp(`\\b${escapeRegExp(candidate)}\\b`, 'i').test(searchText));

    if (exactMatch) {
      best = option;
      bestDistance = 0;
      return;
    }

    // 2. Exact string equality after normalization
    if (searchText === optionKeyText || searchText === optionValueText) {
      best = option;
      bestDistance = 0;
      return;
    }

    // 3. Levenshtein (spaces stripped, both key and value)
    const distance = Math.min(
      ...[optionKeyText, optionValueText]
        .filter(Boolean)
        .map(candidate =>
          levenshteinDistance(
            searchText.replace(/\s+/g, ''),
            candidate.replace(/\s+/g, ''),
          ),
        ),
    );

    if (distance < bestDistance) {
      bestDistance = distance;
      best = option;
    }
  });

  if (!best) return null;

  const threshold = Math.max(1, Math.round(Math.max(searchText.length, 4) * 0.35));
  return bestDistance <= threshold ? { match: best, distance: bestDistance } : null;
};

// ─── Test Case Types ──────────────────────────────────────────────────────

export type TestCaseExpectation = {
  /** Expected product name matched via Levenshtein */
  productName?: string;
  /** Expected customer name matched via Levenshtein */
  customerName?: string;
  /** Expected payment method matched via Levenshtein */
  paymentMethod?: string;
  /** Expected discount label matched via Levenshtein */
  label?: string;
  /** Expected quantity extracted by NLP */
  qty?: number;
  /** Expected payment amount extracted by NLP */
  amount?: number | 'exact';
  /** Expected date extracted by NLP */
  date?: string;
};

export type VoiceTestCase = {
  id: number;
  rawInput: string;
  module: VoiceTestMode;
  expectedIntent: string;
  expected: TestCaseExpectation;
};

export type TestCaseResult = {
  testCase: VoiceTestCase;
  commands: ParsedVoiceCommand[];
  /** Levenshtein match details */
  levenshtein: {
    type: 'product' | 'customer' | 'payment_method' | 'discount' | 'none';
    rawMatch: string | null;
    expectedTarget: string | null;
    actualMatch: string | null;
    distance: number | null;
    isCorrect: boolean;
  };
  /** NLP extraction details */
  nlp: {
    type: 'qty' | 'amount' | 'date' | 'none';
    expectedValue: string | number | null;
    actualValue: string | number | null;
    isCorrect: boolean;
  };
  /** Whether the intent was correctly identified */
  intentCorrect: boolean;
  /** Overall status */
  status: 'Valid' | 'Gagal' | 'Partial';
  statusDetail: string;
};

export type TestRunSummary = {
  totalTests: number;
  levenshteinTests: number;
  levenshteinCorrect: number;
  levenshteinSuccessRate: number;
  nlpTests: number;
  nlpCorrect: number;
  nlpSuccessRate: number;
  intentCorrect: number;
  intentSuccessRate: number;
  overallValid: number;
  overallSuccessRate: number;
  results: TestCaseResult[];
};

// ─── 100 Test Cases ──────────────────────────────────────────────────────

const DEFAULT_PRODUCTS = [
  'Baso Halus',
  'Baso Urat',
  'Baso Telur',
  'Baso Jumbo',
  'Mi',
  'Mi Kuning',
  'Bihun',
  'Pangsit',
  'Saus',
  'Krupuk',
  'Sambel',
  'Tetelan',
];

const DEFAULT_CUSTOMERS = [
  'Ahmad', 'Budi', 'Andi', 'Joko', 'Agus',
  'Siti', 'Dewi', 'Ayu', 'Rina', 'Fitri',
];

const PAYMENT_DISCOUNTS: DiscountOption[] = [
  { key: '110', value: 'Lebaran - 11%' },
  { key: '35', value: 'hari raya - 5%' },
  { key: '85', value: 'member - 3%' },
  { key: '121', value: 'akhir bulan - 7%' },
  { key: '42', value: 'diskon khusus -10%' },
];

export const TEST_CASES: VoiceTestCase[] = [
  // ╔══════════════════════════════════════════════════════════════════════╗
  // ║  NORMAL TESTS (50) — clean input, testing full NLP + Levenshtein   ║
  // ╚══════════════════════════════════════════════════════════════════════╝

  // ── Product Selection: add_product (12) ────────────────────────────────
  { id: 1,  rawInput: 'Tambah baso halus 1',                module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Halus', qty: 1 } },
  { id: 2,  rawInput: 'Tambah baso urat 2',                 module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Urat',  qty: 2 } },
  { id: 3,  rawInput: 'Tambah baso telur 3',                module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Telur', qty: 3 } },
  { id: 4,  rawInput: 'Tambah baso jumbo 1',                module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Jumbo', qty: 1 } },
  { id: 5,  rawInput: 'Pesen mi satu',                      module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Mi',         qty: 1 } },
  { id: 6,  rawInput: 'Tambah mi kuning 2',                 module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Mi Kuning',  qty: 2 } },
  { id: 7,  rawInput: 'Tambahin bihun 1',                   module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Bihun',      qty: 1 } },
  { id: 8,  rawInput: 'Pesan pangsit 2',                    module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Pangsit',    qty: 2 } },
  { id: 9,  rawInput: 'Tambah saus 3',                      module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Saus',       qty: 3 } },
  { id: 10, rawInput: 'Tambah krupuk 2',                    module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Krupuk',     qty: 2 } },
  { id: 11, rawInput: 'Tambah sambel 1',                    module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Sambel',     qty: 1 } },
  { id: 12, rawInput: 'Tambah tetelan 2',                   module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Tetelan',    qty: 2 } },

  // ── Product Selection: edit_quantity (7) ───────────────────────────────
  { id: 13, rawInput: 'Ubah baso halus jadi 2',             module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Halus', qty: 2 } },
  { id: 14, rawInput: 'Baso urat jadinya 3',                module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Urat',  qty: 3 } },
  { id: 15, rawInput: 'Ganti baso telur jadi 1',            module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Telur', qty: 1 } },
  { id: 16, rawInput: 'Edit mi kuning jadi 3',              module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Mi Kuning',  qty: 3 } },
  { id: 17, rawInput: 'Bihun 4',                            module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Bihun',      qty: 4 } },
  { id: 18, rawInput: 'Pangsit 2',                          module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Pangsit',    qty: 2 } },
  { id: 19, rawInput: 'Tetelan jadinya 1',                  module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Tetelan',    qty: 1 } },

  // ── Product Selection: delete / decrease (4) ───────────────────────────
  { id: 20, rawInput: 'Hapus baso jumbo',                   module: 'product_selection', expectedIntent: 'delete_product',   expected: { productName: 'Baso Jumbo' } },
  { id: 21, rawInput: 'Sambel gajadi',                      module: 'product_selection', expectedIntent: 'delete_product',   expected: { productName: 'Sambel'     } },
  { id: 22, rawInput: 'Kurangi baso halus 1',               module: 'product_selection', expectedIntent: 'decrease_product', expected: { productName: 'Baso Halus', qty: 1 } },
  { id: 23, rawInput: 'Tetelan kurangi 2',                  module: 'product_selection', expectedIntent: 'decrease_product', expected: { productName: 'Tetelan',    qty: 2 } },

  // ── Customer Selection: search_customer (8) ────────────────────────────
  { id: 24, rawInput: 'pelanggan Ahmad',                    module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Ahmad' } },
  { id: 25, rawInput: 'nama pelanggan Budi',                module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Budi'  } },
  { id: 26, rawInput: 'Atas nama Sity',                     module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Siti'  } },
  { id: 27, rawInput: 'Pelanggan Andi',                     module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Andi'  } },
  { id: 28, rawInput: 'Cari pelanggan Ryna',                module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Rina'  } },
  { id: 29, rawInput: 'Cari member Ayyu',                    module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Ayu'   } },
  { id: 30, rawInput: 'Cari Agus',                          module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Agus'  } },
  { id: 31, rawInput: 'Cari Jokko',                          module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Joko'  } },

  // ── Customer Selection: create (2) ─────────────────────────────────────
  { id: 32, rawInput: 'Tambah pelanggan Nina',              module: 'customer_selection', expectedIntent: 'create_customer', expected: {} },
  { id: 33, rawInput: 'Tambah pelanggan baru Andi',         module: 'customer_selection', expectedIntent: 'create_customer', expected: {} },

  // ── Payment Method: change_payment_method (6) ──────────────────────────
  { id: 34, rawInput: 'bayar pake qris',                    module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'qris'     } },
  { id: 35, rawInput: 'bayar menggunakan transfer',         module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'transfer' } },
  { id: 36, rawInput: 'metode pembayaran cash',             module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'cash'     } },
  { id: 37, rawInput: 'bayar pake tunai',                   module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'cash'     } },
  { id: 38, rawInput: 'metode pembayaran tf',               module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'transfer' } },
  { id: 39, rawInput: 'bayar cash',                         module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'cash'     } },

  // ── Payment Method: add_discount (5) ───────────────────────────────────
  { id: 40, rawInput: 'diskon lebaran',                     module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'lebaran'          } },
  { id: 41, rawInput: 'tambah diskon lebaran',              module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'lebaran'          } },
  { id: 42, rawInput: 'diskon hari raya',                   module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'hari raya'        } },
  { id: 43, rawInput: 'diskon member',                      module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'member'           } },
  { id: 44, rawInput: 'tambah diskon akhir bulan',          module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'akhir bulan'} },

  // ── Payment Method: nominal payment (6) ────────────────────────────────
  { id: 45, rawInput: 'kosongkan keranjang',                module: 'payment_method', expectedIntent: 'clear_cart',          expected: {}                         },
  { id: 46, rawInput: 'dibayar pas',                        module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 'exact'  }       },
  { id: 47, rawInput: 'bayar uang pas',                     module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 'exact'  }       },
  { id: 48, rawInput: 'bayar 100000',                       module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 100000   }       },
  { id: 49, rawInput: 'bayar lima puluh ribu',              module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 50000    }       },
  { id: 50, rawInput: 'bayar seratus lima puluh ribu',      module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 150000   }       },

  // ╔══════════════════════════════════════════════════════════════════════╗
  // ║  ANOMALY TESTS (50) — realistic Indonesian STT errors               ║
  // ║  Bakso→Baso, Mie→Mi, Telor→Telur, Saos→Saus, Kerupuk→Krupuk        ║
  // ╚══════════════════════════════════════════════════════════════════════╝

  // ── STT: Bakso→Baso, Mie→Mi — add_product (12) ─────────────────────────
  { id: 51, rawInput: 'tambah bakso halus 1',               module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Halus', qty: 1 } },
  { id: 52, rawInput: 'tambahin bakso urat 2',              module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Urat',  qty: 2 } },
  { id: 53, rawInput: 'pesen bakso telor 3',                module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Telur', qty: 3 } },
  { id: 54, rawInput: 'tambah bakso jumbo 4',               module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Jumbo', qty: 4 } },
  { id: 55, rawInput: 'pesen mie satu',                     module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Mi',         qty: 1 } },
  { id: 56, rawInput: 'tambah mie kuning 2',                module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Mi Kuning',  qty: 2 } },
  { id: 57, rawInput: 'tambahin bihun tiga',                module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Bihun',      qty: 3 } },
  { id: 58, rawInput: 'pesan pangsit dua',                  module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Pangsit',    qty: 2 } },
  { id: 59, rawInput: 'tambah saos 2',                      module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Saus',       qty: 2 } },
  { id: 60, rawInput: 'tambah kerupuk 1',                   module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Krupuk',     qty: 1 } },
  { id: 61, rawInput: 'tambah sambal 2',                    module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Sambel',     qty: 2 } },
  { id: 62, rawInput: 'tambah tetelan dua',                 module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Tetelan',    qty: 2 } },

  // ── STT: edit_quantity (6) ─────────────────────────────────────────────
  { id: 63, rawInput: 'ubah bakso halus jadi 2',            module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Halus', qty: 2 } },
  { id: 64, rawInput: 'bakso urat jadinya 3',               module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Urat',  qty: 3 } },
  { id: 65, rawInput: 'ganti bakso telor jadi 1',           module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Telur', qty: 1 } },
  { id: 66, rawInput: 'edit mie kuning jadi 3',             module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Mi Kuning',  qty: 3 } },
  { id: 67, rawInput: 'bakso jumbo 2',                      module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Jumbo', qty: 2 } },
  { id: 68, rawInput: 'kerupuk 4',                          module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Krupuk',     qty: 4 } },

  // ── STT: delete / decrease (4) ─────────────────────────────────────────
  { id: 69, rawInput: 'hapus bakso jumbo',                  module: 'product_selection', expectedIntent: 'delete_product',   expected: { productName: 'Baso Jumbo' } },
  { id: 70, rawInput: 'bakso halus gajadi',                 module: 'product_selection', expectedIntent: 'delete_product',   expected: { productName: 'Baso Halus' } },
  { id: 71, rawInput: 'kurangi bakso urat 1',               module: 'product_selection', expectedIntent: 'decrease_product', expected: { productName: 'Baso Urat',  qty: 1 } },
  { id: 72, rawInput: 'mie kurangi 2',                      module: 'product_selection', expectedIntent: 'decrease_product', expected: { productName: 'Mi',         qty: 2 } },

  // ── STT: customer phonetic errors (5) ──────────────────────────────────
  { id: 73, rawInput: 'pelanggan ahmat',                    module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Ahmad' } },
  { id: 74, rawInput: 'pelanggan akhmad',                   module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Ahmad' } },
  { id: 75, rawInput: 'pelanggan budih',                    module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Budi'  } },
  { id: 76, rawInput: 'nama pelanggan jokoo',               module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Joko'  } },
  { id: 77, rawInput: 'atas nama sitih',                    module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Siti'  } },

  // ── STT: payment method errors (5) ─────────────────────────────────────
  { id: 78, rawInput: 'bayarpake keris',                    module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'qris'     } },
  { id: 79, rawInput: 'bayar kris',                         module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'qris'     } },
  { id: 80, rawInput: 'metodepembayaran tunai',             module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'cash'     } },
  { id: 81, rawInput: 'bayar pake curis',                   module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'qris'     } },
  { id: 82, rawInput: 'bayar tf',                           module: 'payment_method', expectedIntent: 'change_payment_method', expected: { paymentMethod: 'transfer' } },

  // ── Number: thousand-based short amounts (8) ───────────────────────────
  // "150" means 150.000, "75" means 75.000, etc.
  { id: 83, rawInput: 'bayar 150',                          module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 150000 } },
  { id: 84, rawInput: 'bayar 200',                          module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 200000 } },
  { id: 85, rawInput: 'bayar 75',                           module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 75000  } },
  { id: 86, rawInput: 'dibayar 50',                         module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 50000  } },
  { id: 87, rawInput: 'bayar 75000',                        module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 75000  } },
  { id: 88, rawInput: 'bayar dua ratus ribu',               module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 200000 } },
  { id: 89, rawInput: 'dibayar tujuh puluh lima ribu',      module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 75000  } },
  { id: 90, rawInput: 'dibayar seratus dua puluh ribu',     module: 'payment_method', expectedIntent: 'add_nominal_payment', expected: { amount: 120000 } },

  // ── STT: discount missing-space / phonetic (3) ─────────────────────────
  { id: 91, rawInput: 'diskon hariraya',                    module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'hari raya'        } },
  { id: 92, rawInput: 'diskon akhirbulan',                  module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'akhir bulan'} },
  { id: 93, rawInput: 'diskon khusus',                      module: 'payment_method', expectedIntent: 'add_discount', expected: { label: 'khusus'           } },

  // ── STT: subtle product typos (7) ──────────────────────────────────────
  { id: 94,  rawInput: 'tambahin bakso haluz 1',            module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Halus', qty: 1 } },
  { id: 95,  rawInput: 'pesen baso urt 2',                  module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Baso Urat',  qty: 2 } },
  { id: 96,  rawInput: 'tambah mie kucing 2',                module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Mi Kuning',  qty: 2 } },
  { id: 97,  rawInput: 'tambahin pangsit dua',              module: 'product_selection', expectedIntent: 'add_product',      expected: { productName: 'Pangsit',    qty: 2 } },
  { id: 98,  rawInput: 'bakso telor jadinya lima',          module: 'product_selection', expectedIntent: 'edit_quantity',    expected: { productName: 'Baso Telur', qty: 5 } },
  { id: 99,  rawInput: 'kurangi bakso jumbo tiga',          module: 'product_selection', expectedIntent: 'decrease_product', expected: { productName: 'Baso Jumbo', qty: 3 } },
  { id: 100, rawInput: 'cari pelanggan andii',              module: 'customer_selection', expectedIntent: 'search_customer', expected: { customerName: 'Andi' } },
];

/* ── OLD TEST CASES (kept for reference) ──────────────────────────────────
export const TEST_CASES_OLD: VoiceTestCase[] = [
  // ... (previous 100 test cases)
];
────────────────────────────────────────────────────────────────────────── */

// ─── Test Runner ──────────────────────────────────────────────────────────

/**
 * Run all 100 test cases through the existing parsing pipeline and produce
 * detailed Levenshtein + NLP accuracy results.
 */
export const runAllTests = (
  productNames: string[] = DEFAULT_PRODUCTS,
  customerNames: string[] = DEFAULT_CUSTOMERS,
  discountOptions: DiscountOption[] = PAYMENT_DISCOUNTS,
  useLevenshtein = true,
): TestRunSummary => {
  const results: TestCaseResult[] = TEST_CASES.map(tc => {
    const normalized = normalizeVoiceText(tc.rawInput);

    // Run through the appropriate parser
    let commands: ParsedVoiceCommand[] = [];
    switch (tc.module) {
      case 'product_selection':
        commands = parseIntentStream(tc.rawInput, productNames, useLevenshtein);
        break;
      case 'customer_selection':
        commands = parseCustomerSelectionStream(tc.rawInput, customerNames, useLevenshtein);
        break;
      case 'payment_method':
        commands = parsePaymentMethodStream(tc.rawInput, { discountOptions, useLevenshtein });
        break;
      case 'post_payment':
        commands = parsePostPaymentStream(tc.rawInput);
        break;
    }

    // Filter out unknown intents
    const validCommands = commands.filter(c => c.intent !== 'unknown');

    // ── Levenshtein analysis (skipped entirely when useLevenshtein=false) ──
    let levenshteinResult: TestCaseResult['levenshtein'] = {
      type: 'none',
      rawMatch: null,
      expectedTarget: null,
      actualMatch: null,
      distance: null,
      isCorrect: false,
    };

    if (useLevenshtein) {
      if (tc.expected.productName) {
        const match = findBestProductFromInput(tc.rawInput, productNames);
        levenshteinResult = {
          type: 'product',
          rawMatch: match?.match ?? null,
          expectedTarget: tc.expected.productName,
          actualMatch: match?.match ?? null,
          distance: match?.distance ?? null,
          isCorrect: match?.match === tc.expected.productName,
        };
      } else if (tc.expected.customerName) {
        const match = findBestCustomerFromInput(tc.rawInput, customerNames);
        levenshteinResult = {
          type: 'customer',
          rawMatch: match?.match ?? null,
          expectedTarget: tc.expected.customerName,
          actualMatch: match?.match ?? null,
          distance: match?.distance ?? null,
          isCorrect: match?.match === tc.expected.customerName,
        };
      } else if (tc.expected.paymentMethod) {
        const match = findBestPaymentMethodFromInput(tc.rawInput);
        levenshteinResult = {
          type: 'payment_method',
          rawMatch: match?.match ?? null,
          expectedTarget: tc.expected.paymentMethod,
          actualMatch: match?.match ?? null,
          distance: match?.distance ?? null,
          isCorrect: match?.match === tc.expected.paymentMethod,
        };
      } else if (tc.expected.label) {
        // Find best discount match — mirrors production findBestDiscountOption
        const match = findBestDiscountMatch(tc.rawInput, discountOptions);
        const matchedLabel = match
          ? (normalizeTextForMatch(match.match.key) || normalizeTextForMatch(match.match.value))
          : null;
        levenshteinResult = {
          type: 'discount',
          rawMatch: match ? (match.match.key || match.match.value) : null,
          expectedTarget: tc.expected.label,
          actualMatch: matchedLabel,
          distance: match?.distance ?? null,
          isCorrect: matchedLabel === tc.expected.label,
        };
      }
    }

    // ── NLP analysis ──
    let nlpResult: TestCaseResult['nlp'] = {
      type: 'none',
      expectedValue: null,
      actualValue: null,
      isCorrect: false,
    };

    const allSlots = validCommands.length > 0
      ? Object.assign({}, ...validCommands.map(c => c.slots || {}))
      : {};

    if (tc.expected.qty !== undefined) {
      nlpResult = {
        type: 'qty',
        expectedValue: tc.expected.qty,
        actualValue: allSlots.qty ?? null,
        isCorrect: allSlots.qty === tc.expected.qty,
      };
    } else if (tc.expected.amount !== undefined) {
      nlpResult = {
        type: 'amount',
        expectedValue: String(tc.expected.amount),
        actualValue: allSlots.amount != null ? String(allSlots.amount) : null,
        isCorrect: String(allSlots.amount) === String(tc.expected.amount),
      };
    } else if (tc.expected.date !== undefined) {
      nlpResult = {
        type: 'date',
        expectedValue: tc.expected.date,
        actualValue: allSlots.date ?? null,
        isCorrect: allSlots.date === tc.expected.date,
      };
    }

    // ── Intent correctness ──
    const intentCorrect = validCommands.some(c => c.intent === tc.expectedIntent);

    // ── Overall status ──
    const hasLevenshteinExpectation = levenshteinResult.type !== 'none';
    const hasNlpExpectation = nlpResult.type !== 'none';

    let status: TestCaseResult['status'] = 'Valid';
    const statusParts: string[] = [];

    if (hasLevenshteinExpectation) {
      statusParts.push(levenshteinResult.isCorrect ? 'LS:OK' : 'LS:FAIL');
      if (!levenshteinResult.isCorrect) status = 'Gagal';
    }
    if (hasNlpExpectation) {
      statusParts.push(nlpResult.isCorrect ? 'NLP:OK' : 'NLP:FAIL');
      if (!nlpResult.isCorrect) status = 'Gagal';
    }
    if (!intentCorrect) {
      statusParts.push('Intent:FAIL');
      status = 'Gagal';
    } else {
      statusParts.push('Intent:OK');
    }

    if (!hasLevenshteinExpectation && !hasNlpExpectation) {
      status = intentCorrect ? 'Valid' : 'Gagal';
    }

    return {
      testCase: tc,
      commands: validCommands,
      levenshtein: levenshteinResult,
      nlp: nlpResult,
      intentCorrect,
      status,
      statusDetail: statusParts.join(' | '),
    };
  });

  // ── Summary ──
  const levenshteinTests = results.filter(r => r.levenshtein.type !== 'none');
  const levenshteinCorrect = levenshteinTests.filter(r => r.levenshtein.isCorrect);
  const nlpTests = results.filter(r => r.nlp.type !== 'none');
  const nlpCorrect = nlpTests.filter(r => r.nlp.isCorrect);
  const intentCorrect = results.filter(r => r.intentCorrect);
  const overallValid = results.filter(r => r.status === 'Valid');

  return {
    totalTests: results.length,
    levenshteinTests: levenshteinTests.length,
    levenshteinCorrect: levenshteinCorrect.length,
    levenshteinSuccessRate: levenshteinTests.length > 0
      ? Math.round((levenshteinCorrect.length / levenshteinTests.length) * 10000) / 100
      : 0,
    nlpTests: nlpTests.length,
    nlpCorrect: nlpCorrect.length,
    nlpSuccessRate: nlpTests.length > 0
      ? Math.round((nlpCorrect.length / nlpTests.length) * 10000) / 100
      : 0,
    intentCorrect: intentCorrect.length,
    intentSuccessRate: Math.round((intentCorrect.length / results.length) * 10000) / 100,
    overallValid: overallValid.length,
    overallSuccessRate: Math.round((overallValid.length / results.length) * 10000) / 100,
    results,
  };
};

/**
 * Convenience: run all tests with Levenshtein disabled.
 * Useful to compare NLP-only results vs NLP+Levenshtein results.
 */
export const runAllTestsWithoutLevenshtein = (
  productNames: string[] = DEFAULT_PRODUCTS,
  customerNames: string[] = DEFAULT_CUSTOMERS,
  discountOptions: DiscountOption[] = PAYMENT_DISCOUNTS,
): TestRunSummary => runAllTests(productNames, customerNames, discountOptions, false);

/**
 * Format results as a copy-paste friendly TSV table.
 */
export const formatResultsAsTable = (summary: TestRunSummary): string => {
  const lines: string[] = [];

  // Header
  lines.push('No\tTeks Mentah (Input STT Error)\tTarget Database (Expected)\tHasil Ekstraksi NLP (Kuantitas/Nominal)\tHasil Koreksi Levenshtein\tStatus Validasi');
  lines.push('---\t---\t---\t---\t---\t---');

  summary.results.forEach((r, idx) => {
    const tc = r.testCase;
    const no = String(idx + 1);

    // Target
    const targetParts: string[] = [];
    if (tc.expected.productName) targetParts.push(`Produk: ${tc.expected.productName}`);
    if (tc.expected.customerName) targetParts.push(`Customer: ${tc.expected.customerName}`);
    if (tc.expected.paymentMethod) targetParts.push(`Metode: ${tc.expected.paymentMethod}`);
    if (tc.expected.label) targetParts.push(`Diskon: ${tc.expected.label}`);
    const target = targetParts.join('; ') || '-';

    // NLP
    const nlpParts: string[] = [];
    if (r.nlp.type === 'qty' && r.nlp.actualValue != null) {
      nlpParts.push(`Kuantitas = ${r.nlp.actualValue}`);
    } else if (r.nlp.type === 'amount' && r.nlp.actualValue != null) {
      nlpParts.push(`Nominal = ${r.nlp.actualValue}`);
    } else if (r.nlp.type === 'date' && r.nlp.actualValue != null) {
      nlpParts.push(`Tanggal = ${r.nlp.actualValue}`);
    }
    const nlp = nlpParts.join('; ') || (r.nlp.type !== 'none' ? `Gagal (expected: ${r.nlp.expectedValue})` : '-');

    // Levenshtein
    const lsParts: string[] = [];
    if (r.levenshtein.type !== 'none') {
      lsParts.push(r.levenshtein.actualMatch ?? 'tidak cocok');
      if (r.levenshtein.distance != null) {
        lsParts.push(`(Jarak = ${r.levenshtein.distance})`);
      }
    }
    const levenshtein = lsParts.join(' ') || '-';

    // Status
    const status = r.status === 'Valid' ? 'Valid / Berhasil' : r.status === 'Gagal' ? 'Gagal' : 'Partial';

    lines.push(`${no}\t${tc.rawInput}\t${target}\t${nlp}\t${levenshtein}\t${status}`);
  });

  // Summary
  lines.push('');
  lines.push('═══════════════════════════════════════════════');
  lines.push('RINGKASAN HASIL PENGUJIAN');
  lines.push('═══════════════════════════════════════════════');
  lines.push('');
  lines.push(`Total Skenario Uji: ${summary.totalTests}`);
  lines.push('');
  lines.push('--- Levenshtein Distance ---');
  lines.push(`Jumlah Uji Levenshtein: ${summary.levenshteinTests}`);
  lines.push(`Terkoreksi Benar: ${summary.levenshteinCorrect}`);
  lines.push(`Gagal: ${summary.levenshteinTests - summary.levenshteinCorrect}`);
  lines.push(`Success Rate: ${summary.levenshteinSuccessRate}%`);
  lines.push('');
  lines.push('--- NLP (Ekstraksi Kuantitas/Nominal) ---');
  lines.push(`Jumlah Uji NLP: ${summary.nlpTests}`);
  lines.push(`Ekstraksi Benar: ${summary.nlpCorrect}`);
  lines.push(`Gagal: ${summary.nlpTests - summary.nlpCorrect}`);
  lines.push(`Word Error Rate (WER): ${summary.nlpSuccessRate}%`);
  lines.push('');
  lines.push('--- Intent Detection ---');
  lines.push(`Intent Benar: ${summary.intentCorrect}`);
  lines.push(`Intent Salah: ${summary.totalTests - summary.intentCorrect}`);
  lines.push(`Intent Success Rate: ${summary.intentSuccessRate}%`);
  lines.push('');
  lines.push('--- Overall ---');
  lines.push(`Valid Penuh: ${summary.overallValid}`);
  lines.push(`Gagal/Partial: ${summary.totalTests - summary.overallValid}`);
  lines.push(`Overall Success Rate: ${summary.overallSuccessRate}%`);
  lines.push('');
  lines.push('Rumus:');
  lines.push('  Success Rate Levenshtein = Jumlah String Terkoreksi Benar / Total Skenario Uji Levenshtein x 100%');
  lines.push('  WER NLP = Tingkat keberhasilan sistem berbasis aturan (rule-based) dalam mengekstraksi dan menormalisasi entitas kuantitas (angka) dan nominal uang');

  return lines.join('\n');
};

/**
 * Generate a detailed JSON report for debugging.
 */
export const formatResultsAsJson = (summary: TestRunSummary): string => {
  const report = {
    summary: {
      totalTests: summary.totalTests,
      levenshteinSuccessRate: `${summary.levenshteinSuccessRate}%`,
      nlpSuccessRate: `${summary.nlpSuccessRate}%`,
      intentSuccessRate: `${summary.intentSuccessRate}%`,
      overallSuccessRate: `${summary.overallSuccessRate}%`,
    },
    failures: summary.results
      .filter(r => r.status !== 'Valid')
      .map(r => ({
        id: r.testCase.id,
        input: r.testCase.rawInput,
        expectedIntent: r.testCase.expectedIntent,
        actualIntents: r.commands.map(c => c.intent),
        levenshtein: r.levenshtein,
        nlp: r.nlp,
        statusDetail: r.statusDetail,
      })),
  };

  return JSON.stringify(report, null, 2);
};
