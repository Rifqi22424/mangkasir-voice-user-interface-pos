# Sistem Interaksi Suara — Gambaran Teknis

## Arsitektur Secara Singkat

```mermaid
flowchart TD
    subgraph "Antarmuka Pengguna"
        VFO["VoiceFloatingOverlay\n(Tombol + Kartu Status)"]
        MCO["ManualCommandFloatingOverlay\n(Input teks cadangan)"]
    end

    subgraph "Pengenalan Suara"
        UCM["useContinuousVoiceMode\n(Loop selalu mendengarkan)"]
        UVI["useVoiceInput\n(Speech-to-text native)"]
    end

    subgraph "Pipeline Intent"
        UVD["useVoiceInteractionDev\n(Orkestrator)"]
        RVI["runVoiceInteraction()\n(Router + Parser)"]
    end

    subgraph "Parser — Satu per Modul"
        PI["parseIntent.ts\n→ product_selection"]
        PCS["parseCustomerSelection.ts\n→ customer_selection"]
        PPM["parsePaymentMethod.ts\n→ payment_method"]
        PPP["parsePostPayment.ts\n→ post_payment"]
    end

    subgraph "Eksekutor — Menjalankan Perintah"
        VPE["voiceDevProductExecutor.ts\n→ ubah keranjang"]
        VCE["voiceDevCustomerExecutor.ts\n→ ubah pelanggan/tab"]
        VDPE["voiceDevPaymentExecutor.ts\n→ ubah status pembayaran"]
    end

    subgraph "State Aplikasi"
        CART["Redux Cart"]
        TABS["Tab Pelanggan"]
        PAY["State Pembayaran\n(TabletOrder)"]
    end

    VFO --> UCM
    MCO --> UVD
    UCM --> UVI
    UVI --> UVD
    UVD --> RVI
    RVI --> PI
    RVI --> PCS
    RVI --> PPM
    RVI --> PPP
    PI --> VPE --> CART
    PCS --> VCE --> TABS
    PPM --> VDPE --> PAY
    PPP --> VDPE --> PAY
```

---

## 1. Titik Masuk

Sistem suara dapat diaktifkan melalui dua cara:

| Metode | Komponen | Deskripsi |
|--------|-----------|-----------|
| **Suara (mikrofon)** | `VoiceFloatingOverlay` | Mengetuk tombol "Voice" memulai pengenalan suara berkelanjutan. |
| **Manual (teks)** | `ManualCommandFloatingOverlay` | Input teks yang mensimulasikan perintah suara untuk testing/debug. |

Keduanya mengalir ke pipeline yang sama; hanya sumber transkrip yang berbeda.

---

## 2. Lapisan Pengenalan Suara

### `useContinuousVoiceMode` (`src/hooks/useContinuousVoiceMode.ts`)

Hook ini mengelola **loop selalu mendengarkan**:

```
Aktifkan → Mulai listener → Terima transkrip → Naikkan versi → Listener restart otomatis → ...
```

Perilaku kunci:
- Saat diaktifkan, listener speech recognizer native terus di-restart setelah setiap hasil.
- **Debounce 160ms** mencegah restart yang terlalu cepat.
- Setiap ucapan yang dikenali menaikkan `speechVersion`, yang digunakan hook downstream sebagai sinyal perubahan.
- Saat dinonaktifkan, listener dihentikan sepenuhnya dan timer restart dibersihkan.

State yang diekspos:
| State | Tipe | Tujuan |
|-------|------|--------|
| `isEnabled` | `boolean` | Apakah mode suara aktif |
| `isListening` | `boolean` | Apakah mikrofon sedang terbuka |
| `partialText` | `string` | Transkripsi parsial real-time |
| `lastSpeech` | `string` | Transkrip final terakhir |
| `speechVersion` | `number` | Penghitung monotonik, naik per ucapan |
| `lastError` | `string \| null` | Error pengenalan terakhir |

---

## 3. Pipeline Intent

### `useVoiceInteractionDev` (`src/hooks/useVoiceInteractionDev.ts`)

Ini adalah **orkestrator pusat**. Menerima transkrip dari lapisan pengenalan dan merutekannya melalui `runVoiceInteraction()`.

Keputusan desain kunci:
- Menggunakan **ref (`activeModuleRef`)** untuk membaca modul saat ini di dalam `useEffect` tanpa memasukkannya ke dalam array dependensi. Ini memutus dependensi sirkular: efek mengatur modul, tetapi jika modul adalah dependensi, efek akan menyala ulang tanpa henti.
- Pada perubahan stage, memanggil `onStageChangeRef.current(nextStage)`, yang memicu navigasi (mobile) atau render ulang dengan stage target baru (tablet).
- Setiap parse yang berhasil menaikkan `interactionTick`, yang digunakan `useEffect` downstream untuk menghindari pemrosesan perintah yang sama dua kali.

