import { VoiceIntent, VoiceSlots, VOICE_SYNONYMS } from '../contants/voice';
import { normalizeVoiceText } from './normalizeVoiceText';
import { ParsedVoiceCommand } from './parseIntent';

// ─── Customer name fuzzy matching ──────────────────────────────────────

const levenshteinDistance = (a: string, b: string): number => {
  if (a === b) return 0;
  if (!a) return b.length;
  if (!b) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
};

const isDistanceAcceptable = (distance: number, length: number): boolean => {
  const threshold = Math.max(1, Math.round(length * 0.3));
  return distance <= threshold;
};

let _useLevenshtein = true;

const findBestCustomerMatch = (
  phrase: string,
  customerNames?: string[],
): string | null => {
  if (!customerNames || customerNames.length === 0) return null;
  const normalized = phrase.toLowerCase().trim();
  if (!normalized) return null;

  if (!_useLevenshtein) {
    // Exact match only
    return customerNames.find(name => normalizeVoiceText(name) === normalized) ?? null;
  }

  let best: string | null = null;
  let bestDistance = Infinity;

  customerNames.forEach(name => {
    const candidate = normalizeVoiceText(name);
    const distance = levenshteinDistance(normalized, candidate);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = name;
    }
  });

  if (!best) return null;
  return isDistanceAcceptable(bestDistance, normalized.length) ? best : null;
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasAnyKeyword = (text: string, keywords: readonly string[]) => {
  if (keywords.length === 0) return false;
  const pattern = keywords.map(escapeRegExp).join('|');
  return new RegExp(`\\b(${pattern})\\b`, 'i').test(text);
};

const DIGIT_WORDS: Record<string, string> = {
  nol: '0',
  kosong: '0',
  satu: '1',
  dua: '2',
  tiga: '3',
  empat: '4',
  lima: '5',
  enam: '6',
  tujuh: '7',
  delapan: '8',
  sembilan: '9',
};

const STOPWORDS = new Set([
  'pelanggan',
  'nama', 
  'namanya',
  'atas',
  'atas nama',
  'nama pelanggan',
  'customer',
  'client',
  'member',
  'baru',
  'new',
  'buat',
  'create',
  'daftar',
  'tambah',
  'cari',
  'search',
  'pilih',
  'select',
  'yang',
  'namanya',
  'nama',
  'tab',
  'tamu',
  'walkin',
  'walk',
  'in',
  'cepat',
  'alamat',
  'jadi',
  'menjadi',
  'ubah',
  'ganti',
  'edit',
  'upgrade',
]);

const PHONE_MARKERS = new Set(['nomor', 'no', 'hp', 'telepon', 'telp', 'wa']);

const tokenize = (text: string) => text.split(' ').filter(Boolean);

const isCustomerBoundaryToken = (token: string) =>
  hasAnyKeyword(token, [
    ...VOICE_SYNONYMS.add,
    ...VOICE_SYNONYMS.delete,
    ...VOICE_SYNONYMS.change,
    'cari',
    'search',
    'pilih',
    'select',
    'buat',
    'create',
    'daftar',
  ]);

const isPhoneToken = (token: string): boolean =>
  /^\d+$/.test(token) || DIGIT_WORDS[token] !== undefined;

const consumePhoneRun = (tokens: string[], start: number) => {
  let digits = '';
  let end = start;

  while (end < tokens.length && isPhoneToken(tokens[end])) {
    const token = tokens[end];
    digits += DIGIT_WORDS[token] ?? token;
    end += 1;
  }

  return digits.length >= 6 ? { phone: digits, start, end } : null;
};

const extractPhone = (tokens: string[]) => {
  for (let i = 0; i < tokens.length; i += 1) {
    if (PHONE_MARKERS.has(tokens[i])) {
      const run = consumePhoneRun(tokens, i + 1);
      if (run) return run;
    }
  }

  let best: { phone: string; start: number; end: number } | null = null;
  for (let i = 0; i < tokens.length; i += 1) {
    const run = consumePhoneRun(tokens, i);
    if (run && (!best || run.phone.length > best.phone.length)) {
      best = run;
    }
  }

  return best;
};

const extractAddress = (tokens: string[]) => {
  const idx = tokens.indexOf('alamat');
  if (idx < 0) return null;
  const address = tokens.slice(idx + 1).join(' ').trim();
  return address.length > 0 ? { address, start: idx, end: tokens.length } : null;
};

const removeRanges = (tokens: string[], ranges: Array<{ start: number; end: number }>) => {
  if (ranges.length === 0) return tokens;
  const remove = new Set<number>();
  ranges.forEach(range => {
    for (let i = range.start; i < range.end; i += 1) remove.add(i);
  });
  return tokens.filter((_, idx) => !remove.has(idx));
};

const CUSTOMER_NAME_MARKERS = [
  'atas nama',
  'nama pelanggan',
  'namanya',
  'customer',
  'pelanggan',
  'client',
  'member',
  'nama',
];

