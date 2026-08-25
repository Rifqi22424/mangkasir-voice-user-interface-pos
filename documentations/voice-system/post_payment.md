# Voice Module: `post_payment`

## Overview

The **post_payment** module handles voice commands for actions that occur after a transaction is completed — printing receipts, sharing via WhatsApp, canceling transactions, and finishing the flow. In the mobile layout, this is the final stage; in the tablet layout, it's the right-side detail panel.

**Parser:** `src/utils/parsePostPayment.ts`  
**Executor:** (commands are handled inline in the screen component, or via `voiceDevPaymentExecutor.ts` for `add_nominal_payment`)

---

## Recognized Intents

| Intent | Trigger Words | Example | Effect |
|--------|---------------|---------|--------|
| `print_receipt` | `cetak`, `print`, `struk` | `"cetak struk"` | Prints the transaction receipt |
| `share_receipt` | `kirim`, `share`, `wa`, `whatsapp`, `bagikan` | `"kirim struk ke wa"` | Shares the receipt via WhatsApp/share sheet |
| `cancel_transaction` | `batal`, `batalkan`, `cancel`, `retur`, `refund` | `"batal transaksi karena salah pesan"` | Cancels the current transaction ⚠️ requires confirmation |
| `finish` | `selesai`, `finish`, `done`, `ok` | `"selesai"` | Completes the current flow and returns to main screen |
| `add_nominal_payment` | `bayar`, `dibayar` + amount | `"bayar 100000"` | Sets the payment amount (same as in payment_method) |

---

## How Parsing Works

### 1. Intent Detection by Keyword Group

The parser checks normalized input against keyword groups in priority order:

```typescript
// Priority: Cancel > Share > Print > Finish

const CANCEL_KEYWORDS = ['batal', 'batalkan', 'batalin', 'cancel', 'urungkan', 'retur', 'refund'];
const SHARE_KEYWORDS  = ['kirim', 'share', 'wa', 'whatsapp', 'bagikan'];
const PRINT_KEYWORDS  = ['cetak', 'print', 'struk', 'receipt'];
const FINISH_KEYWORDS = ['selesai', 'finish', 'done', 'ok'];
```

The parser uses **priority-based matching**: `cancel` is checked first, then `share`, then `print`, then `finish`. Only the first match is returned.

```
"kirim struk"   → share_receipt (not print_receipt, because share is checked first)
"cetak struk"   → print_receipt
"batal"         → cancel_transaction
"selesai"       → finish
```

### 2. Cancel Reason Extraction

When canceling, the parser extracts an optional reason:

```typescript
const REASON_MARKERS = ['karena', 'karna', 'alasan', 'alasannya', 'sebab', 'disebabkan'];

// "batal transaksi karena salah pesan"
// → cancel_transaction, reason: "salah pesan"

// "batal transaksi"
// → cancel_transaction, no reason
```

The parser:
1. Finds the index of a reason marker word
2. Takes all tokens after that marker as the reason
3. Strips cancel keywords and transaction keywords from the remaining text

### 3. Amount Extraction (for share_receipt)

If a numeric amount is detected alongside share keywords, it's included in the slots:

```
"kirim struk 50000 ke wa"  → share_receipt(amount: 50000)
"share receipt"             → share_receipt (no amount)
```

Amounts are extracted using `extractIndonesianNumber()` from `parseIntent.ts`, which handles both digits and Indonesian number words.

### 4. Payment Amount Detection

The `add_nominal_payment` intent uses amount context keywords:

```typescript
const AMOUNT_CONTEXT = ['nominal', 'bayar', 'dibayar', 'total', 'jumlah'];
```

If the parser detects amount context + a number, it returns `add_nominal_payment`:

```
"bayar 100000"     → add_nominal_payment(amount: 100000)
"nominal 50000"    → add_nominal_payment(amount: 50000)
```

---

## Command Execution

