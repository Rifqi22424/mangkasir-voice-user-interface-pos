import type { DiscountOption } from './parsePaymentMethod';
import { parsePaymentMethodStream } from './parsePaymentMethod';
import { parseCustomerSelectionStream } from './parseCustomerSelection';
import { parsePostPaymentStream } from './parsePostPayment';
import { parseIntentStream, type ParsedVoiceCommand } from './parseIntent';
import { normalizeVoiceText } from './normalizeVoiceText';
// import { VoiceIntent } from '../contants/voice';
// import { classifySegment } from './voiceClassifier';

export type VoiceTestMode =
  | 'product_selection'
  | 'payment_method'
  | 'customer_selection'
  | 'post_payment';

export type VoiceInteractionMode = 'eager' | 'safety';

export type LayoutMode = 'mobile' | 'tablet';

export type MobileStage = 'product_customer' | 'payment_method' | 'post_payment';

export type TabletStage = 'main' | 'post_payment';

export type StageMode = MobileStage | TabletStage;

export type StageNavigationDirection = 'forward' | 'back';

const ALL_MODULES: VoiceTestMode[] = [
  'product_selection',
  'customer_selection',
  'payment_method',
  'post_payment',
];

type StageNavRule = {
  direction: StageNavigationDirection;
  phrases: string[];
};

// Stage navigation phrases, keyed by `${layout}:${stage}`
const STAGE_NAVIGATION: Record<string, StageNavRule[]> = {
  // ── Mobile ──
  'mobile:product_customer': [
    { direction: 'forward', phrases: ['selesai', 'selesaikan', 'bayar', 'checkout', 'lanjut bayar', 'udah', 'beres'] },
  ],
  'mobile:payment_method': [
    { direction: 'forward', phrases: ['selesai', 'udah', 'beres'] },
    { direction: 'back', phrases: ['kembali', 'balik'] },
  ],

  // ── Tablet ──
  'tablet:main': [
    { direction: 'forward', phrases: ['selesai', 'selesaikan', 'udah', 'beres', 'selesai transaksi', 'selesaikan transaksi', 'pesanan selesai'] },
  ],
  'tablet:post_payment': [
    { direction: 'back', phrases: ['kembali', 'selesai', 'udah', 'beres'] },
  ],
};

const NEXT_STAGE: Record<string, Record<StageNavigationDirection, StageMode | null>> = {
  'mobile:product_customer': { forward: 'payment_method', back: null },
  'mobile:payment_method':   { forward: 'post_payment',  back: 'product_customer' },
  'tablet:main':             { forward: 'post_payment',   back: null },
  'tablet:post_payment':     { forward: 'main',           back: 'main' },
};

type InteractionInput = {
  input: string;
  layout: LayoutMode;
  interactionMode: VoiceInteractionMode;
  stage: StageMode;
  activeModule: VoiceTestMode;
  productNames: string[];
  discountOptions: DiscountOption[];
  customerNames: string[];
  useLevenshtein?: boolean;
};

type InteractionResult = {
  nextStage: StageMode;
  nextModule: VoiceTestMode;
  commands: ParsedVoiceCommand[];
  message: string;
  stageChanged: boolean;
  moduleChanged: boolean;
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasAnyPhrase = (text: string, phrases: string[]) =>
  phrases.some(phrase => new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'i').test(text));

const MODULE_SPLIT_REGEX = /(?:,|\.|\blalu\b|\bkemudian\b|\bterus\b|\bsetelah itu\b|\bdan\b)/i;

