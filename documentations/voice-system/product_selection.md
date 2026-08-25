# Voice Module: `product_selection`

## Overview

The **product_selection** module handles voice commands related to managing products in the shopping cart. It is the default starting module when voice mode is activated.

**Parser:** `src/utils/parseIntent.ts`  
**Executor:** `src/utils/voiceDevProductExecutor.ts`

---

## Recognized Intents

| Intent | Trigger Words | Example | Effect |
|--------|---------------|---------|--------|
| `add_product` | `tambah`, `nambah`, `add`, `masukkan`, `tambahin` | `"tambah teh botol 2"` | Adds a product to the cart (or increments quantity) |
| `edit_quantity` | `ubah`, `ganti`, `edit`, `rubah`, `genti` + quantity word | `"ubah jumlah teh botol jadi 3"` | Changes a product's quantity in the cart |
| `change_price` | `ubah`/`ganti` + `harga`/`price` | `"ganti harga teh botol 5000"` | Changes a product's price ⚠️ requires confirmation |
| `delete_product` | `hapus`, `delete`, `buang`, `remove`, `apus` | `"hapus produk teh botol"` | Removes a product from the cart ⚠️ requires confirmation |

---

## How Parsing Works

### 1. Text Normalization

All input passes through `normalizeVoiceText()`:
```
"Tambah Teh Botol 2!!" → "tambah teh botol 2"
```

### 2. Intent Detection

The parser checks for **action keywords** (synonyms) in the normalized text:

```typescript
// Defined in src/contants/voice.ts
VOICE_SYNONYMS = {
  add:    ['tambah', 'nambah', 'add', 'masukkan', 'tambahin'],
  delete: ['hapus', 'delete', 'buang', 'remove', 'apus'],
  change: ['ubah', 'ganti', 'edit', 'rubah', 'genti'],
  qty:    ['jumlah', 'qty', 'banyak', 'pcs', 'x', 'kali', 'kuantitas'],
  price:  ['harga', 'price'],
}
```

### 3. Product Name Matching

The system builds a candidate list from all available products, normalizes their names, then matches against the spoken input using:

1. **Exact match** — normalized names are identical
2. **Partial match** — one normalized name contains the other
3. **Levenshtein distance** — fuzzy matching with a 25% tolerance threshold

```typescript
// Example: matching "teh botol" against products
// Exact:  "teh botol" === "teh botol" ✓
// Partial: "teh botol" contains "teh" ✓
// Fuzzy:  "teh btol" (typo) → distance 1, threshold ≈ 2 → ✓
```

### 4. Quantity Parsing

Quantities are parsed from **Indonesian number words AND digits**:

| Input | Parsed As |
|-------|-----------|
| `"2"` | `2` |
| `"dua"` | `2` |
| `"dua puluh satu"` | `21` |
| `"dua dua"` (retail shorthand) | `22` |
| `"selusin"` | `12` |
| `"seratus"` | `100` |

If no quantity is detected, it defaults to `1`.

### 5. Multi-Intent Splitting

In **eager mode**, the parser can handle compound utterances:

```
"tambah nasi goreng 2 lalu tambah es teh 1"
→ [add_product(nasi goreng, qty=2), add_product(es teh, qty=1)]
```

The split is done on delimiters: `,`, `.`, `lalu`, `kemudian`, `terus`, `setelah itu`, `dan`.

### 6. Qty-First Mode

The parser also handles Indonesian-style "quantity first" utterances:

```
"dua nasi goreng"  → add_product(nasi goreng, qty=2)  // qty-first
"nasi goreng dua"  → add_product(nasi goreng, qty=2)  // qty-after
```

---

## Command Execution

Parsed commands are applied to the Redux cart via `applyProductVoiceCommands()`:

```typescript
// src/utils/voiceDevProductExecutor.ts
export const applyProductVoiceCommands = ({
  prevCart,   // current cart state
  commands,   // parsed voice commands
  products,   // available product list
  tabId,      // current tab ID
}): CartItem[] => {
  // For each command:
  //   1. Find the product by spoken name
  //   2. Find its index in the cart (by guid or id)
  //   3. Apply: add quantity, set quantity, or remove
  // Returns: new cart array (immutable)
};
```

### add_product Logic

```
If product already in cart:
  cart[index].quantity += qty
Else:
  cart.push({ item: product, quantity: qty, tabId })
```

### edit_quantity Logic

```
If product in cart AND newQty > 0:
  cart[index].quantity = newQty
Else if product in cart AND newQty <= 0:
  remove from cart
```

### delete_product Logic

```
If product in cart:
  remove from cart
```

---

## Integration in TabOrder

```typescript
// src/layouts/TabOrder/TabOrder.tsx (simplified)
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
}, [interactionTick]); // Only re-run on new interactionTick
```

Key safety mechanisms:
- **`interactionTick` guard**: Only processes when a new interaction occurs.
- **`productProcessedTickRef`**: Prevents double-processing if the effect re-renders.
- **Empty guards**: Returns early if no products, no commands, or wrong module.

---

## Intent Schema

```typescript
// From src/contants/voice.ts
{ intent: 'add_product',    required: ['product_name'], optional: ['barcode', 'qty'] }
{ intent: 'edit_quantity',  required: ['product_name'], optional: ['barcode', 'qty'] }
{ intent: 'change_price',   required: ['product_name', 'price'], optional: ['barcode'], confirmationRequired: true }
{ intent: 'delete_product', required: ['product_name'], optional: ['barcode'], confirmationRequired: true }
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
    participant parseIntent
    participant voiceDevProductExecutor
    participant ReduxCart

    User->>Microphone: "tambah nasi goreng 2"
    Microphone->>useContinuousVoiceMode: transcript + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transcript, version
    useVoiceInteractionDev->>runVoiceInteraction: input="tambah nasi goreng 2", module="product_selection"
    runVoiceInteraction->>parseIntent: parseIntentStream("tambah nasi goreng 2", productNames)
    parseIntent-->>runVoiceInteraction: [{ intent: 'add_product', slots: { product_name: 'Nasi Goreng', qty: 2 } }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands: [...], interactionTick: N+1 }
    useVoiceInteractionDev-->>TabOrder: voiceCommands, interactionTick
    TabOrder->>voiceDevProductExecutor: applyProductVoiceCommands(prevCart, commands, products, tabId)
    voiceDevProductExecutor->>ReduxCart: setCart([...updated cart])
```

---

## Fallback & Unknown Handling

When no intent is detected or confidence is below the threshold (`0.65`), the system returns:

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

These suggestions are displayed in the floating overlay to guide the user.
