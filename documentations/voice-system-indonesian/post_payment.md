# Modul Suara: `post_payment`

## Gambaran

Modul **post_payment** menangani perintah suara untuk aksi yang terjadi setelah transaksi selesai — mencetak struk, membagikan via WhatsApp, membatalkan transaksi, dan menyelesaikan alur. Di layout mobile, ini adalah stage terakhir; di layout tablet, ini adalah panel detail sisi kanan.

**Parser:** `src/utils/parsePostPayment.ts`  
**Eksekutor:** (perintah ditangani inline di komponen layar, atau via `voiceDevPaymentExecutor.ts` untuk `add_nominal_payment`)

---

## Intent yang Dikenali

| Intent | Kata Pemicu | Contoh | Efek |
|--------|---------------|---------|--------|
| `print_receipt` | `cetak`, `print`, `struk` | `"cetak struk"` | Mencetak struk transaksi |
| `share_receipt` | `kirim`, `share`, `wa`, `whatsapp`, `bagikan` | `"kirim struk ke wa"` | Membagikan struk via WhatsApp/share sheet |
| `cancel_transaction` | `batal`, `batalkan`, `cancel`, `retur`, `refund` | `"batal transaksi karena salah pesan"` | Membatalkan transaksi saat ini ⚠️ perlu konfirmasi |
| `finish` | `selesai`, `finish`, `done`, `ok` | `"selesai"` | Menyelesaikan alur dan kembali ke layar utama |
| `add_nominal_payment` | `bayar`, `dibayar` + jumlah | `"bayar 100000"` | Mengatur jumlah pembayaran (sama seperti di payment_method) |

---

## Cara Parsing Bekerja

### 1. Deteksi Intent berdasarkan Kelompok Kata Kunci

Parser memeriksa input yang dinormalisasi terhadap kelompok kata kunci dalam urutan prioritas:

```typescript
// Prioritas: Batal > Bagikan > Cetak > Selesai

const CANCEL_KEYWORDS = ['batal', 'batalkan', 'batalin', 'cancel', 'urungkan', 'retur', 'refund'];
const SHARE_KEYWORDS  = ['kirim', 'share', 'wa', 'whatsapp', 'bagikan'];
const PRINT_KEYWORDS  = ['cetak', 'print', 'struk', 'receipt'];
const FINISH_KEYWORDS = ['selesai', 'finish', 'done', 'ok'];
```

Parser menggunakan **pencocokan berbasis prioritas**: `cancel` diperiksa pertama, lalu `share`, lalu `print`, lalu `finish`. Hanya kecocokan pertama yang dikembalikan.

```
"kirim struk"   → share_receipt (bukan print_receipt, karena share diperiksa lebih dulu)
"cetak struk"   → print_receipt
"batal"         → cancel_transaction
"selesai"       → finish
```

### 2. Ekstraksi Alasan Pembatalan

Saat membatalkan, parser mengekstrak alasan opsional:

```typescript
const REASON_MARKERS = ['karena', 'karna', 'alasan', 'alasannya', 'sebab', 'disebabkan'];

// "batal transaksi karena salah pesan"
// → cancel_transaction, alasan: "salah pesan"

// "batal transaksi"
// → cancel_transaction, tanpa alasan
```

Parser:
1. Menemukan indeks kata penanda alasan
2. Mengambil semua token setelah penanda tersebut sebagai alasan
3. Menghapus kata kunci batal dan kata kunci transaksi dari teks yang tersisa

### 3. Ekstraksi Jumlah (untuk share_receipt)

Jika jumlah numerik terdeteksi bersama kata kunci share, jumlah tersebut dimasukkan ke slots:

```
"kirim struk 50000 ke wa"  → share_receipt(amount: 50000)
"share receipt"             → share_receipt (tanpa jumlah)
```

Jumlah diekstrak menggunakan `extractIndonesianNumber()` dari `parseIntent.ts`, yang menangani digit dan kata angka Indonesia.

### 4. Deteksi Jumlah Pembayaran

Intent `add_nominal_payment` menggunakan kata kunci konteks jumlah:

```typescript
const AMOUNT_CONTEXT = ['nominal', 'bayar', 'dibayar', 'total', 'jumlah'];
```

Jika parser mendeteksi konteks jumlah + angka, mengembalikan `add_nominal_payment`:

```
"bayar 100000"     → add_nominal_payment(amount: 100000)
"nominal 50000"    → add_nominal_payment(amount: 50000)
```

---

## Eksekusi Perintah

Berbeda dengan modul lain, perintah post_payment sering ditangani **inline di komponen layar** daripada melalui eksekutor khusus. Ini karena aksi pasca pembayaran sangat terkait dengan UI (mencetak, membagikan, navigasi).

### Alur Eksekusi (per intent)

#### `finish`
```
1. Navigasi kembali ke layar utama (atau tutup modal invoice)
2. Reset semua state transaksi
3. Di mobile: pop navigation stack
4. Di tablet: tutup modal DetailInvoiceTablet
```