const MODULE_PHRASES: Record<VoiceTestMode, string[]> = {
  product_selection: [
    'mode produk',
    'pindah ke produk',
    'ke produk',
    'mode barang',
    'pindah ke barang',
    'ke barang',
    'produk',
    'barang'
  ],
  customer_selection: [
    'mode pelanggan',
    'pindah ke pelanggan',
    'ke pelanggan',
    'mode customer',
    'ke customer',
    'pelanggan','nama', 
    'atas nama',
    'nama pelanggan',
    'customer'
  ],
  payment_method: [
    'mode pembayaran',
    'mode bayar',
    'pindah ke pembayaran',
    'pindah ke bayar',
    'ke pembayaran',
    'ke bayar',
    'bayar',
    'pembayaran'
  ],
  post_payment: [
    'mode post payment',
    'mode pasca bayar',
    'mode struk',
    'pindah ke post payment',
    'pindah ke pasca bayar',
    'pindah ke struk',
    'ke post payment',
    'ke pasca bayar',
    'ke struk',
  ],
};

export const visibleModulesForStage = (
  layout: LayoutMode,
  stage: StageMode,
): VoiceTestMode[] => {
  if (layout === 'tablet') {
    return stage === 'post_payment'
      ? ['post_payment']
      : ['product_selection', 'customer_selection', 'payment_method'];
  }

  switch (stage) {
    case 'product_customer':
      return ['product_selection', 'customer_selection'];
    case 'payment_method':
      return ['payment_method'];
    case 'post_payment':
    default:
      return ['post_payment'];
  }
};

/**
 * Detect stage navigation from voice input.
 * Uses strict matching: the entire input must be (approximately) just the
 * trigger phrase, with optional filler words like "oke"/"ya"/"dong".
 * This prevents "bayar nasi goreng 2" from triggering stage nav.
 */
const detectStageNavigation = (
  normalized: string,
  layout: LayoutMode,
  stage: StageMode,
): { nextStage: StageMode; direction: StageNavigationDirection } | null => {
  const key = `${layout}:${stage}`;
  const rules = STAGE_NAVIGATION[key];
  console.log("rules v2 ", rules);
  if (!rules) return null;

  const trimmed = normalized.trim();
  console.log("trimmed v2 ", trimmed);

  for (const rule of rules) {
    for (const phrase of rule.phrases) {
      const regex = new RegExp(
        `^(?:oke\\s+|ya\\s+|tolong\\s+)?${escapeRegExp(phrase)}(?:\\s+(?:dong|ya|dulu))?$`,
        'i',
      );
      if (regex.test(trimmed)) {
        const nextStage = NEXT_STAGE[key]?.[rule.direction];
        if (nextStage) {
          return { nextStage, direction: rule.direction };
        }
      }
    }
  }

  return null;
};

export type VoiceArmAction = 'arm' | 'disarm';

// Wake word turns voice detection on; stop words turn it back off. Matched as
// a strict whole-utterance phrase (same convention as detectStageNavigation)
// so normal commands like "kasirnya nasi goreng" don't accidentally trigger it.
const ARM_PHRASES = ['mangkasir', 'mang kasir', 'kasir', 'makasih', 'mangkasi', 'makasi', 'nyalakan'];
const DISARM_PHRASES = ['hentikan', 'matikan'];

const matchesStrictPhrase = (trimmed: string, phrase: string): boolean => {
  const regex = new RegExp(
    `^(?:oke\\s+|ya\\s+|tolong\\s+)?${escapeRegExp(phrase)}(?:\\s+(?:dong|ya|dulu))?$`,
    'i',
  );
  return regex.test(trimmed);
};

export const detectVoiceArmCommand = (rawInput: string): VoiceArmAction | null => {
  const trimmed = normalizeVoiceText(rawInput).trim();
  if (!trimmed) return null;

  if (DISARM_PHRASES.some(phrase => matchesStrictPhrase(trimmed, phrase))) {
    return 'disarm';
  }
  if (ARM_PHRASES.some(phrase => matchesStrictPhrase(trimmed, phrase))) {
    return 'arm';
  }
  return null;
};

export type VoiceConfirmAnswer = 'confirm' | 'cancel';

