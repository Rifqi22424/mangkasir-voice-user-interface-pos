import { VoiceSlots, VOICE_SYNONYMS } from '../contants/voice';
import { extractIndonesianNumber } from './parseIntent';

const WORD_TO_NUM: Record<string, number> = {
  // basic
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
  // teens (multiword)
  'dua belas': 12,
  'tiga belas': 13,
  'empat belas': 14,
  'lima belas': 15,
  'enam belas': 16,
  'tujuh belas': 17,
  'delapan belas': 18,
  'sembilan belas': 19,
  // dozens / common retail terms
  selusin: 12,
  lusin: 12,
  'satu lusin': 12,
  // tens (multiword)
  'dua puluh': 20,
  'tiga puluh': 30,
  'empat puluh': 40,
  'lima puluh': 50,
  'enam puluh': 60,
  'tujuh puluh': 70,
  'delapan puluh': 80,
  'sembilan puluh': 90,
  // larger
  seratus: 100,
  seribu: 1000,
  // fractions
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const extractNumber = (text: string): number | undefined => {
  const match = text.match(/\d+(?:[.,]\d+)?/);
  if (match) {
    const raw = match[0].replace(',', '.');
    const num = Number(raw);
    return Number.isFinite(num) ? num : undefined;
  }

  // fallback: look for number words (e.g. "empat")
  const lower = text.toLowerCase();
  const keys = Object.keys(WORD_TO_NUM).map(escapeRegExp).join('|');
  const wordRe = new RegExp(`\\b(${keys})\\b`, 'i');
  const m = lower.match(wordRe);
  if (m && m[1]) return WORD_TO_NUM[m[1]];

  return undefined;
};

const extractBarcode = (text: string): string | undefined => {
  const match = text.match(/\b(?:barcode|kode)\s*(\d{6,})\b/);
  if (match?.[1]) return match[1];
  const fallback = text.match(/\b\d{8,}\b/);
  return fallback?.[0];
};

const stripKeywords = (text: string, keywords: string[]): string => {
  let output = text;
  keywords.forEach(keyword => {
    const re = new RegExp(`\\b${keyword}\\b`, 'g');
    output = output.replace(re, ' ');
  });
  return output.replace(/\s+/g, ' ').trim();
};

export const extractSlotsForProduct = (text: string): VoiceSlots => {
  const barcode = extractBarcode(text);

  // use multi-token parser instead of single-token extractNumber
  const qty = extractIndonesianNumber(text);

  const cleaned = stripKeywords(text, [
    'produk',
    'product',
    'barcode',
    'kode',
    'jadi',
    'menjadi',
    ...VOICE_SYNONYMS.add,
    ...VOICE_SYNONYMS.delete,
    ...VOICE_SYNONYMS.change,
    ...VOICE_SYNONYMS.qty,
    ...VOICE_SYNONYMS.price,
  ]);

  // remove numeric tokens and number words from the name
  const numberWordPattern = Object.keys(WORD_TO_NUM).map(escapeRegExp).join('|');
  const name = cleaned
    .replace(/\b\d+(?:[.,]\d+)?\b/g, '')
    .replace(new RegExp(`\\b(${numberWordPattern})\\b`, 'gi'), '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    product_name: name || undefined,
    barcode,
    qty,
  };
};

export const extractPriceSlot = (text: string): number | undefined => {
  return extractNumber(text);
};