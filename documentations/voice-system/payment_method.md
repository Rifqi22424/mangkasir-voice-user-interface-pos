# Voice Module: `payment_method`

## Overview

The **payment_method** module handles voice commands for configuring payment details before completing a transaction. This includes selecting payment methods, applying discounts (percentage or nominal), setting transaction dates, clearing the cart, and overriding the total payment amount.

**Parser:** `src/utils/parsePaymentMethod.ts`  
**Executor:** `src/utils/voiceDevPaymentExecutor.ts`

---

## Recognized Intents

| Intent | Trigger Words | Example | Effect |
|--------|---------------|---------|--------|
| `change_payment_method` | `cash`/`tunai`, `qris`/`qr`, `transfer`/`tf` | `"ganti pembayaran ke qris"` | Switches the payment method |
| `add_discount` | `diskon`, `potongan` + label or nominal | `"pakai diskon lebaran"` or `"diskon 5000"` | Applies a % discount or nominal discount |
| `remove_discount` | `hapus diskon` | `"hapus diskon"` | Removes the current discount |
| `change_total_payment` | `total jadi`, `total` + amount | `"total jadi 50000"` | Overrides the total amount → applies nominal discount |
| `add_nominal_payment` | `bayar`, `dibayar` + amount | `"bayar 100000"` | Sets the payment amount (pay field) |
| `clear_cart` | `kosongkan keranjang`, `hapus semua` | `"kosongkan keranjang"` | Removes all items from the cart ⚠️ requires confirmation |
| `change_tx_date` | `tanggal`, `transaksi` + date | `"tanggal transaksi 15-06-2026"` | Sets the transaction date |

---

## How Parsing Works

### 1. Payment Method Detection

Methods are detected via alias matching:

```typescript
const METHOD_ALIASES: Record<PaymentMethodName, string[]> = {
  cash:      ['cash', 'tunai', 'kontan', 'cashless', 'cod'],
  transfer:  ['transfer', 'tf', 'bank transfer', 'wire transfer'],
  qris:      ['qris', 'qyuris', 'qr', 'qr code', 'scan qr', 'scanqris'],
};
```

The parser normalizes the input, removes numeric tokens (to avoid matching amounts as methods), then checks for method aliases:

```
"ganti pembayaran ke qris"  → method: "qris"  → id: 2
"bayar tunai"                → method: "cash" → id: 1
"transfer aja"               → method: "transfer" → id: 3
```

### 2. Discount Detection

Discounts are detected in two forms:

#### a) Named (Percentage) Discount

The parser matches discount labels against the `discountData` array (available discounts from settings):

```typescript
// Matches spoken label to stored discount options
"pakai diskon lebaran"
→ Finds discount with label containing "lebaran"
→ add_discount(discount_id: "5")
```

Matching uses:
1. **Exact normalized match** — `"lebaran"` matches `"Diskon Lebaran - 10%"`
2. **Partial/contains match** — `"lebaran"` is contained in normalized label

#### b) Nominal Discount

If no named discount matches, the parser checks for numeric values:

```typescript
"diskon 5000"     → add_discount(nominal: 5000)
"potongan 10000"  → add_discount(nominal: 10000)
```

### 3. Total Payment Override

The `change_total_payment` intent allows overriding the total amount:

```
"total jadi 50000"
→ Extracts amount: 50000
→ Calculates nominalDiscount = totalAmountWithOutTaxDiscount - 50000
→ Applies as nominal discount + resets % discount
```

### 4. Payment Amount (Pay Field)

The `add_nominal_payment` intent sets the "pay" input:

```
"bayar 100000"       → setPaymentAmount("100.000")
"dibayar lima puluh" → setPaymentAmount("50.000")
```

Indonesian number words are parsed: `"lima puluh ribu"` → `50000`.

### 5. Transaction Date Parsing

Dates are parsed from multiple formats:

```typescript
// Relative dates
"hari ini"       → new Date() (today)
"kemarin"        → new Date() - 1 day
"besok"          → new Date() + 1 day

// Numeric dates (DD-MM or DD-MM-YYYY)
"15-06"          → 15 June (current year)
"15-06-2026"     → 15 June 2026
```

### 6. Discount Removal

Simply detected by `"hapus"` + `"diskon"`/`"potongan"` keywords:

```
"hapus diskon"     → remove_discount
"hapus potongan"   → remove_discount
```

---

## Command Execution

Parsed commands are applied via `executePaymentVoiceCommands()`:

```typescript
// src/utils/voiceDevPaymentExecutor.ts
export const executePaymentVoiceCommands = (
  commands: ParsedVoiceCommand[],
  handlers: PaymentExecutorHandlers,
) => {
  // Handlers object contains:
  //   setSelectedPaymentMethod,  // (id: number) => void
  //   setSelectedDiscount,       // (id: string | undefined) => void
  //   setNominalDiscount,        // (value: number) => void
  //   setTotalInputValue,        // (value: string) => void
  //   setPaymentAmount,          // (value: string) => void
  //   setTransactionDate,        // (date: Date) => void
  //   handleDiscountReset,       // () => void
  //   handleClearCart,           // () => void
  //   formatCurrencyInput,       // (value: string) => string
  //   totalAmountWithOutTaxDiscount,  // number (for nominal discount calc)
  //   discountData,              // DiscountItem[] (for label matching)
};
```