### `runVoiceInteraction()` (`src/utils/voiceInteraction.ts`)

Ini adalah **router fungsi murni** yang memutuskan:
1. Modul mana yang harus menangani input
2. Parser mana yang akan dipanggil
3. Apakah perlu berpindah stage (navigasi layar)

Mendukung dua mode interaksi:

| Mode | Perilaku |
|------|----------|
| **`safety`** (default) | Pengguna harus secara eksplisit beralih modul dengan frasa seperti `"mode pembayaran"`. Dalam satu modul, hanya parser modul itu yang berjalan. |
| **`eager`** | Sistem mencoba semua modul yang terlihat secara berurutan. Jika salah satu menghasilkan perintah, sistem otomatis beralih. Mendukung pemisahan koma/`"lalu"`/`"kemudian"` untuk ucapan multi-intent. |

#### Navigasi Stage

Sistem memiliki dua model navigasi:

**Mobile** (3 stage, berurutan):
```
product_customer → payment_method → post_payment
```

**Tablet** (2 stage, modul berdampingan):
```
main (product_selection + customer_selection + payment_method) ↔ post_payment
```

Transisi stage dipicu oleh frasa pemicu pendek (pencocokan ketat):
- `"selesai"`, `"bayar"`, `"checkout"`, `"lanjut bayar"` → maju
- `"kembali"`, `"balik"` → mundur

#### Perpindahan Modul

Pengguna dapat mengganti parser aktif dengan frasa seperti:
- `"mode produk"` / `"ke produk"` → `product_selection`
- `"mode pelanggan"` / `"ke pelanggan"` → `customer_selection`
- `"mode pembayaran"` / `"mode bayar"` → `payment_method`
- `"mode struk"` / `"mode post payment"` → `post_payment`

---

## 4. Normalisasi Teks

### `normalizeVoiceText()` (`src/utils/normalizeVoiceText.ts`)

Semua input suara melewati fungsi ini sebelum parsing:

```typescript
input.toLowerCase()
  .replace(/[^a-z0-9\s]/g, ' ')  // hapus tanda baca
  .replace(/\s+/g, ' ')           // gabungkan spasi
  .trim();
```

Ini memastikan pencocokan yang konsisten terlepas dari huruf besar/kecil, tanda baca, atau spasi ekstra.

---

## 5. Format Perintah yang Diparsing

Semua parser menghasilkan `ParsedVoiceCommand[]`:

```typescript
type ParsedVoiceCommand = {
  intent: VoiceIntent;       // misal: 'add_product', 'change_payment_method'
  slots: VoiceSlots;         // misal: { product_name: 'Teh Botol', qty: 2 }
  confidence: number;        // kepercayaan 0–1
  raw: string;               // input asli
  normalized: string;        // input yang dinormalisasi
  suggestions?: string[];    // saran fallback jika intent 'unknown'
};
```

---

## 6. Katalog Intent

Sistem mengenali **22 intent** di 4 modul:

| Modul | Intent |
|--------|---------|
| `product_selection` | `add_product`, `edit_quantity`, `change_price`, `delete_product` |
| `customer_selection` | `create_customer`, `add_walkin`, `search_customer`, `upgrade_walkin`, `edit_customer`, `delete_tab` |
| `payment_method` | `change_payment_method`, `add_discount`, `remove_discount`, `change_total_payment`, `add_nominal_payment`, `clear_cart`, `change_tx_date` |
| `post_payment` | `print_receipt`, `share_receipt`, `cancel_transaction`, `finish`, `add_nominal_payment` |

---

## 7. Alur Eksekusi Perintah (per platform)

### Mobile

```
Input Suara → runVoiceInteraction()
  → Jika perubahan stage: navigasi ke layar berikutnya (OrderDetail)
  → Jika perubahan modul: ganti parser
  → Jika ada perintah: eksekusi langsung via fungsi executor
```

Di mobile, perintah `product_selection` dan `payment_method` ditangani di **layar induk** (`TabOrder`), sementara perintah `post_payment` ditangani di **layar detail** (`OrderDetail`). Saat pengguna mengatakan `"selesai"` atau `"bayar"` di stage `product_customer`, aplikasi menavigasi ke `OrderDetail` dengan membawa state suara saat ini.

### Tablet

