// import type { VoiceTestMode } from './voiceInteraction';

// // Keywords that indicate customer selection
// const CUSTOMER_KEYWORDS = [
//   'pelanggan',
//   'nama', 
//   'atas nama',
//   'nama pelanggan',
//   'customer',
//   'client',
//   'member',
//   'tamu',
//   'tab',
//   'cari',
//   'search',
//   'pilih',
//   'select',
//   'buat',
//   'create',
//   'daftar',
// ];

// // Keywords that indicate payment method or payment adjustments
// const PAYMENT_KEYWORDS = [
//   'metode',
//   'cara',
//   'bayar',
//   'pembayaran',
//   'qris',
//   'qyuris',
//   'qr',
//   'transfer',
//   'tf',
//   'tunai',
//   'cash',
//   'diskon',
//   'potongan',
//   'discount',
//   'dibayar',
//   'nominal',
//   'uang pas',
//   'pas',
// ];

// // Keywords that indicate post-payment actions
// const POST_PAYMENT_KEYWORDS = [
//   'cetak',
//   'print',
//   'bagikan',
//   'share',
//   'batal',
//   'cancel',
//   'retur',
//   'refund',
//   'struk',
//   'receipt',
//   'nota',
// ];

// // Keywords that indicate product selection actions
// const PRODUCT_KEYWORDS = [
//   'tambah',
//   'nambah',
//   'add',
//   'masukkan',
//   'tambahin',
//   'hapus',
//   'delete',
//   'buang',
//   'remove',
//   'apus',
//   'ubah',
//   'ganti',
//   'edit',
//   'rubah',
//   'genti',
//   'beli',
//   'membeli',
//   'pesan',
//   'pesen',
//   'order',
//   'kurang',
//   'kurangi',
//   'kurangin',
//   'dikurangin',
//   'dikurangi',
//   'porsi',
//   'biji',
//   'mangkok',
//   'piring',
//   'gelas',
//   'botol',
//   'pcs',
//   'pack',
// ];

// // Clear-cart phrases that should always route to payment_method
// // (must match isClearCart in parsePaymentMethod.ts)
// const CLEAR_CART_PHRASES = [
//   'hapus keranjang',
//   'hapus pesanan',
//   'clear cart',
//   'kosongkan keranjang',
//   'hapus semua',
//   'kosongkan',
// ];

// const isClearCartPhrase = (text: string): boolean => {
//   const pattern = CLEAR_CART_PHRASES
//     .map(phrase => phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
//     .join('|');
//   return new RegExp(`\\b(${pattern})\\b`, 'i').test(text);
// };

// const EXPLICIT_CUES: Record<VoiceTestMode, string[]> = {
//   product_selection: [
//     'mode produk',
//     'pindah ke produk',
//     'ke produk',
//     'mode barang',
//     'pindah ke barang',
//     'ke barang',
//     'produk',
//     'barang',
//   ],
//   customer_selection: [
//     'mode pelanggan',
//     'pindah ke pelanggan',
//     'ke pelanggan',
//     'mode customer',
//     'ke customer',
//     'pelanggan',
//     'nama', 
//     'atas nama',
//     'nama pelanggan',
//     'customer',
//   ],
//   payment_method: [
//     'mode pembayaran',
//     'mode bayar',
//     'pindah ke pembayaran',
//     'pindah ke bayar',
//     'ke pembayaran',
//     'ke bayar',
//     'bayar',
//     'pembayaran',
//   ],
//   post_payment: [
//     'mode post payment',
//     'mode pasca bayar',
//     'mode struk',
//     'pindah ke post payment',
//     'pindah ke pasca bayar',
//     'pindah ke struk',
//     'ke post payment',
//     'ke pasca bayar',
//     'ke struk',
//   ],
// };

// /**
//  * Classifies a normalized segment to one of the 4 VoiceTestModes based on keyword scoring.
//  */
// export const classifySegment = (
//   segment: string,
//   productNames: string[],
// ): VoiceTestMode => {
//   const normalized = segment.toLowerCase().trim();

//   // 1. Check for explicit module cues (highest priority)
//   for (const [module, phrases] of Object.entries(EXPLICIT_CUES) as Array<[VoiceTestMode, string[]]>) {
//     for (const phrase of phrases) {
//       const regex = new RegExp(`\\b${phrase}\\b`, 'i');
//       if (regex.test(normalized)) {
//         return module;
//       }
//     }
//   }

//   // 1.5 Check for clear-cart phrases → payment_method
//   if (isClearCartPhrase(normalized)) {
//     return 'payment_method';
//   }

//   // 2. Score based on keyword matching
//   let customerScore = 0;
//   let paymentScore = 0;
//   let postPaymentScore = 0;
//   let productScore = 0;

//   CUSTOMER_KEYWORDS.forEach(kw => {
//     const regex = new RegExp(`\\b${kw}\\b`, 'i');
//     if (regex.test(normalized)) {
//       customerScore += 2;
//     }
//   });

//   PAYMENT_KEYWORDS.forEach(kw => {
//     const regex = new RegExp(`\\b${kw}\\b`, 'i');
//     if (regex.test(normalized)) {
//       paymentScore += 2;
//     }
//   });

//   POST_PAYMENT_KEYWORDS.forEach(kw => {
//     const regex = new RegExp(`\\b${kw}\\b`, 'i');
//     if (regex.test(normalized)) {
//       postPaymentScore += 2;
//     }
//   });

//   PRODUCT_KEYWORDS.forEach(kw => {
//     const regex = new RegExp(`\\b${kw}\\b`, 'i');
//     if (regex.test(normalized)) {
//       productScore += 1;
//     }
//   });

//   // 3. Score based on product catalog matches (strong signal for product selection)
//   productNames.forEach(name => {
//     const cleanName = name.toLowerCase().trim();
//     if (cleanName) {
//       const regex = new RegExp(`\\b${cleanName}\\b`, 'i');
//       if (regex.test(normalized)) {
//         productScore += 4;
//       }
//     }
//   });

//   const maxScore = Math.max(productScore, customerScore, paymentScore, postPaymentScore);
//   if (maxScore === 0) {
//     return 'product_selection'; // Default fallback
//   }

//   if (maxScore === productScore) return 'product_selection';
//   if (maxScore === customerScore) return 'customer_selection';
//   if (maxScore === paymentScore) return 'payment_method';
//   return 'post_payment';
// };