### Intent Execution Details

#### `change_payment_method`
```
1. Extract method from slots or text
2. Look up in PAYMENT_METHOD_ID table
3. Call setSelectedPaymentMethod(methodId)

PAYMENT_METHOD_ID = { cash: 1, qris: 2, transfer: 3 }
```

#### `add_discount` (named)
```
1. Try to find discount by discount_id slot
2. If not found, try findDiscountIdByLabel(discountData, label)
3. If found: setNominalDiscount(0), setTotalInputValue(''), setSelectedDiscount(id)
```

#### `add_discount` (nominal)
```
1. If no named discount found, check for nominal slot
2. If nominal > 0: setSelectedDiscount(undefined), setNominalDiscount(nominal)
```

#### `remove_discount`
```
1. setNominalDiscount(0)
2. setTotalInputValue('')
3. handleDiscountReset()  // clears selected percentage discount
```

#### `change_total_payment`
```
1. Extract amount from slots
2. Calculate nominalDiscount = max(0, totalAmountWithOutTaxDiscount - amount)
3. setSelectedDiscount(undefined)
4. setNominalDiscount(nominalDiscount)
5. setTotalInputValue(formatCurrencyInput(amount))
```

#### `add_nominal_payment`
```
1. Extract amount from slots
2. setPaymentAmount(formatCurrencyInput(amount))
```

#### `clear_cart`
```
1. handleClearCart()
```

#### `change_tx_date`
```
1. Extract date from slots
2. parseDateFromSlot(date) → Date object
3. setTransactionDate(parsedDate)
```

---

## Integration in TabletOrder

The voice `useEffect` in `TabletOrder.tsx` passes all state setters and handlers to the executor:

```typescript
// src/layouts/TabOrder/TabletOrder.tsx (simplified)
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

⚠️ **Important**: All callbacks in the dependency array (`handleClearCart`, `handleDiscountReset`) must be wrapped in `useCallback` to prevent infinite re-render loops. The `voiceCommands` array and `discountData` must be stable references (using `useMemo`).

---

## Full Data Flow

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
    Microphone->>useContinuousVoiceMode: transcript + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transcript, version
    useVoiceInteractionDev->>runVoiceInteraction: input, module="payment_method"
    runVoiceInteraction->>parsePaymentMethod: parsePaymentMethodStream("pakai diskon lebaran", { discountOptions })
    Note over parsePaymentMethod: Matches "lebaran" against discountData → finds discount_id
    parsePaymentMethod-->>runVoiceInteraction: [{ intent: 'add_discount', slots: { discount_id: '5' } }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands, interactionTick }
    useVoiceInteractionDev-->>TabletOrder: voiceCommands, interactionTick
    TabletOrder->>voiceDevPaymentExecutor: executePaymentVoiceCommands(commands, handlers)
    voiceDevPaymentExecutor->>TabletOrderState: setSelectedDiscount('5')
    Note over TabletOrderState: UI updates: discount label shown, amounts recalculated
```

---

## Discount Calculation Flow

The discount system in `TabletOrder` supports two mutually exclusive modes:

```
                    ┌──────────────────────┐
                    │   User says discount  │
                    └──────────┬───────────┘
                               │
                    ┌──────────▼───────────┐
                    │  Is it a named       │
                    │  (% discount)?       │
                    └──────────┬───────────┘
                               │
              ┌────────────────┼────────────────┐
              │ YES            │                │ NO
              ▼                │                ▼
    ┌─────────────────┐       │     ┌─────────────────────┐
    │ setSelectedDiscount│      │     │ Is there a nominal  │
    │ (discount id)    │       │     │ amount?             │
    │ nominalDiscount=0│       │     └──────────┬──────────┘
    │ totalInputValue=''│      │                │
    └─────────────────┘       │     ┌──────────┼──────────┐
                              │     │ YES      │          │ NO
                              │     ▼          │          ▼
                              │ ┌──────────┐   │   ┌──────────┐
                              │ │setNominal│   │   │ No action│
                              │ │Discount  │   │   └──────────┘
                              │ │(amount)  │   │
                              │ └──────────┘   │
                              └────────────────┘
```

When a percentage discount is selected, nominal discount is automatically cleared (and vice versa).

---

## Module Visibility

| Layout | Stage | Visible |
|--------|-------|---------|
| Mobile | `product_customer` | ❌ |
| Mobile | `payment_method` | ✅ |
| Mobile | `post_payment` | ❌ |
| Tablet | `main` | ✅ |
| Tablet | `post_payment` | ❌ |