#### `cancel_transaction`
```
1. Tampilkan dialog konfirmasi (wajib)
2. Jika dikonfirmasi:
   a. Panggil API pembatalan transaksi
   b. Reset keranjang dan state pembayaran
   c. Navigasi kembali ke layar utama
3. Jika alasan disediakan, sertakan dalam panggilan API pembatalan
```

#### `print_receipt`
```
1. Generate konten struk/invoice
2. Panggil API cetak platform
3. Tampilkan feedback sukses/error
```

#### `share_receipt`
```
1. Generate konten struk/invoice
2. Jika jumlah ditentukan, sertakan dalam pesan share
3. Buka native share sheet (WhatsApp, dll.)
4. Menggunakan utilitas handleShare()
```

#### `add_nominal_payment`
```
Dirutekan ke executePaymentVoiceCommands() — handler yang sama dengan modul payment_method
```

---

## Output Perintah yang Diparsing (`parsePostPaymentStream`)

Parser mengembalikan array perintah (memperluas `parsePostPayment` untuk mode stream):

```typescript
export const parsePostPaymentStream = (rawText: string): ParsedVoiceCommand[] => {
  // Saat ini mengembalikan perintah tunggal karena intent post_payment
  // biasanya adalah aksi tunggal
  const command = parsePostPayment(rawText);
  return [command];
};
```

Contoh output:
```typescript
// "cetak struk"
[{ intent: 'print_receipt', slots: {}, confidence: 0.9 }]

// "batal karena double order"
[{ intent: 'cancel_transaction', slots: { reason: 'double order' }, confidence: 0.9 }]

// "kirim wa"
[{ intent: 'share_receipt', slots: {}, confidence: 0.9 }]

// "selesai"
[{ intent: 'finish', slots: {}, confidence: 0.85 }]
```

---

## Alur Data Lengkap

```mermaid
sequenceDiagram
    participant User
    participant Microphone
    participant useContinuousVoiceMode
    participant useVoiceInteractionDev
    participant runVoiceInteraction
    participant parsePostPayment
    participant ScreenComponent

    User->>Microphone: "cetak struk"
    Microphone->>useContinuousVoiceMode: transkrip + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transkrip, version
    useVoiceInteractionDev->>runVoiceInteraction: input, module="post_payment"
    runVoiceInteraction->>parsePostPayment: parsePostPaymentStream("cetak struk")
    parsePostPayment-->>runVoiceInteraction: [{ intent: 'print_receipt', slots: {} }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands, interactionTick }
    useVoiceInteractionDev-->>ScreenComponent: voiceCommands, interactionTick
    Note over ScreenComponent: Layar menangani intent print_receipt langsung
    ScreenComponent->>ScreenComponent: Generate invoice → panggil API cetak
```

---

## Perilaku Mobile vs Tablet

### Mobile

Modul post_payment adalah **stage terakhir** dalam alur mobile:

```
product_customer → payment_method → post_payment
```

Setelah `finish`, pengguna dinavigasi kembali ke layar pesanan utama. Mode suara mungkin tetap aktif atau dinonaktifkan tergantung konfigurasi.

### Tablet

Di tablet, modul post_payment sesuai dengan **tampilan detail invoice** (`DetailInvoiceTablet`). Ditampilkan sebagai modal/panel samping. Navigasi stage berpindah antara `main` dan `post_payment`:

```
main (produk + pelanggan + pembayaran) ↔ post_payment (aksi struk)
```

Perintah suara untuk `finish` mengembalikan pengguna ke tampilan `main`, sementara aksi cetak/bagikan dijalankan tanpa meninggalkan tampilan saat ini.

---

## Keamanan: Konfirmasi Pembatalan

Intent `cancel_transaction` memiliki `confirmationRequired: true` di skema intent. Ini berarti:

1. Sistem suara mengenali intent tetapi TIDAK otomatis mengeksekusi
2. Prompt konfirmasi ditampilkan kepada pengguna
3. Pengguna harus secara eksplisit mengonfirmasi (via suara atau ketukan) untuk melanjutkan
4. Jika ditolak, pembatalan dibatalkan

Ini mencegah pembatalan transaksi yang tidak disengaja dari input suara yang salah dengar.

---

## Visibilitas Modul

| Layout | Stage | Terlihat |
|--------|-------|---------|
| Mobile | `product_customer` | ❌ |
| Mobile | `payment_method` | ❌ |
| Mobile | `post_payment` | ✅ |
| Tablet | `main` | ❌ |
| Tablet | `post_payment` | ✅ |

---

## Konfigurasi Intent

```typescript
// Dari src/contants/voice.ts
{ intent: 'cancel_transaction', required: [], confirmationRequired: true }
{ intent: 'finish',            required: [] }
// (print_receipt dan share_receipt didefinisikan saat runtime, bukan di skema statis)
```