// Confirmation words for destructive actions (delete_product, clear_cart,
// cancel_transaction). Matched on a light normalization only (lowercase +
// strip punctuation) — NOT normalizeVoiceText, because "ya" is stripped as a
// filler word there and would never be seen as a standalone answer.
const CONFIRM_ANSWER_PHRASES = ['iya', 'ya', 'oke', 'iyah'];
const REJECT_ANSWER_PHRASES = ['ga', 'ngga', 'nggak', 'engga', 'enggak'];

const stripToWords = (input: string): string =>
  input.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

export const detectVoiceConfirmation = (rawInput: string): VoiceConfirmAnswer | null => {
  const trimmed = stripToWords(rawInput);
  if (!trimmed) return null;

  if (REJECT_ANSWER_PHRASES.includes(trimmed)) return 'cancel';
  if (CONFIRM_ANSWER_PHRASES.includes(trimmed)) return 'confirm';
  return null;
};

const detectModuleChange = (normalized: string): VoiceTestMode | null => {
  const entries = Object.entries(MODULE_PHRASES) as Array<[VoiceTestMode, string[]]>;
  for (const [module, phrases] of entries) {
    if (hasAnyPhrase(normalized, phrases)) return module;
  }
  return null;
};

const detectFirstVisibleModuleCue = (
  normalized: string,
  visibleModules: VoiceTestMode[],
): { module: VoiceTestMode; phrase: string; index: number } | null => {
  let hit: { module: VoiceTestMode; phrase: string; index: number } | null = null;

  visibleModules.forEach(module => {
    const phrases = MODULE_PHRASES[module] || [];
    phrases.forEach(phrase => {
      const regex = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'i');
      const match = regex.exec(normalized);
      if (!match || match.index === undefined) {
        return;
      }

      if (!hit || match.index < hit.index) {
        hit = {
          module,
          phrase,
          index: match.index,
        };
      }
    });
  });

  return hit;
};

// const stripCuePhrase = (text: string, phrase: string) =>
//   text.replace(new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'i'), ' ').trim();

// const parseCommandsForSingleMode = (
//   input: string,
//   mode: VoiceTestMode,
//   productNames: string[],
//   discountOptions: DiscountOption[],
// ) => parseCommandsForModes(input, [mode], productNames, discountOptions);

// const TOKEN_CATEGORIES: Array<{ name: string; keywords: string[] }> = [
//   {
//     name: 'product',
//     keywords: ['tambah', 'nambah', 'add', 'masukkan', 'tambahin', 'hapus', 'delete', 'buang', 'remove', 'apus', 'ubah', 'ganti', 'edit', 'rubah', 'genti', 'gajadi', 'gausah', 'gak jadi', 'ga jadi', 'ga usah', 'gak usah', 'nggak jadi', 'nggak usah', 'gak', 'ga', 'nggak', 'kurang', 'kurangi', 'dikurangin', 'kurangin', 'dikurangi'],
//   },
//   {
//     name: 'customer',
//     keywords: ['pelanggan', 'customer', 'client', 'tamu', 'tab', 'cari', 'search', 'pilih', 'select', 'buat', 'create', 'daftar', 'nama', 'atas nama', 'nama pelanggan'],
//   },
//   {
//     name: 'payment_method',
//     keywords: ['metode', 'cara', 'bayar', 'pembayaran', 'qris', 'qyuris', 'qr', 'transfer', 'tf', 'tunai', 'cash'],
//   },
//   {
//     name: 'discount',
//     keywords: ['diskon', 'potongan', 'discount'],
//   },
//   {
//     name: 'nominal',
//     keywords: ['dibayar', 'nominal'],
//   },
//   {
//     name: 'post_payment',
//     keywords: ['cetak', 'print', 'bagikan', 'share', 'batal', 'cancel'],
//   },
//   {
//     name: 'finish',
//     keywords: ['selesai', 'finish', 'done', 'ok'],
//   },
// ];

export const MODULE_STAGE_MAPPING: Record<LayoutMode, Record<VoiceTestMode, StageMode>> = {
  mobile: {
    product_selection: 'product_customer',
    customer_selection: 'product_customer',
    payment_method: 'payment_method',
    post_payment: 'post_payment',
  },
  tablet: {
    product_selection: 'main',
    customer_selection: 'main',
    payment_method: 'main',
    post_payment: 'post_payment',
  },
};

