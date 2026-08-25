# Modul Suara: `payment_method`

## Gambaran

Modul **payment_method** menangani perintah suara untuk mengonfigurasi detail pembayaran sebelum menyelesaikan transaksi. Ini mencakup pemilihan metode pembayaran, penerapan diskon (persentase atau nominal), pengaturan tanggal transaksi, mengosongkan keranjang, dan mengganti total pembayaran.

**Parser:** `src/utils/parsePaymentMethod.ts`  
**Eksekutor:** `src/utils/voiceDevPaymentExecutor.ts`

---

## Intent yang Dikenali

| Intent | Kata Pemicu | Contoh | Efek |
|--------|---------------|---------|--------|
| `change_payment_method` | `cash`/`tunai`, `qris`/`qr`, `transfer`/`tf` | `"ganti pembayaran ke qris"` | Mengganti metode pembayaran |
| `add_discount` | `diskon`, `potongan` + label atau nominal | `"pakai diskon lebaran"` atau `"diskon 5000"` | Menerapkan diskon % atau diskon nominal |
| `remove_discount` | `hapus diskon` | `"hapus diskon"` | Menghapus diskon saat ini |
| `change_total_payment` | `total jadi`, `total` + jumlah | `"total jadi 50000"` | Mengganti total pembayaran → menerapkan diskon nominal |
| `add_nominal_payment` | `bayar`, `dibayar` + jumlah | `"bayar 100000"` | Mengatur jumlah pembayaran (field bayar) |
| `clear_cart` | `kosongkan keranjang`, `hapus semua` | `"kosongkan keranjang"` | Menghapus semua item dari keranjang ⚠️ perlu konfirmasi |
| `change_tx_date` | `tanggal`, `transaksi` + tanggal | `"tanggal transaksi 15-06-2026"` | Mengatur tanggal transaksi |

---

## Cara Parsing Bekerja

### 1. Deteksi Metode Pembayaran

Metode dideteksi melalui pencocokan alias:

```typescript
const METHOD_ALIASES: Record<PaymentMethodName, string[]> = {
  cash:      ['cash', 'tunai', 'kontan', 'cashless', 'cod'],
  transfer:  ['transfer', 'tf', 'bank transfer', 'wire transfer'],
  qris:      ['qris', 'qyuris', 'qr', 'qr code', 'scan qr', 'scanqris'],
};
```

Parser menormalkan input, menghapus token numerik (untuk menghindari pencocokan jumlah sebagai metode), lalu memeriksa alias metode:

```
"ganti pembayaran ke qris"  → metode: "qris"  → id: 2
"bayar tunai"                → metode: "cash" → id: 1
"transfer aja"               → metode: "transfer" → id: 3
```

### 2. Deteksi Diskon

Diskon dideteksi dalam dua bentuk:

#### a) Diskon Bernama (Persentase)

Parser mencocokkan label diskon dengan array `discountData` (diskon tersedia dari pengaturan):

```typescript
// Mencocokkan label yang diucapkan dengan opsi diskon yang tersimpan
"pakai diskon lebaran"
→ Menemukan diskon dengan label mengandung "lebaran"
→ add_discount(discount_id: "5")
```

Pencocokan menggunakan:
1. **Cocok normalisasi persis** — `"lebaran"` cocok dengan `"Diskon Lebaran - 10%"`
2. **Cocok sebagian/mengandung** — `"lebaran"` terkandung dalam label yang dinormalisasi

#### b) Diskon Nominal

Jika tidak ada diskon bernama yang cocok, parser memeriksa nilai numerik:

```typescript
"diskon 5000"     → add_discount(nominal: 5000)
"potongan 10000"  → add_discount(nominal: 10000)
```

### 3. Penggantian Total Pembayaran

Intent `change_total_payment` memungkinkan penggantian total pembayaran:

```
"total jadi 50000"
→ Ekstrak jumlah: 50000
→ Hitung diskonNominal = totalAmountWithOutTaxDiscount - 50000
→ Terapkan sebagai diskon nominal + reset diskon %
```

### 4. Jumlah Pembayaran (Field Bayar)

