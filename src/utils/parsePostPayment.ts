import { VoiceIntent, VoiceSlots } from '../contants/voice';
import { normalizeVoiceText } from './normalizeVoiceText';
import { ParsedVoiceCommand, extractIndonesianNumber } from './parseIntent';

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasAnyKeyword = (text: string, keywords: string[]) => {
  const pattern = keywords.map(escapeRegExp).join('|');
  return new RegExp(`\\b(${pattern})\\b`, 'i').test(text);
};

const tokenize = (text: string) => text.split(' ').filter(Boolean);

const CANCEL_KEYWORDS = [
  'batal',
  'batalkan',
  'batalin',
  'cancel',
  'urungkan',
  'retur',
  'refund',
];

const SHARE_KEYWORDS = ['kirim', 'share', 'wa', 'whatsapp', 'bagikan', 'bagiin'];

const PRINT_KEYWORDS = ['cetak', 'print', 'struk', 'receipt', 'bill', 'stroke'];

const FINISH_KEYWORDS = ['selesai', 'finish', 'done', 'ok', 'udah', 'beres'];

// const AMOUNT_CONTEXT = ['nominal', 'bayar', 'dibayar', 'total', 'jumlah'];

const TRANSACTION_KEYWORDS = ['transaksi', 'order', 'tab', 'pembayaran'];

const REASON_MARKERS = ['karena', 'karna', 'alasan', 'alasannya', 'sebab', 'disebabkan'];

const extractAmount = (text: string): number | undefined => extractIndonesianNumber(text);

const extractCancelReason = (normalized: string): string | undefined => {
  const tokens = tokenize(normalized);
  if (tokens.length === 0) return undefined;

  const markerIndex = tokens.findIndex(token => REASON_MARKERS.includes(token));
  if (markerIndex >= 0) {
    const reason = tokens.slice(markerIndex + 1).join(' ').trim();
    return reason.length > 0 ? reason : undefined;
  }

  const filtered = tokens.filter(
    token =>
      !CANCEL_KEYWORDS.includes(token) &&
      !TRANSACTION_KEYWORDS.includes(token),
  );
  const reason = filtered.join(' ').trim();
  return reason.length > 0 ? reason : undefined;
};

export const parsePostPayment = (rawText: string): ParsedVoiceCommand => {
  const normalized = normalizeVoiceText(rawText);
  const amount = extractAmount(normalized);

  if (hasAnyKeyword(normalized, CANCEL_KEYWORDS)) {
    const reason = extractCancelReason(normalized);
    return {
      intent: 'cancel_transaction',
      slots: reason ? ({ reason } satisfies VoiceSlots) : {},
      confidence: reason ? 0.9 : 0.85,
      raw: rawText,
      normalized,
    };
  }

  if (hasAnyKeyword(normalized, SHARE_KEYWORDS)) {
    return {
      intent: 'share_receipt',
      slots: amount != null ? ({ amount } satisfies VoiceSlots) : {},
      confidence: 0.9,
      raw: rawText,
      normalized,
    };
  }

  if (hasAnyKeyword(normalized, PRINT_KEYWORDS)) {
    return {
      intent: 'print_receipt',
      slots: amount != null ? ({ amount } satisfies VoiceSlots) : {},
      confidence: 0.95,
      raw: rawText,
      normalized,
    };
  }

  if (hasAnyKeyword(normalized, FINISH_KEYWORDS)) {
    return {
      intent: 'finish',
      slots: amount != null ? ({ amount } satisfies VoiceSlots) : {},
      confidence: 0.95,
      raw: rawText,
      normalized,
    };
  }

  // if (hasAnyKeyword(normalized, AMOUNT_CONTEXT)) {
  //   return {
  //     intent: 'add_nominal_payment',
  //     slots: amount != null ? ({ amount } satisfies VoiceSlots) : {},
  //     confidence: amount != null ? 0.9 : 0.65,
  //     raw: rawText,
  //     normalized,
  //   };
  // }

  return {
    intent: 'unknown' as VoiceIntent,
    slots: {},
    confidence: 0,
    raw: rawText,
    normalized,
  };
};

export const parsePostPaymentStream = (rawText: string): ParsedVoiceCommand[] => {
  const normalized = normalizeVoiceText(rawText);
  const tokens = tokenize(normalized);

  if (tokens.length === 0) return [parsePostPayment(rawText)];

  const results: ParsedVoiceCommand[] = [];
  let index = 0;

  while (index < tokens.length) {
    let matched = false;
    // scan forward to find the first matching segment (shortest match)
    for (let end = index + 1; end <= tokens.length; end += 1) {
      const segment = tokens.slice(index, end).join(' ');
      const parsed = parsePostPayment(segment);
      if (parsed.intent === 'unknown') continue;

      // if this is a cancel command, try to include a following reason until
      // we hit another clear action keyword (print/share/finish/add_nominal)
      if (parsed.intent === 'cancel_transaction') {
        // compute a boundary where next action keyword appears
        const ACTION_KEYWORDS = new Set([
          ...CANCEL_KEYWORDS,
          ...SHARE_KEYWORDS,
          ...PRINT_KEYWORDS,
          ...FINISH_KEYWORDS,
          // ...AMOUNT_CONTEXT,
        ]);

        let end2 = end;
        while (end2 < tokens.length && !ACTION_KEYWORDS.has(tokens[end2])) {
          end2 += 1;
        }

        if (end2 > end) {
          const longSegment = tokens.slice(index, end2).join(' ');
          const parsedLong = parsePostPayment(longSegment);
          if (parsedLong.intent !== 'unknown') {
            results.push(parsedLong);
            index = end2;
            matched = true;
            break;
          }
        }
      }

      // avoid duplicate single-token matches for the same intent (eg "cetak struk")
      const INTENT_KEYWORD_MAP: Record<string, string[]> = {
        print_receipt: PRINT_KEYWORDS,
        share_receipt: SHARE_KEYWORDS,
        finish: FINISH_KEYWORDS,
      };

      const intentKeywords = INTENT_KEYWORD_MAP[parsed.intent as string];
      if (intentKeywords && end < tokens.length && intentKeywords.includes(tokens[end])) {
        // extend to consume contiguous intent keywords
        let endX = end;
        while (endX < tokens.length && intentKeywords.includes(tokens[endX])) endX += 1;
        const combined = tokens.slice(index, endX).join(' ');
        const parsedCombined = parsePostPayment(combined);
        results.push(parsedCombined);
        index = endX;
      } else {
        results.push(parsed);
        index = end;
      }
      matched = true;
      break;
    }

    if (!matched) index += 1;
  }

  return results.length > 0 ? results : [parsePostPayment(rawText)];
};