// const splitIntoSegments = (input: string): string[] => {
//   const rawSegments = input
//     .split(/(?:,|\.(?!\d)|\blalu\b|\bkemudian\b|\bterus\b|\bsetelah itu\b|\bdan\b)/i)
//     .map(part => part.trim())
//     .filter(Boolean);

//   const finalSegments: string[] = [];

//   rawSegments.forEach(rawSeg => {
//     const tokens = rawSeg.split(/\s+/).filter(Boolean);
//     if (tokens.length === 0) return;

//     let currentSegment: string[] = [];
//     let currentCategory: string | undefined = undefined;

//     tokens.forEach(token => {
//       const lowerToken = token.toLowerCase();
//       let foundCategory: string | undefined = undefined;
//       for (const cat of TOKEN_CATEGORIES) {
//         if (cat.keywords.includes(lowerToken)) {
//           foundCategory = cat.name;
//           break;
//         }
//       }

//     if (foundCategory !== undefined) {
//         if (currentCategory !== undefined) {
//           if (currentCategory !== foundCategory) {
//             // Different category → split
//             if (currentSegment.length > 0) {
//               finalSegments.push(currentSegment.join(' '));
//             }
//             currentSegment = [token];
//             currentCategory = foundCategory;
//           } else {
//             // Same category → continue building segment
//             currentSegment.push(token);
//           }
//         } else {
//           // First category token — DON'T split, just start tracking
//           currentSegment.push(token);
//           currentCategory = foundCategory;
//         }
//       } else {
//         currentSegment.push(token);
//       }
//     });

//     if (currentSegment.length > 0) {
//       finalSegments.push(currentSegment.join(' '));
//     }
//   });

//   return finalSegments;
// };

const parseCommandsForModes = (
  input: string,
  modes: VoiceTestMode[],
  productNames: string[],
  discountOptions: DiscountOption[],
  customerNames: string[] = [],
  useLevenshtein = true,
): ParsedVoiceCommand[] => {
  const commands: ParsedVoiceCommand[] = [];

  modes.forEach(mode => {
    switch (mode) {
      case 'product_selection':
        commands.push(...parseIntentStream(input, productNames, useLevenshtein));
        break;
      case 'customer_selection':
        commands.push(...parseCustomerSelectionStream(input, customerNames, useLevenshtein));
        break;
      case 'payment_method':
        commands.push(...parsePaymentMethodStream(input, { discountOptions, useLevenshtein }));
        break;
      case 'post_payment':
        commands.push(...parsePostPaymentStream(input));
        break;
      default:
        break;
    }
  });

  const filtered = commands.filter(command => command.intent !== 'unknown');

  const hasRichSlots = new Map<string, boolean>();
  filtered.forEach(command => {
    const entries = Object.entries(command.slots || {}).filter(([, value]) => value !== undefined);
    if (entries.length > 0) {
      hasRichSlots.set(command.intent, true);
    }
  });

  const seen = new Set<string>();
  const unique: ParsedVoiceCommand[] = [];

  filtered.forEach(command => {
    const slotEntries = Object.entries(command.slots || {})
      .filter(([, value]) => value !== undefined)
      .sort((a, b) => a[0].localeCompare(b[0]));
    if (slotEntries.length === 0 && hasRichSlots.get(command.intent)) {
      return;
    }
    const key = `${command.intent}|${JSON.stringify(slotEntries)}`;
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(command);
  });

  return unique;
};
// const isFallbackIntent = (intent: string, segment: string): boolean => {
//   if (intent === 'search_customer') {
//     const normalized = normalizeVoiceText(segment);
//     const customerKeywords = [
//       'pelanggan',
//       'nama', 
//       'atas nama',
//       'nama pelanggan',
//       'customer',
//       'client',
//       'member',
//       'tamu',
//       'tab',
//       'cari',
//       'pilih',
//       'select',
//       'temukan',
//       'lookup',
//       'find',
//     ];
//     return !hasAnyPhrase(normalized, customerKeywords);
//   }
//   return false;
// };