```
Input Suara → runVoiceInteraction()
  → Jika perubahan stage: set prop voiceStageTarget di TabletOrder
  → Jika perubahan modul: ganti parser
  → Jika ada perintah: eksekusi langsung via fungsi executor
```

Di tablet, semua modul hidup berdampingan di layar yang sama. Prop `voiceStageTarget` diteruskan ke `TabletOrder` untuk menunjukkan bagian layar mana yang ditargetkan suara.

---

## 8. Alur Dependensi (Mencegah Infinite Loop)

Sistem suara menggunakan beberapa pola untuk menghindari error `Maximum update depth exceeded`:

| Pola | Tempat | Alasan |
|-------|--------|--------|
| `useRef` untuk modul saat ini | `useVoiceInteractionDev` | Memutus dep sirkular: efek baca modul → set modul → efek menyala ulang |
| `interactionTick` sebagai penjaga | `TabOrder.tsx` | Hanya proses perintah saat tick naik, bukan setiap render ulang |
| `useCallback` untuk callback | `TabOrder.tsx` | Referensi fungsi stabil di array dependensi `useEffect` |
| `useMemo` untuk data turunan | `TabOrder.tsx` | Referensi array/objek stabil |
| `processedTickRef` | `TabOrder.tsx` | Melacak tick mana yang sudah diproses untuk mencegah eksekusi ganda |

**Aturan kritis**: Setiap fungsi yang diteruskan ke array dependensi `useEffect` suara HARUS dibungkus `useCallback`, dan setiap objek/array HARUS dibungkus `useMemo`.

---

## 9. Alur Konfirmasi

Intent tertentu memerlukan konfirmasi sebelum eksekusi (didefinisikan di `CONFIRMATION_REQUIRED`):

- `delete_product`
- `cancel_transaction`
- `change_price`
- `clear_cart`

UI konfirmasi ditangani oleh lapisan komponen (tidak ditampilkan dalam pipeline di atas).

---

## 10. Dukungan Bahasa Indonesia

Sistem dibangun untuk input suara **Bahasa Indonesia**:

| Fitur | File | Deskripsi |
|---------|------|-------------|
| Parsing angka kata | `parseIntent.ts` | `"dua puluh satu"` → `21`, `"seribu lima ratus"` → `1500` |
| Singkatan ritel | `parseIntent.ts` | `"dua dua"` → `22` (umum di pasar Indonesia) |
| Sinonim | `voice.ts` | `"tambah"`/`"nambah"`/`"add"` semua dipetakan ke intent `add` |
| Frasa khusus | `parseIntent.ts` | `"selusin"` → `12` |
| Alias bulan | `parsePaymentMethod.ts` | `"jan"`/`"januari"` → Januari, dll. |

---

## 11. Indeks File Kunci

| File | Peran |
|------|------|
| `src/components/VoiceFloatingOverlay.tsx` | UI tombol suara mengambang + kartu status |
| `src/components/ManualCommandFloatingOverlay.tsx` | Input perintah berbasis teks (testing) |
| `src/hooks/useContinuousVoiceMode.ts` | Loop pengenalan suara selalu mendengarkan |
| `src/hooks/useVoiceInput.ts` | Binding speech-to-text native |
| `src/hooks/useVoiceInteractionDev.ts` | Hook orkestrator pusat |
| `src/utils/voiceInteraction.ts` | Router `runVoiceInteraction()` |
| `src/utils/parseIntent.ts` | Parser intent produk + parser angka Indonesia |
| `src/utils/parseCustomerSelection.ts` | Parser intent pelanggan |
| `src/utils/parsePaymentMethod.ts` | Parser intent metode pembayaran + diskon |
| `src/utils/parsePostPayment.ts` | Parser intent pasca pembayaran |
| `src/utils/voiceDevProductExecutor.ts` | Menerapkan perintah produk ke keranjang |
| `src/utils/voiceDevCustomerExecutor.ts` | Menerapkan perintah pelanggan ke tab |
| `src/utils/voiceDevPaymentExecutor.ts` | Menerapkan perintah pembayaran ke state TabletOrder |
| `src/utils/normalizeVoiceText.ts` | Normalisasi teks |
| `src/utils/extractSlots.ts` | Ekstraksi slot dari bahasa alami |
| `src/contants/voice.ts` | Skema intent, sinonim, konstanta |
| `src/contants/voiceState.ts` | Enum langkah state suara |
| `src/layouts/TabOrder/TabOrder.tsx` | Layar pesanan utama (menghubungkan suara ke UI) |
| `src/layouts/TabOrder/TabletOrder.tsx` | Panel pembayaran tablet (menerima perintah suara) |