Unlike other modules, post_payment commands are often handled **inline in the screen component** rather than through a dedicated executor. This is because post-payment actions are tightly coupled to the UI (printing, sharing, navigation).

### Execution Flow (per intent)

#### `finish`
```
1. Navigate back to the main screen (or close invoice modal)
2. Reset all transaction state
3. On mobile: pop navigation stack
4. On tablet: close DetailInvoiceTablet modal
```

#### `cancel_transaction`
```
1. Show confirmation dialog (required)
2. If confirmed:
   a. Call transaction cancellation API
   b. Reset cart and payment state
   c. Navigate back to main screen
3. If reason was provided, include it in the cancellation API call
```

#### `print_receipt`
```
1. Generate the receipt/invoice content
2. Invoke platform print API
3. Show success/error feedback
```

#### `share_receipt`
```
1. Generate the receipt/invoice content
2. If amount specified, include in share message
3. Open native share sheet (WhatsApp, etc.)
4. Uses handleShare() utility
```

#### `add_nominal_payment`
```
Routed to executePaymentVoiceCommands() — same handler as payment_method module
```

---

## Parsed Command Output (`parsePostPaymentStream`)

The parser returns an array of commands (extending `parsePostPayment` for stream mode):

```typescript
export const parsePostPaymentStream = (rawText: string): ParsedVoiceCommand[] => {
  // Currently returns single command since post_payment intents
  // are typically singular actions
  const command = parsePostPayment(rawText);
  return [command];
};
```

Example outputs:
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

## Full Data Flow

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
    Microphone->>useContinuousVoiceMode: transcript + version++
    useContinuousVoiceMode->>useVoiceInteractionDev: transcript, version
    useVoiceInteractionDev->>runVoiceInteraction: input, module="post_payment"
    runVoiceInteraction->>parsePostPayment: parsePostPaymentStream("cetak struk")
    parsePostPayment-->>runVoiceInteraction: [{ intent: 'print_receipt', slots: {} }]
    runVoiceInteraction-->>useVoiceInteractionDev: { commands, interactionTick }
    useVoiceInteractionDev-->>ScreenComponent: voiceCommands, interactionTick
    Note over ScreenComponent: Screen handles print_receipt intent directly
    ScreenComponent->>ScreenComponent: Generate invoice → invoke print API
```

---

## Mobile vs Tablet Behavior

### Mobile

The post_payment module is the **final stage** in the mobile flow:

```
product_customer → payment_method → post_payment
```

After `finish`, the user is navigated back to the main order screen. Voice mode may persist or be disabled depending on configuration.

### Tablet

On tablet, the post_payment module corresponds to the **detail invoice view** (`DetailInvoiceTablet`). It's shown as a modal/side panel. Stage navigation moves between `main` and `post_payment`:

```
main (product + customer + payment) ↔ post_payment (receipt actions)
```

Voice commands for `finish` return the user to the `main` view, while print/shared actions execute without leaving the current view.

---

## Safety: Cancel Confirmation

The `cancel_transaction` intent has `confirmationRequired: true` in the intent schema. This means:

1. The voice system recognizes the intent but does NOT auto-execute
2. A confirmation prompt is shown to the user
3. The user must explicitly confirm (via voice or tap) to proceed
4. If denied, the cancellation is aborted

This prevents accidental transaction cancellations from misheard voice input.

---

## Module Visibility

| Layout | Stage | Visible |
|--------|-------|---------|
| Mobile | `product_customer` | ❌ |
| Mobile | `payment_method` | ❌ |
| Mobile | `post_payment` | ✅ |
| Tablet | `main` | ❌ |
| Tablet | `post_payment` | ✅ |

---

## Intent Configuration

```typescript
// From src/contants/voice.ts
{ intent: 'cancel_transaction', required: [], confirmationRequired: true }
{ intent: 'finish',            required: [] }
// (print_receipt and share_receipt are defined at runtime, not in static schemas)
```
