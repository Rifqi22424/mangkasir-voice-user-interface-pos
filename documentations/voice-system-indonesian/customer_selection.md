# Modul Suara: `customer_selection`

## Gambaran

Modul **customer_selection** menangani perintah suara untuk mengelola tab pelanggan — membuat pelanggan, mencari yang sudah ada, mengedit nama, menambahkan tamu walk-in, dan menghapus tab.

**Parser:** `src/utils/parseCustomerSelection.ts`  
**Eksekutor:** `src/utils/voiceDevCustomerExecutor.ts`

---

## Intent yang Dikenali

| Intent | Kata Pemicu | Contoh | Efek |
|--------|---------------|---------|--------|
| `search_customer` | `cari`, `pilih`, `search`, `select` + nama pelanggan | `"cari pelanggan budi"` | Memilih tab pelanggan yang ada atau mengimpor dari semua pelanggan |
| `add_walkin` | `tambah tamu`, `walkin`, `tamu cepat` | `"tambah tamu"` | Membuat tab tamu (walk-in) baru |
| `create_customer` | `buat pelanggan`, `tambah pelanggan baru` + nama/nomor | `"buat pelanggan budi 081234"` | Membuat pelanggan baru dengan nama, nomor telepon, dan alamat opsional |
| `edit_customer` | `ubah pelanggan`, `ganti nama` | `"ubah pelanggan budi jadi andi"` | Mengganti nama tab pelanggan |
| `upgrade_walkin` | `upgrade tamu`, `jadikan pelanggan` | `"upgrade tamu jadi budi"` | Mengubah tab tamu menjadi pelanggan bernama |
| `delete_tab` | `hapus tab`, `tutup transaksi` + nama tab | `"hapus tab budi"` | Menghapus tab pelanggan |

---

## Cara Parsing Bekerja

### 1. Normalisasi Teks & Tokenisasi

Input dinormalisasi dan dipecah menjadi token. **Stopwords** (kata pengisi umum seperti `"yang"`, `"namanya"`, `"baru"`, `"tab"`) difilter keluar:

```typescript
const STOPWORDS = new Set([
  'pelanggan', 'customer', 'client', 'member',
  'baru', 'new', 'buat', 'create', 'daftar',
  'tambah', 'cari', 'search', 'pilih', 'select',
  'yang', 'namanya', 'nama', 'tab',
  'tamu', 'walkin', 'walk', 'in', 'cepat',
  'alamat', 'jadi', 'menjadi', 'ubah', 'ganti', 'edit', 'upgrade',
]);
```

### 2. Deteksi Intent

Parser memeriksa **kata kunci batas intent** di level token:

```typescript
// Batas intent dideteksi via VOICE_SYNONYMS + kata kunci spesifik modul
const isCustomerBoundaryToken = (token: string) =>
  hasAnyKeyword(token, [
    ...VOICE_SYNONYMS.add,     // 'tambah', 'nambah', ...
    ...VOICE_SYNONYMS.delete,  // 'hapus', 'delete', ...
    ...VOICE_SYNONYMS.change,  // 'ubah', 'ganti', ...
    'cari', 'search', 'pilih', 'select',
    'buat', 'create', 'baru', 'new',
    'hapus', 'edit',
  ]);
```

### 3. Ekstraksi Nama

Nama pelanggan diekstraksi dengan:
1. Memisahkan token pada kata kunci batas intent
2. Menghapus stopwords dari token yang tersisa
3. Menggunakan token yang tersisa sebagai kandidat nama

```
"cari pelanggan budi santoso"
→ Pisah di "cari" (batas intent)
→ Hapus stopwords: "pelanggan"
→ Nama: "budi santoso"
```

### 4. Ekstraksi Nomor Telepon

Nomor telepon dideteksi melalui:

```typescript
const PHONE_MARKERS = new Set(['nomor', 'no', 'hp', 'telepon', 'telp', 'wa']);

// Pola: <penanda_telp> <nomor>
// "buat pelanggan budi no 08123456789"
// → telepon: "08123456789"
```

Parser mencari token yang cocok dengan `PHONE_MARKERS` dan mengekstrak token numerik berikutnya sebagai nomor telepon.

### 5. Ekstraksi Alamat

Alamat dideteksi melalui penanda `"alamat"`:

```
"buat pelanggan budi alamat jalan merdeka 12"
→ alamat: "jalan merdeka 12"
```

### 6. Deteksi Walk-In

Permintaan walk-in dideteksi melalui kata kunci: `"tamu"`, `"walkin"`, `"walk in"`, `"cepat"`, `"guest"`.

```
"tambah tamu"      → add_walkin
"tamu cepat"        → add_walkin
"walkin"            → add_walkin
```

### 7. Deteksi Upgrade

Permintaan upgrade menggabungkan kata kunci walk-in dengan `"jadi"`/`"menjadi"`:

```
"upgrade tamu jadi budi"        → upgrade_walkin (nama: "budi")
"jadikan pelanggan budi"        → upgrade_walkin (nama: "budi")
```

---

## Eksekusi Perintah

