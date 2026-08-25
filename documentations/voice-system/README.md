# Voice Interaction System — Technical Overview

## Architecture at a Glance

```mermaid
flowchart TD
    subgraph "User Interface"
        VFO["VoiceFloatingOverlay\n(Toggle + Status Card)"]
        MCO["ManualCommandFloatingOverlay\n(Text-based fallback)"]
    end

    subgraph "Speech Recognition"
        UCM["useContinuousVoiceMode\n(Always-listening loop)"]
        UVI["useVoiceInput\n(Native speech-to-text)"]
    end

    subgraph "Intent Pipeline"
        UVD["useVoiceInteractionDev\n(Orchestrator)"]
        RVI["runVoiceInteraction()\n(Router + Parser)"]
    end

    subgraph "Parsers — One per Module"
        PI["parseIntent.ts\n→ product_selection"]
        PCS["parseCustomerSelection.ts\n→ customer_selection"]
        PPM["parsePaymentMethod.ts\n→ payment_method"]
        PPP["parsePostPayment.ts\n→ post_payment"]
    end

    subgraph "Executors — Apply Parsed Commands"
        VPE["voiceDevProductExecutor.ts\n→ modify cart"]
        VCE["voiceDevCustomerExecutor.ts\n→ modify customer/tab"]
        VDPE["voiceDevPaymentExecutor.ts\n→ modify payment state"]
    end

    subgraph "App State"
        CART["Redux Cart"]
        TABS["Customer Tabs"]
        PAY["Payment State\n(TabletOrder)"]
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

## 1. Entry Points

The voice system can be activated in two ways:

| Method | Component | Description |
|--------|-----------|-------------|
| **Voice (microphone)** | `VoiceFloatingOverlay` | Tapping the "Voice" toggle starts continuous speech recognition. |
| **Manual (text)** | `ManualCommandFloatingOverlay` | A text input that simulates voice commands for testing/debugging. |

Both flow into the same pipeline; only the transcript source differs.

---

## 2. Speech Recognition Layer

### `useContinuousVoiceMode` (`src/hooks/useContinuousVoiceMode.ts`)

This hook manages an **always-listening loop**:

```
Enable → Start listener → Receive transcript → Increment version → Listener auto-restarts → ...
```

Key behaviors:
- When enabled, it continuously restarts the native speech recognizer after each result.
- A **160ms debounce** prevents rapid restart storms.
- Each recognized utterance increments `speechVersion`, which downstream hooks use as a change signal.
- When disabled, the listener is fully stopped and the restart timer is cleared.

State exposed:
| State | Type | Purpose |
|-------|------|---------|
| `isEnabled` | `boolean` | Whether voice mode is active |
| `isListening` | `boolean` | Whether the mic is currently open |
| `partialText` | `string` | Real-time partial transcription |
| `lastSpeech` | `string` | Last finalized transcript |
| `speechVersion` | `number` | Monotonic counter, increments per utterance |
| `lastError` | `string \| null` | Latest recognition error |

---

## 3. Intent Pipeline

### `useVoiceInteractionDev` (`src/hooks/useVoiceInteractionDev.ts`)

This is the **central orchestrator**. It receives the transcript from the recognition layer and routes it through `runVoiceInteraction()`.

Key design decisions:
- Uses a **ref (`activeModuleRef`)** to read the current module inside `useEffect` without including it in the dependency array. This breaks a circular dependency: the effect sets the module, but if the module were a dependency, the effect would re-fire infinitely.
- On stage changes, it calls `onStageChangeRef.current(nextStage)`, which triggers navigation (mobile) or re-renders with a new target stage (tablet).
- Each successful parse increments `interactionTick`, which downstream `useEffect`s use to avoid processing the same commands twice.

### `runVoiceInteraction()` (`src/utils/voiceInteraction.ts`)

This is the **pure function router** that decides:
1. Which module should handle the input
2. Which parser to invoke
3. Whether to change stage (navigate screens)

It supports two interaction modes:

| Mode | Behavior |
|------|----------|
| **`safety`** (default) | User must explicitly switch modules with phrases like `"mode pembayaran"`. Within a module, only that module's parser runs. |
| **`eager`** | The system tries all visible modules in order. If one produces commands, it auto-switches. Supports comma/`"lalu"`/`"kemudian"` splitting for multi-intent utterances. |

#### Stage Navigation

The system has two navigation models:

**Mobile** (3 stages, sequential):
```
product_customer → payment_method → post_payment
```

**Tablet** (2 stages, side-by-side modules):
```
main (product_selection + customer_selection + payment_method) ↔ post_payment
```

Stage transitions are triggered by short trigger phrases (strict matching):
- `"selesai"`, `"bayar"`, `"checkout"`, `"lanjut bayar"` → forward
- `"kembali"`, `"balik"` → back

#### Module Switching

Users can switch the active parser with phrases like:
- `"mode produk"` / `"ke produk"` → `product_selection`
- `"mode pelanggan"` / `"ke pelanggan"` → `customer_selection`
- `"mode pembayaran"` / `"mode bayar"` → `payment_method`
- `"mode struk"` / `"mode post payment"` → `post_payment`

---

## 4. Text Normalization

### `normalizeVoiceText()` (`src/utils/normalizeVoiceText.ts`)

All voice input passes through this function before parsing:

```typescript
input.toLowerCase()
  .replace(/[^a-z0-9\s]/g, ' ')  // strip punctuation
  .replace(/\s+/g, ' ')           // collapse whitespace
  .trim();