const extractName = (tokens: string[]) => {
  const text = tokens.join(' ');

  for (const marker of CUSTOMER_NAME_MARKERS) {
    const idx = text.indexOf(marker);
    if (idx >= 0) {
      const name = text.slice(idx + marker.length).trim().split(/\s+/)[0];
      if (name && name.length > 0) return name;
    }
  }

  // if (!useFallback) return null;

  const fallback = tokens
    .filter(token => !STOPWORDS.has(token))
    .join(' ')
    .trim();

  return fallback;
};

const parseContactParts = (inputTokens: string[]) => {
  const tokens = [...inputTokens];
  const ranges: Array<{ start: number; end: number }> = [];
  let phone: string | undefined;
  let address: string | undefined;

  const addressHit = extractAddress(tokens);
  if (addressHit) {
    address = addressHit.address;
    ranges.push({ start: addressHit.start, end: addressHit.end });
  }

  const phoneHit = extractPhone(tokens);
  if (phoneHit) {
    phone = phoneHit.phone;
    ranges.push({ start: phoneHit.start, end: phoneHit.end });
  }

  const nameTokens = removeRanges(tokens, ranges);
  const name = extractName(nameTokens);

  return {
    name: name && name.length > 0 ? name : undefined,
    phone,
    address,
  };
};

const buildIntent = (
  intent: VoiceIntent,
  slots: VoiceSlots,
  confidence: number,
  raw: string,
  normalized: string,
): ParsedVoiceCommand => ({
  intent,
  slots,
  confidence,
  raw,
  normalized,
});

const isCustomerCommandComplete = (command: ParsedVoiceCommand): boolean => {
  switch (command.intent) {
    case 'add_walkin':
      return true;
    case 'search_customer':
      return Boolean(command.slots.customer);
    case 'create_customer':
      return Boolean(command.slots.name || command.slots.phone || command.slots.address);
    case 'upgrade_walkin':
      return Boolean(
        command.slots.tabName && (command.slots.name || command.slots.phone || command.slots.address),
      );
    case 'edit_customer':
      return Boolean(
        command.slots.currentName && (command.slots.name || command.slots.phone || command.slots.address),
      );
    case 'delete_tab':
      return Boolean(command.slots.tabName || command.slots.customer);
    default:
      return false;
  }
};