Perintah yang diparsing diterapkan via `executeCustomerVoiceCommands()`:

```typescript
// src/utils/voiceDevCustomerExecutor.ts
export const executeCustomerVoiceCommands = (
  commands: ParsedVoiceCommand[],
  handlers: CustomerExecutorHandlers,
) => {
  // Objek handlers berisi:
  //   tabs, allCustomers, selectedCustomer,
  //   handleSelectCustomer, handleEditName, removeTab,
  //   addWalkIn, openAddCustomer, showAllCustomer,
  //   addCustomerDirectly, addCustomerFromExisting,
  //   setTabName, setTabPhone, setTabAddress,
  //   onCustomerNotFound
};
```

### Pencocokan Pelanggan (findTabByName)

Sistem mencocokkan nama yang diucapkan ke tab yang ada menggunakan:

1. **Cocok normalisasi persis** — `"budi"` === `"budi"`
2. **Cocok sebagian/mengandung** — `"budi"` terkandung dalam `"budi santoso"` atau sebaliknya
3. Fallback mencari di `allCustomers` (database pelanggan lengkap)

### Detail Eksekusi Intent

#### `search_customer`
```
1. Ekstrak nama dari slots
2. Coba temukan di tab saat ini (findTabByName)
3. Jika ditemukan → handleSelectCustomer(tab)
4. Jika tidak → cari di allCustomers
   - Ditemukan → addCustomerFromExisting(customer)
   - Tidak ditemukan → onCustomerNotFound(name)
```

#### `add_walkin`
```
Cukup panggil handlers.addWalkIn()
```

#### `create_customer`
```
Jika nama disediakan:
  1. setTabName(name)
  2. setTabPhone(phone) jika telepon ada
  3. setTabAddress(address) jika alamat ada
  4. addCustomerDirectly(name, phone, address)
Jika tidak ada nama:
  1. openAddCustomer() — buka modal tambah pelanggan
```

#### `edit_customer` / `upgrade_walkin`
```
1. Ekstrak "nama saat ini" dan "nama baru" dari slots
2. Tangani penggantian nama/upgrade via handler yang sesuai
```

#### `delete_tab`
```
1. Cari tab berdasarkan nama
2. Jika ditemukan → removeTab(tab.id)
```

---

## Integrasi di TabOrder

```typescript
// src/layouts/TabOrder/TabOrder.tsx (disederhanakan)
useEffect(() => {
  if (!isVoiceModeEnabled && !isManualModeEnabled) return;
  if (activeVoiceModule !== 'customer_selection') return;
  if (voiceCommands.length === 0) return;
  if (interactionTick <= customerProcessedTickRef.current) return;
  
  customerProcessedTickRef.current = interactionTick;

  executeCustomerVoiceCommands(voiceCommands, {
    tabs: customerTabs,
    allCustomers,
    selectedCustomer,
    handleSelectCustomer,
    handleEditName,
    removeTab,
    addWalkIn,
    openAddCustomer: setModalAddCustomer,
    showAllCustomer: handleShowAllCustomer,
    addCustomerDirectly,
    addCustomerFromExisting,
    setTabName,
    setTabPhone,
    setTabAddress,
    onCustomerNotFound: (name: string) => {
      ToastAndroid.show(`Pelanggan tidak ditemukan: ${name}`, ToastAndroid.SHORT);
    },
  });
}, [interactionTick]);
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
    participant parseCustomerSelection
    participant voiceDevCustomerExecutor
    participant TabState

    User->>Microphone: "cari pelanggan budi"
    Microphone->>useContinuousVoiceMode: transkrip + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transkrip, version
    useVoiceInteractionDev->>runVoiceInteraction: input, module="customer_selection"
    runVoiceInteraction->>parseCustomerSelection: parseCustomerSelectionStream("cari pelanggan budi")
    parseCustomerSelection-->>runVoiceInteraction: [{ intent: 'search_customer', slots: { name: 'budi' } }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands: [...], interactionTick: N+1 }
    useVoiceInteractionDev-->>TabOrder: voiceCommands, interactionTick
    TabOrder->>voiceDevCustomerExecutor: executeCustomerVoiceCommands(commands, handlers)
    voiceDevCustomerExecutor->>TabState: findTabByName → handleSelectCustomer(budi)
```

---

## Penanganan Error

| Skenario | Perilaku |
|----------|----------|
| Pelanggan tidak ditemukan | Menampilkan toast: `"Pelanggan tidak ditemukan: {nama}"` |
| Intent tidak dikenali | Mengembalikan intent `unknown` tanpa aksi |
| Tidak ada nama di create_customer | Membuka modal Tambah Pelanggan untuk input manual |
| Hapus tab yang tidak ada | Tidak ada aksi (tab tidak ditemukan → no-op) |

---

## Visibilitas Modul

Modul ini terlihat di stage berikut:

| Layout | Stage | Terlihat |
|--------|-------|---------|
| Mobile | `product_customer` | ✅ |
| Mobile | `payment_method` | ❌ |
| Mobile | `post_payment` | ❌ |
| Tablet | `main` | ✅ |
| Tablet | `post_payment` | ❌ |
