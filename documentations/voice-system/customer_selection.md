# Voice Module: `customer_selection`

## Overview

The **customer_selection** module handles voice commands for managing customer tabs — creating customers, searching for existing ones, editing names, adding walk-in guests, and removing tabs.

**Parser:** `src/utils/parseCustomerSelection.ts`  
**Executor:** `src/utils/voiceDevCustomerExecutor.ts`

---

## Recognized Intents

| Intent | Trigger Words | Example | Effect |
|--------|---------------|---------|--------|
| `search_customer` | `cari`, `pilih`, `search`, `select` + customer name | `"cari pelanggan budi"` | Selects an existing customer tab or imports from all customers |
| `add_walkin` | `tambah tamu`, `walkin`, `tamu cepat` | `"tambah tamu"` | Creates a new walk-in (guest) tab |
| `create_customer` | `buat pelanggan`, `tambah pelanggan baru` + name/phone | `"buat pelanggan budi 081234"` | Creates a new named customer with optional phone/address |
| `edit_customer` | `ubah pelanggan`, `ganti nama` | `"ubah pelanggan budi jadi andi"` | Renames a customer tab |
| `upgrade_walkin` | `upgrade tamu`, `jadikan pelanggan` | `"upgrade tamu jadi budi"` | Converts a walk-in tab to a named customer |
| `delete_tab` | `hapus tab`, `tutup transaksi` + tab name | `"hapus tab budi"` | Removes a customer tab |

---

## How Parsing Works

### 1. Text Normalization & Tokenization

Input is normalized and split into tokens. **Stopwords** (common filler words like `"yang"`, `"namanya"`, `"baru"`, `"tab"`) are filtered out:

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

### 2. Intent Detection

The parser checks for **intent-boundary keywords** at the token level:

```typescript
// Intent boundaries detected via VOICE_SYNONYMS + module-specific keywords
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

### 3. Name Extraction

Customer names are extracted by:
1. Splitting tokens at intent-boundary keywords
2. Removing stopwords from the remaining tokens
3. Using the remaining tokens as the candidate name

```
"cari pelanggan budi santoso"
→ Split at "cari" (intent boundary)
→ Remove stopwords: "pelanggan"
→ Name: "budi santoso"
```

### 4. Phone Number Extraction

Phone numbers are detected via:

```typescript
const PHONE_MARKERS = new Set(['nomor', 'no', 'hp', 'telepon', 'telp', 'wa']);

// Pattern: <phone_marker> <number>
// "buat pelanggan budi no 08123456789"
// → phone: "08123456789"
```

The parser looks for tokens that match `PHONE_MARKERS` and extracts the following numeric token as the phone number.

### 5. Address Extraction

Addresses are detected via the `"alamat"` marker:

```
"buat pelanggan budi alamat jalan merdeka 12"
→ address: "jalan merdeka 12"
```

### 6. Walk-In Detection

Walk-in requests are detected via keywords: `"tamu"`, `"walkin"`, `"walk in"`, `"cepat"`, `"guest"`.

```
"tambah tamu"      → add_walkin
"tamu cepat"        → add_walkin
"walkin"            → add_walkin
```

### 7. Upgrade Detection

Upgrade requests combine walk-in keywords with `"jadi"`/`"menjadi"`:

```
"upgrade tamu jadi budi"        → upgrade_walkin (name: "budi")
"jadikan pelanggan budi"        → upgrade_walkin (name: "budi")
```

---

## Command Execution

Parsed commands are applied via `executeCustomerVoiceCommands()`:

```typescript
// src/utils/voiceDevCustomerExecutor.ts
export const executeCustomerVoiceCommands = (
  commands: ParsedVoiceCommand[],
  handlers: CustomerExecutorHandlers,
) => {
  // Handlers object contains:
  //   tabs, allCustomers, selectedCustomer,
  //   handleSelectCustomer, handleEditName, removeTab,
  //   addWalkIn, openAddCustomer, showAllCustomer,
  //   addCustomerDirectly, addCustomerFromExisting,
  //   setTabName, setTabPhone, setTabAddress,
  //   onCustomerNotFound
};
```

### Customer Matching (findTabByName)

The system matches spoken names to existing tabs using:

1. **Exact normalized match** — `"budi"` === `"budi"`
2. **Partial/contains match** — `"budi"` is contained in `"budi santoso"` or vice versa
3. Falls back to searching in `allCustomers` (the full customer database)

### Intent Execution Details

#### `search_customer`
```
1. Extract name from slots
2. Try to find in current tabs (findTabByName)
3. If found → handleSelectCustomer(tab)
4. If not found → search allCustomers
   - Found → addCustomerFromExisting(customer)
   - Not found → onCustomerNotFound(name)
```

#### `add_walkin`
```
Simply calls handlers.addWalkIn()
```

#### `create_customer`
```
If name provided:
  1. setTabName(name)
  2. setTabPhone(phone) if phone exists
  3. setTabAddress(address) if address exists
  4. addCustomerDirectly(name, phone, address)
If no name:
  1. openAddCustomer() — opens the add customer modal
```

#### `edit_customer` / `upgrade_walkin`
```
1. Extract "current name" and "new name" from slots
2. Handle the rename/upgrade via appropriate handler
```

#### `delete_tab`
```
1. Find tab by name
2. If found → removeTab(tab.id)
```

---

## Integration in TabOrder

```typescript
// src/layouts/TabOrder/TabOrder.tsx (simplified)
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
      ToastAndroid.show(`Customer not found: ${name}`, ToastAndroid.SHORT);
    },
  });
}, [interactionTick]);
```

---

## Full Data Flow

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
    Microphone->>useContinuousVoiceMode: transcript + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transcript, version
    useVoiceInteractionDev->>runVoiceInteraction: input, module="customer_selection"
    runVoiceInteraction->>parseCustomerSelection: parseCustomerSelectionStream("cari pelanggan budi")
    parseCustomerSelection-->>runVoiceInteraction: [{ intent: 'search_customer', slots: { name: 'budi' } }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands: [...], interactionTick: N+1 }
    useVoiceInteractionDev-->>TabOrder: voiceCommands, interactionTick
    TabOrder->>voiceDevCustomerExecutor: executeCustomerVoiceCommands(commands, handlers)
    voiceDevCustomerExecutor->>TabState: findTabByName → handleSelectCustomer(budi)
```

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Customer not found | Shows toast: `"Customer not found: {name}"` |
| Intent not recognized | Returns `unknown` intent with no action |
| No name in create_customer | Opens the Add Customer modal for manual input |
| Delete non-existent tab | No action (tab not found → no-op) |

---

## Module Visibility

This module is visible in these stages:

| Layout | Stage | Visible |
|--------|-------|---------|
| Mobile | `product_customer` | ✅ |
| Mobile | `payment_method` | ❌ |
| Mobile | `post_payment` | ❌ |
| Tablet | `main` | ✅ |
| Tablet | `post_payment` | ❌ |