export const parseCustomerSelection = (
  rawText: string,
  customerNames?: string[],
  useLevenshtein = true,
): ParsedVoiceCommand => {
  const normalized = normalizeVoiceText(rawText);
  const tokens = tokenize(normalized);

  const hasAddKeyword = hasAnyKeyword(normalized, VOICE_SYNONYMS.add);
  const hasChangeKeyword = hasAnyKeyword(normalized, VOICE_SYNONYMS.change);
  const hasDeleteKeyword = hasAnyKeyword(normalized, VOICE_SYNONYMS.delete);
  const hasSearchKeyword = hasAnyKeyword(normalized, ['cari', 'search', 'temukan', 'lookup']);
  const hasCustomerContext = hasAnyKeyword(normalized, [
    ...VOICE_SYNONYMS.customer,
    'pelanggan',
    'customer',
    'client',
    'member',
    'pilih', 'select', 'atas nama', 'pelanggan', 'namanya', 'nama pelanggan'
  ]);

  const isAddWalkin =
    hasAnyKeyword(normalized, ['tambah tab', 'tab cepat', 'tab tamu', 'tambah tab cepat', 'tambah tab tamu']) ||
    (hasAddKeyword && hasAnyKeyword(normalized, ['tab', 'tamu', 'walkin', 'walk in', 'cepat']));

  if (isAddWalkin) {
    return buildIntent('add_walkin', {}, 0.9, rawText, normalized);
  }

  const deleteTab = hasDeleteKeyword && hasAnyKeyword(normalized, ['tab', 'teb', 'tamu']);
  if (deleteTab) {
    const tabIndex = tokens.indexOf('tab') >= 0 ? tokens.indexOf('tab') : tokens.indexOf('teb');
    const tamuIndex = tokens.indexOf('tamu');
    const start = tabIndex >= 0 ? tabIndex + 1 : tamuIndex >= 0 ? tamuIndex + 1 : 0;
    const rawTabName = tokens.slice(start).join(' ').trim();
    // No name (or no match) means "delete the current tab" — leave tabName unset so the
    // executor falls back to the selected tab, rather than reporting an unknown intent.
    const tabName = rawTabName.length > 0 ? findBestCustomerMatch(rawTabName, customerNames) : null;
    const slots = tabName ? ({ tabName } satisfies VoiceSlots) : {};
    return buildIntent('delete_tab', slots, tabName ? 0.9 : 0.6, rawText, normalized);
  }

  // if (hasDeleteKeyword) {
  //   const name = extractName(tokens);
  //   const slots = name.length > 0 ? ({ customer: name } satisfies VoiceSlots) : {};
  //   return buildIntent('delete_tab', slots, name.length > 0 ? 0.85 : 0.6, rawText, normalized);
  // }

  const upgradeKeywords = hasChangeKeyword && hasAnyKeyword(normalized, ['tamu', 'tab', 'walkin', 'walk in']);
  if (upgradeKeywords && hasAnyKeyword(normalized, ['jadi', 'menjadi'])) {
    const splitIndex = tokens.indexOf('menjadi') >= 0 ? tokens.indexOf('menjadi') : tokens.indexOf('jadi');
    const changeIndex = tokens.findIndex(token => hasAnyKeyword(token, VOICE_SYNONYMS.change));
    const start = changeIndex >= 0 ? changeIndex + 1 : 0;
    const tabName = tokens.slice(start, splitIndex).join(' ').trim();
    const remainder = tokens.slice(splitIndex + 1);
    const contact = parseContactParts(remainder);
    const slots: VoiceSlots = {
      tabName: tabName.length > 0 ? tabName : undefined,
      name: contact.name,
      phone: contact.phone,
      address: contact.address,
    };
    return buildIntent('upgrade_walkin', slots, tabName.length > 0 ? 0.9 : 0.7, rawText, normalized);
  }

  if (hasChangeKeyword && hasAnyKeyword(normalized, ['jadi', 'menjadi'])) {
    const splitIndex = tokens.indexOf('menjadi') >= 0 ? tokens.indexOf('menjadi') : tokens.indexOf('jadi');
    const changeIndex = tokens.findIndex(token => hasAnyKeyword(token, VOICE_SYNONYMS.change));
    const start = changeIndex >= 0 ? changeIndex + 1 : 0;
    const rawCurrentName = tokens.slice(start, splitIndex).join(' ').trim();
    console.log("rawCurrentName d4", rawCurrentName);
    const currentName = findBestCustomerMatch(rawCurrentName, customerNames);
    if (currentName === null) return buildIntent('unknown' as VoiceIntent, {}, 0, rawText, normalized);
    const remainder = tokens.slice(splitIndex + 1);
    const contact = parseContactParts(remainder);
    const slots: VoiceSlots = {
      currentName: currentName,
      name: contact.name,
      phone: contact.phone,
      address: contact.address,
    };
    return buildIntent('edit_customer', slots, currentName.length > 0 ? 0.85 : 0.65, rawText, normalized);
  }

  const createCustomer = hasAnyKeyword(normalized, ['buat', 'create', 'daftar', 'baru', 'new']);
  // if (createCustomer || (hasAddKeyword && hasCustomerContext)) {
  if ((createCustomer || hasAddKeyword) && hasCustomerContext) {
    const contact = parseContactParts(tokens);
    const slots: VoiceSlots = {
      name: contact.name,
      phone: contact.phone,
      address: contact.address,
    };
    return buildIntent('create_customer', slots, contact.name ? 0.9 : 0.7, rawText, normalized);
  }

  // if (hasSearchKeyword || hasCustomerContext) {
  if (hasSearchKeyword) {
    const extracted = extractName(tokens);
    const name = findBestCustomerMatch(extracted, customerNames);
    if (name == null) return buildIntent('unknown' as VoiceIntent, {}, 0, rawText, normalized);
    const slots = name.length > 0 ? ({ customer: name } satisfies VoiceSlots) : {};
    return buildIntent('search_customer', slots, name.length > 0 ? 0.9 : 0.6, rawText, normalized);
  }

  if (hasCustomerContext) {
    const extracted = extractName(tokens);
    const name = extracted ? (findBestCustomerMatch(extracted, customerNames) ?? extracted) : null;
    const slots = name && name.length > 0 ? ({ customer: name } satisfies VoiceSlots) : {};
    return buildIntent('search_customer', slots, name && name.length > 0 ? 0.9 : 0.6, rawText, normalized);
  }

  // Fallback: treat any remaining non-empty input as search_customer
  // const fallbackName = extractName(tokens);
  // if (fallbackName.length > 0) {
  //   const slots = { customer: fallbackName } satisfies VoiceSlots;
  //   return buildIntent('search_customer', slots, 0.8, rawText, normalized);
  // }

  return buildIntent('unknown' as VoiceIntent, {}, 0, rawText, normalized);
};


export const parseCustomerSelectionStream = (
  rawText: string,
  customerNames?: string[],
  useLevenshtein = true,
): ParsedVoiceCommand[] => {
  _useLevenshtein = useLevenshtein;
  const normalized = normalizeVoiceText(rawText);
  const tokens = tokenize(normalized);

  if (tokens.length === 0) return [parseCustomerSelection(rawText, customerNames, useLevenshtein)];

  const segments: string[] = [];
  let current: string[] = [];

  tokens.forEach(token => {
    if (isCustomerBoundaryToken(token) && current.length > 0) {
      segments.push(current.join(' '));
      current = [token];
      return;
    }
    current.push(token);
  });

  if (current.length > 0) {
    segments.push(current.join(' '));
  }

  const results = segments
    .map(seg => parseCustomerSelection(seg, customerNames, useLevenshtein))
    .filter(parsed => parsed.intent !== 'unknown');

  return results.length > 0 ? results : [parseCustomerSelection(rawText, customerNames, useLevenshtein)];
};