export const runVoiceInteraction = ({
  input,
  layout,
  interactionMode,
  stage,
  activeModule,
  productNames,
  discountOptions,
  customerNames,
  useLevenshtein = true,
}: InteractionInput): InteractionResult => {
  const normalized = normalizeVoiceText(input);
  const visibleModules = visibleModulesForStage(layout, stage);

  if (interactionMode === 'safety') {
    // 1. Stage navigation (highest priority — moving between screens)
    const stageNav = detectStageNavigation(normalized, layout, stage);
    if (stageNav) {
      const nextModules = visibleModulesForStage(layout, stageNav.nextStage);
      return {
        nextStage: stageNav.nextStage,
        nextModule: nextModules[0] ?? activeModule,
        commands: [],
        message: `Berpindah ke ${stageNav.nextStage.replace(/_/g, ' ')}`,
        stageChanged: true,
        moduleChanged: true,
      };
    }

    // 2. Module change (switching parsers within the same stage)
    const moduleHit = detectModuleChange(normalized);
    if (moduleHit && moduleHit !== activeModule && visibleModules.includes(moduleHit)) {
      const commands = parseCommandsForModes(input, [moduleHit], productNames, discountOptions, customerNames, useLevenshtein);
      return {
        nextStage: stage,
        nextModule: moduleHit,
        commands,
        message: commands.length > 0 ? '' : `Mode berpindah ke ${moduleHit.replace('_', ' ')}`,
        stageChanged: false,
        moduleChanged: true,
      };
    }
  }

    if (interactionMode === 'eager') {
      // 1. Parse ALL commands from the full input first
      const commands = parseCommandsForModes(
        input,
        ALL_MODULES,
        productNames,
        discountOptions,
        customerNames,
        useLevenshtein,
      );

      // 2. Stage navigation — only treat as a pure nav action if there are
      //    no commands to run. If commands exist, let the module/stage
      //    auto-transition logic below handle stage change AFTER the
      //    commands are queued (see hook's command-queue effect).
      // if (commands.length === 0) {
        console.log("normalized m2", normalized);
        console.log("layout m2", layout);
        console.log("stage m2", stage);
        const stageNav = detectStageNavigation(normalized, layout, stage);
        console.log("stageNav m2", stageNav);
        if (stageNav) {
          const nextModules = visibleModulesForStage(layout, stageNav.nextStage);
          return {
            nextStage: stageNav.nextStage,
            nextModule: nextModules[0] ?? activeModule,
            commands: [],
            message: `Berpindah ke ${stageNav.nextStage.replace(/_/g, ' ')}`,
            stageChanged: true,
            moduleChanged: true,
          };
        }
      // }

      // 3. Explicit module-change cue
      const moduleHit = detectModuleChange(normalized);
      const nextModule =
        moduleHit && moduleHit !== activeModule && visibleModules.includes(moduleHit)
          ? moduleHit
          : activeModule;
      const moduleChanged = nextModule !== activeModule;

      // 4. Auto-transition stage based on resolved module
      const targetStage = MODULE_STAGE_MAPPING[layout][nextModule];
      const stageChanged = targetStage != null && targetStage !== stage;
      const nextStage = targetStage ?? stage;

      return {
        nextStage,
        nextModule,
        commands,
        message: commands.length === 0 ? 'Tidak ada intent terdeteksi' : '',
        stageChanged,
        moduleChanged,
      };
    }

  const commands = parseCommandsForModes(input, [activeModule], productNames, discountOptions, customerNames, useLevenshtein);

  return {
    nextStage: stage,
    nextModule: activeModule,
    commands,
    message: commands.length === 0 ? 'Tidak ada intent terdeteksi' : '',
    stageChanged: false,
    moduleChanged: false,
  };
};