```

This ensures consistent matching regardless of casing, punctuation, or extra spaces.

---

## 5. Parsed Command Format

All parsers output `ParsedVoiceCommand[]`:

```typescript
type ParsedVoiceCommand = {
  intent: VoiceIntent;       // e.g., 'add_product', 'change_payment_method'
  slots: VoiceSlots;         // e.g., { product_name: 'Teh Botol', qty: 2 }
  confidence: number;        // 0–1 match confidence
  raw: string;               // original input
  normalized: string;        // normalized input
  suggestions?: string[];    // fallback suggestions if intent is 'unknown'
};
```

---

## 6. Intent Catalog

The system recognizes **22 intents** across 4 modules:

| Module | Intents |
|--------|---------|
| `product_selection` | `add_product`, `edit_quantity`, `change_price`, `delete_product` |
| `customer_selection` | `create_customer`, `add_walkin`, `search_customer`, `upgrade_walkin`, `edit_customer`, `delete_tab` |
| `payment_method` | `change_payment_method`, `add_discount`, `remove_discount`, `change_total_payment`, `add_nominal_payment`, `clear_cart`, `change_tx_date` |
| `post_payment` | `print_receipt`, `share_receipt`, `cancel_transaction`, `finish`, `add_nominal_payment` |

---

## 7. Command Execution Flow (per platform)

### Mobile

```
Voice Input → runVoiceInteraction()
  → If stage change: navigate to next screen (OrderDetail)
  → If module change: switch parser
  → If commands: execute directly via executor functions
```

On mobile, `product_selection` and `payment_method` commands are handled in the **parent screen** (`TabOrder`), while `post_payment` commands are handled in the **detail screen** (`OrderDetail`). When the user says `"selesai"` or `"bayar"` in `product_customer` stage, the app navigates to `OrderDetail` carrying the current voice state.

### Tablet

```
Voice Input → runVoiceInteraction()
  → If stage change: set voiceStageTarget prop on TabletOrder
  → If module change: switch parser
  → If commands: execute directly via executor functions
```

On tablet, all modules coexist on the same screen. The `voiceStageTarget` prop is passed to `TabletOrder` to indicate which screen section the voice is targeting.

---

## 8. Dependency Flow (Preventing Infinite Loops)

The voice system uses several patterns to avoid the `Maximum update depth exceeded` error:

| Pattern | Where | Why |
|---------|-------|-----|
| `useRef` for current module | `useVoiceInteractionDev` | Breaking circular dep: effect reads module → sets module → effect re-fires |
| `interactionTick` as guard | `TabOrder.tsx` | Only process commands when the tick increments, not on every re-render |
| `useCallback` for callbacks | `TabOrder.tsx` | Stable function references in `useEffect` dependency arrays |
| `useMemo` for derived data | `TabOrder.tsx` | Stable array/object references |
| `processedTickRef` | `TabOrder.tsx` | Tracks which tick was already processed to prevent double-execution |

**Critical rule**: Any function passed to a voice `useEffect` dependency array MUST be wrapped in `useCallback`, and any object/array MUST be wrapped in `useMemo`.

---

## 9. Confirmation Flow

Certain intents require confirmation before execution (defined in `CONFIRMATION_REQUIRED`):

- `delete_product`
- `cancel_transaction`
- `change_price`
- `clear_cart`

The confirmation UI is handled by the component layer (not shown in the pipeline above).

---

## 10. Indonesian Language Support

The system is built for **Bahasa Indonesia** voice input:

| Feature | File | Description |
|---------|------|-------------|
| Number word parsing | `parseIntent.ts` | `"dua puluh satu"` → `21`, `"seribu lima ratus"` → `1500` |
| Retail shorthand | `parseIntent.ts` | `"dua dua"` → `22` (common in Indonesian markets) |
| Synonyms | `voice.ts` | `"tambah"`/`"nambah"`/`"add"` all map to `add` intent |
| Special phrases | `parseIntent.ts` | `"selusin"` → `12` |
| Month aliases | `parsePaymentMethod.ts` | `"jan"`/`"januari"` → January, etc. |

---

## 11. Key Files Index

| File | Role |
|------|------|
| `src/components/VoiceFloatingOverlay.tsx` | Floating voice toggle + status card UI |
| `src/components/ManualCommandFloatingOverlay.tsx` | Text-based command input (testing) |
| `src/hooks/useContinuousVoiceMode.ts` | Always-listening speech recognition loop |
| `src/hooks/useVoiceInput.ts` | Native speech-to-text binding |
| `src/hooks/useVoiceInteractionDev.ts` | Central orchestrator hook |
| `src/utils/voiceInteraction.ts` | `runVoiceInteraction()` router |
| `src/utils/parseIntent.ts` | Product intent parser + Indonesian number parser |
| `src/utils/parseCustomerSelection.ts` | Customer intent parser |
| `src/utils/parsePaymentMethod.ts` | Payment method + discount intent parser |
| `src/utils/parsePostPayment.ts` | Post-payment intent parser |
| `src/utils/voiceDevProductExecutor.ts` | Applies product commands to cart |
| `src/utils/voiceDevCustomerExecutor.ts` | Applies customer commands to tabs |
| `src/utils/voiceDevPaymentExecutor.ts` | Applies payment commands to TabletOrder state |
| `src/utils/normalizeVoiceText.ts` | Text normalization |
| `src/utils/extractSlots.ts` | Slot extraction from natural language |
| `src/contants/voice.ts` | Intent schemas, synonyms, constants |
| `src/contants/voiceState.ts` | Voice state step enum |
| `src/layouts/TabOrder/TabOrder.tsx` | Main order screen (wires voice into UI) |
| `src/layouts/TabOrder/TabletOrder.tsx` | Tablet payment panel (receives voice commands) |
