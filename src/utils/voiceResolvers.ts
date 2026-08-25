import { VoiceSlots } from '../contants/voice';

export type ResolveResult =
  | { status: 'ok'; slots: VoiceSlots }
  | { status: 'needs_clarification'; message: string };

export const resolveProductDisambiguation = (
  matches: Array<{ id: string; name: string }>,
): ResolveResult => {
  if (matches.length === 1) {
    return { status: 'ok', slots: { product_name: matches[0].name } };
  }
  return {
    status: 'needs_clarification',
    message: 'Produk mana yang dimaksud?'
  };
};