Intent `add_nominal_payment` mengatur input "bayar":

```
"bayar 100000"       → setPaymentAmount("100.000")
"dibayar lima puluh" → setPaymentAmount("50.000")
```

Kata angka Indonesia diparsing: `"lima puluh ribu"` → `50000`.

### 5. Parsing Tanggal Transaksi

Tanggal diparsing dari berbagai format:

```typescript
// Tanggal relatif
"hari ini"       → new Date() (hari ini)
"kemarin"        → new Date() - 1 hari
"besok"          → new Date() + 1 hari

// Tanggal numerik (DD-MM atau DD-MM-YYYY)
"15-06"          → 15 Juni (tahun ini)
"15-06-2026"     → 15 Juni 2026
```

### 6. Penghapusan Diskon

Cukup dideteksi dengan kata kunci `"hapus"` + `"diskon"`/`"potongan"`:

```
"hapus diskon"     → remove_discount
"hapus potongan"   → remove_discount
```

---

## Eksekusi Perintah

Perintah yang diparsing diterapkan via `executePaymentVoiceCommands()`:

```typescript
// src/utils/voiceDevPaymentExecutor.ts
export const executePaymentVoiceCommands = (
  commands: ParsedVoiceCommand[],
  handlers: PaymentExecutorHandlers,
) => {
  // Objek handlers berisi:
  //   setSelectedPaymentMethod,  // (id: number) => void
  //   setSelectedDiscount,       // (id: string | undefined) => void
  //   setNominalDiscount,        // (value: number) => void
  //   setTotalInputValue,        // (value: string) => void
  //   setPaymentAmount,          // (value: string) => void
  //   setTransactionDate,        // (date: Date) => void
  //   handleDiscountReset,       // () => void
  //   handleClearCart,           // () => void
  //   formatCurrencyInput,       // (value: string) => string
  //   totalAmountWithOutTaxDiscount,  // number (untuk kalkulasi diskon nominal)
  //   discountData,              // DiscountItem[] (untuk pencocokan label)
};
```

### Detail Eksekusi Intent

#### `change_payment_method`
```
1. Ekstrak metode dari slots atau teks
2. Cari di tabel PAYMENT_METHOD_ID
3. Panggil setSelectedPaymentMethod(methodId)

PAYMENT_METHOD_ID = { cash: 1, qris: 2, transfer: 3 }
```

#### `add_discount` (bernama)
```
1. Coba temukan diskon berdasarkan slot discount_id
2. Jika tidak ditemukan, coba findDiscountIdByLabel(discountData, label)
3. Jika ditemukan: setNominalDiscount(0), setTotalInputValue(''), setSelectedDiscount(id)
```

#### `add_discount` (nominal)
```
1. Jika tidak ada diskon bernama, periksa slot nominal
2. Jika nominal > 0: setSelectedDiscount(undefined), setNominalDiscount(nominal)
```

#### `remove_discount`
```
1. setNominalDiscount(0)
2. setTotalInputValue('')
3. handleDiscountReset()  // hapus diskon persentase yang dipilih
```

#### `change_total_payment`
```
1. Ekstrak jumlah dari slots
2. Hitung diskonNominal = max(0, totalAmountWithOutTaxDiscount - jumlah)
3. setSelectedDiscount(undefined)
4. setNominalDiscount(diskonNominal)
5. setTotalInputValue(formatCurrencyInput(jumlah))
```

#### `add_nominal_payment`
```
1. Ekstrak jumlah dari slots
2. setPaymentAmount(formatCurrencyInput(jumlah))
```

#### `clear_cart`
```
1. handleClearCart()
```

#### `change_tx_date`
```
1. Ekstrak tanggal dari slots
2. parseDateFromSlot(tanggal) → objek Date
3. setTransactionDate(tanggalParsed)
```

---

## Integrasi di TabletOrder

`useEffect` suara di `TabletOrder.tsx` meneruskan semua state setter dan handler ke eksekutor:

```typescript
// src/layouts/TabOrder/TabletOrder.tsx (disederhanakan)
useEffect(() => {
  if (!voiceEnabled) return;
  if (voiceActiveModule !== 'payment_method') return;
  if (voiceCommands.length === 0) return;

  executePaymentVoiceCommands(voiceCommands, {
    setSelectedPaymentMethod,
    setSelectedDiscount: value => setSelectedDiscount(value as any),
    setNominalDiscount,
    setTotalInputValue,
    setPaymentAmount,
    setTransactionDate,
    handleDiscountReset,
    handleClearCart,
    formatCurrencyInput: value => formatCurrencyInput(value, currency),
    totalAmountWithOutTaxDiscount,
    discountData,
  });
}, [
  currency, discountData, handleClearCart, handleDiscountReset,
  totalAmountWithOutTaxDiscount, voiceActiveModule,
  voiceCommands, voiceEnabled, voiceInteractionTick,
]);
```

⚠️ **Penting**: Semua callback di array dependensi (`handleClearCart`, `handleDiscountReset`) harus dibungkus `useCallback` untuk mencegah infinite render loop. Array `voiceCommands` dan `discountData` harus referensi stabil (menggunakan `useMemo`).

---

## Alur Data Lengkap

```mermaid
sequenceDiagram
    participant User
    participant Microphone
    participant useContinuousVoiceMode
    participant useVoiceInteractionDev
    participant runVoiceInteraction
    participant parsePaymentMethod
    participant voiceDevPaymentExecutor
    participant TabletOrderState

    User->>Microphone: "pakai diskon lebaran"
    Microphone->>useContinuousVoiceMode: transkrip + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transkrip, version
    useVoiceInteractionDev->>runVoiceInteraction: input, module="payment_method"
    runVoiceInteraction->>parsePaymentMethod: parsePaymentMethodStream("pakai diskon lebaran", { discountOptions })
    Note over parsePaymentMethod: Cocokkan "lebaran" dengan discountData → temukan discount_id
    parsePaymentMethod-->>runVoiceInteraction: [{ intent: 'add_discount', slots: { discount_id: '5' } }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands, interactionTick }
    useVoiceInteractionDev-->>TabletOrder: voiceCommands, interactionTick
    TabletOrder->>voiceDevPaymentExecutor: executePaymentVoiceCommands(commands, handlers)
    voiceDevPaymentExecutor->>TabletOrderState: setSelectedDiscount('5')
    Note over TabletOrderState: UI diperbarui: label diskon ditampilkan, jumlah dihitung ulang
```

---

## Alur Perhitungan Diskon

Sistem diskon di `TabletOrder` mendukung dua mode yang saling eksklusif:

```
                    ┌──────────────────────┐
                    │   Pengguna ucapkan   │
                    │   diskon             │
                    └──────────┬───────────┘
                               │
                    ┌──────────▼───────────┐
                    │  Apakah diskon       │
                    │  bernama (% diskon)? │
                    └──────────┬───────────┘
                               │
              ┌────────────────┼────────────────┐
              │ YA             │                │ TIDAK
              ▼                │                ▼
    ┌─────────────────┐       │     ┌─────────────────────┐
    │ setSelectedDiscount│      │     │ Apakah ada nominal  │
    │ (discount id)    │       │     │ jumlah?             │
    │ nominalDiscount=0│       │     └──────────┬──────────┘
    │ totalInputValue=''│      │                │
    └─────────────────┘       │     ┌──────────┼──────────┐
                              │     │ YA       │          │ TIDAK
                              │     ▼          │          ▼
                              │ ┌──────────┐   │   ┌──────────┐
                              │ │setNominal│   │   │Tidak ada │
                              │ │Discount  │   │   │aksi      │
                              │ │(jumlah)  │   │   └──────────┘
                              │ └──────────┘   │
                              └────────────────┘
```

Saat diskon persentase dipilih, diskon nominal otomatis dihapus (dan sebaliknya).

---

## Visibilitas Modul

| Layout | Stage | Terlihat |
|--------|-------|---------|
| Mobile | `product_customer` | ❌ |
| Mobile | `payment_method` | ✅ |
| Mobile | `post_payment` | ❌ |
| Tablet | `main` | ✅ |
| Tablet | `post_payment` | ❌ |
