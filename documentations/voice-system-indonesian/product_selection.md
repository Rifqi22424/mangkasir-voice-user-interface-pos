# Modul Suara: `product_selection`

## Gambaran

Modul **product_selection** menangani perintah suara terkait pengelolaan produk di keranjang belanja. Ini adalah modul awal default saat mode suara diaktifkan.

**Parser:** `src/utils/parseIntent.ts`  
**Eksekutor:** `src/utils/voiceDevProductExecutor.ts`

---

## Intent yang Dikenali

| Intent | Kata Pemicu | Contoh | Efek |
|--------|---------------|---------|--------|
| `add_product` | `tambah`, `nambah`, `add`, `masukkan`, `tambahin` | `"tambah teh botol 2"` | Menambahkan produk ke keranjang (atau menambah jumlah) |
| `edit_quantity` | `ubah`, `ganti`, `edit`, `rubah`, `genti` + kata jumlah | `"ubah jumlah teh botol jadi 3"` | Mengubah jumlah produk di keranjang |
| `change_price` | `ubah`/`ganti` + `harga`/`price` | `"ganti harga teh botol 5000"` | Mengubah harga produk ⚠️ perlu konfirmasi |
| `delete_product` | `hapus`, `delete`, `buang`, `remove`, `apus` | `"hapus produk teh botol"` | Menghapus produk dari keranjang ⚠️ perlu konfirmasi |

---

## Cara Parsing Bekerja

### 1. Normalisasi Teks

Semua input melewati `normalizeVoiceText()`:
```
"Tambah Teh Botol 2!!" → "tambah teh botol 2"
```

### 2. Deteksi Intent

Parser memeriksa **kata kunci aksi** (sinonim) dalam teks yang dinormalisasi:

```typescript
// Didefinisikan di src/contants/voice.ts
VOICE_SYNONYMS = {
  add:    ['tambah', 'nambah', 'add', 'masukkan', 'tambahin'],
  delete: ['hapus', 'delete', 'buang', 'remove', 'apus'],
  change: ['ubah', 'ganti', 'edit', 'rubah', 'genti'],
  qty:    ['jumlah', 'qty', 'banyak', 'pcs', 'x', 'kali', 'kuantitas'],
  price:  ['harga', 'price'],
}
```

### 3. Pencocokan Nama Produk

Sistem membangun daftar kandidat dari semua produk yang tersedia, menormalkan namanya, lalu mencocokkan dengan input suara menggunakan:

1. **Cocok persis** — nama yang dinormalisasi identik
2. **Cocok sebagian** — salah satu nama mengandung yang lain
3. **Jarak Levenshtein** — pencocokan fuzzy dengan toleransi 25%

```typescript
// Contoh: mencocokkan "teh botol" dengan produk
// Persis:   "teh botol" === "teh botol" ✓
// Sebagian: "teh botol" mengandung "teh" ✓
// Fuzzy:    "teh btol" (typo) → jarak 1, threshold ≈ 2 → ✓
```

### 4. Parsing Jumlah (Quantity)

Jumlah diparsing dari **kata angka Indonesia DAN digit**:

| Input | Hasil Parse |
|-------|-----------|
| `"2"` | `2` |
| `"dua"` | `2` |
| `"dua puluh satu"` | `21` |
| `"dua dua"` (singkatan ritel) | `22` |
| `"selusin"` | `12` |
| `"seratus"` | `100` |

Jika tidak ada jumlah terdeteksi, default ke `1`.

### 5. Pemisahan Multi-Intent

Dalam **mode eager**, parser dapat menangani ucapan gabungan:

```
"tambah nasi goreng 2 lalu tambah es teh 1"
→ [add_product(nasi goreng, qty=2), add_product(es teh, qty=1)]
```

Pemisahan dilakukan pada delimiter: `,`, `.`, `lalu`, `kemudian`, `terus`, `setelah itu`, `dan`.

### 6. Mode Qty-First (Jumlah di Depan)

Parser juga menangani ucapan gaya Indonesia "jumlah di depan":

```
"dua nasi goreng"  → add_product(nasi goreng, qty=2)  // qty-first
"nasi goreng dua"  → add_product(nasi goreng, qty=2)  // qty-after
```

---

## Eksekusi Perintah

Perintah yang diparsing diterapkan ke keranjang Redux melalui `applyProductVoiceCommands()`:

```typescript
// src/utils/voiceDevProductExecutor.ts
export const applyProductVoiceCommands = ({
  prevCart,   // state keranjang saat ini
  commands,   // perintah suara yang diparsing
  products,   // daftar produk tersedia
  tabId,      // ID tab saat ini
}): CartItem[] => {
  // Untuk setiap perintah:
  //   1. Cari produk berdasarkan nama yang diucapkan
  //   2. Cari indeksnya di keranjang (berdasarkan guid atau id)
  //   3. Terapkan: tambah jumlah, atur jumlah, atau hapus
  // Mengembalikan: array keranjang baru (immutable)
};
```

### Logika add_product

```
Jika produk sudah ada di keranjang:
  keranjang[index].quantity += qty
Jika belum:
  keranjang.push({ item: product, quantity: qty, tabId })
```

### Logika edit_quantity

```
Jika produk ada di keranjang DAN qtyBaru > 0:
  keranjang[index].quantity = qtyBaru
Jika produk ada di keranjang DAN qtyBaru <= 0:
  hapus dari keranjang
```

### Logika delete_product

```
Jika produk ada di keranjang:
  hapus dari keranjang
```

---

## Integrasi di TabOrder

```typescript
// src/layouts/TabOrder/TabOrder.tsx (disederhanakan)
useEffect(() => {
  if (!isVoiceModeEnabled && !isManualModeEnabled) return;
  if (activeVoiceModule !== 'product_selection') return;
  if (voiceCommands.length === 0) return;
  if (!products || products.length === 0) return;
  if (interactionTick <= productProcessedTickRef.current) return;
  
  productProcessedTickRef.current = interactionTick;
  
  setCart(prevCart => {
    return applyProductVoiceCommands({
      prevCart,
      commands: voiceCommands,
      products,
      tabId,
    });
  });
}, [interactionTick]); // Hanya jalan ulang pada interactionTick baru
```

Mekanisme keamanan kunci:
- **Penjaga `interactionTick`**: Hanya memproses saat ada interaksi baru.
- **`productProcessedTickRef`**: Mencegah pemrosesan ganda jika efek render ulang.
- **Penjaga kosong**: Kembali awal jika tidak ada produk, tidak ada perintah, atau modul salah.

---

## Skema Intent

```typescript
// Dari src/contants/voice.ts
{ intent: 'add_product',    required: ['product_name'], optional: ['barcode', 'qty'] }
{ intent: 'edit_quantity',  required: ['product_name'], optional: ['barcode', 'qty'] }
{ intent: 'change_price',   required: ['product_name', 'price'], optional: ['barcode'], confirmationRequired: true }
{ intent: 'delete_product', required: ['product_name'], optional: ['barcode'], confirmationRequired: true }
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
    participant parseIntent
    participant voiceDevProductExecutor
    participant ReduxCart

    User->>Microphone: "tambah nasi goreng 2"
    Microphone->>useContinuousVoiceMode: transkrip + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transkrip, version
    useVoiceInteractionDev->>runVoiceInteraction: input="tambah nasi goreng 2", module="product_selection"
    runVoiceInteraction->>parseIntent: parseIntentStream("tambah nasi goreng 2", productNames)
    parseIntent-->>runVoiceInteraction: [{ intent: 'add_product', slots: { product_name: 'Nasi Goreng', qty: 2 } }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands: [...], interactionTick: N+1 }
    useVoiceInteractionDev-->>TabOrder: voiceCommands, interactionTick
    TabOrder->>voiceDevProductExecutor: applyProductVoiceCommands(prevCart, commands, products, tabId)
    voiceDevProductExecutor->>ReduxCart: setCart([...keranjang diperbarui])
```

---

## Penanganan Fallback & Unknown

Saat tidak ada intent terdeteksi atau kepercayaan di bawah threshold (`0.65`), sistem mengembalikan:

```typescript
{
  intent: 'unknown',
  slots: {},
  confidence: 0,
  suggestions: [
    'Coba: tambah produk Teh Botol 2',
    'Coba: ubah jumlah Teh Botol jadi 3',
    'Coba: ganti harga Teh Botol 5000',
    'Coba: hapus produk Teh Botol',
  ]
}
```

Saran ini ditampilkan di overlay mengambang untuk memandu pengguna.
