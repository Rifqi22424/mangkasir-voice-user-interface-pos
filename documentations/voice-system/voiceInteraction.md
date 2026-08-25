# voiceInteraction.ts — Voice Interaction Router & Orchestrator

## Overview

`voiceInteraction.ts` is the **central routing layer** of the voice system. It receives raw voice input, determines which parser module should handle it, dispatches parsing, and returns structured commands. It also manages stage transitions (screen navigation) and module switching (parser selection).

## Architecture

```
Raw Voice Input (transcript)
        │
        ▼
┌───────────────────────────────────────┐
│  runVoiceInteraction()                │
│  ├─ normalizeVoiceText()              │  Normalize Indonesian text
│  ├─ detectStageNavigation()           │  Check for "lanjut"/"kembali"
│  ├─ splitIntoSegments()               │  Split multi-domain input
│  ├─ classifySegment()                 │  Route to correct module
│  └─ parseCommandsForModes()           │  Dispatch to parser
│      ├─ parseIntentStream()           │  → product_selection
│      ├─ parseCustomerSelectionStream()│  → customer_selection
│      ├─ parsePaymentMethodStream()    │  → payment_method
│      └─ parsePostPaymentStream()      │  → post_payment
└───────────────────────────────────────┘
        │
        ▼
  InteractionResult {
    nextStage, nextModule, commands[], message, stageChanged, moduleChanged
  }
```

## Two Interaction Modes

### `safety` — Explicit module switching

The user must explicitly say which module they want before speaking commands. Stage navigation and module changes are detected first, then commands are parsed against the active module only.

```
User: "mode pembayaran"     → switches to payment_method module
User: "cash"                → parsed as change_payment_method
User: "selesai"             → stage navigation to post_payment
```

### `eager` — Automatic classification (default)

Input is split into segments, each segment is auto-classified to the most likely module. No explicit "mode" phrases needed. Stage navigation is still respected but module switching is automatic.

```
User: "ayam goreng tambahin 12 bayar cash selesai"
  → split into segments
  → segment 1: product_selection → [{ayam goreng, qty:12}]
  → segment 2: payment_method → [{method:cash}]
  → segment 3: stage_navigation → post_payment
```

## Core Components

### 1. Segment Splitting — `splitIntoSegments()`

Splits raw input by:
- **Domain keywords** (comma, "lalu", "kemudian", "dan", etc.)
- **Category boundaries** based on `TOKEN_CATEGORIES`

When a token matches a different category than the current one, a new segment starts. The **first** category token encountered does NOT split — it starts tracking the category. Only a *change* in category causes a split.

```
"ayam goreng tambahin 12" → ["ayam goreng tambahin 12"]       (one segment, product)
"ayam goreng 2 pelanggan budi" → ["ayam goreng 2", "pelanggan budi"]  (product → customer)
```

### 2. Module Classification

For each segment, the module is determined by checking in order:

1. **Stage navigation** — strict regex match for "selesai", "kembali", etc.
2. **Explicit module cue** — `detectFirstVisibleModuleCue()` checks `MODULE_PHRASES`
3. **Keyword classifier** — `classifySegment()` scores segment against keyword lists

### 3. Stage Navigation — `detectStageNavigation()`

Uses **strict matching**: the entire normalized input must match the trigger phrase with only optional prefix/suffix words. This prevents false positives like "bayar nasi goreng 2" triggering stage nav.

| Layout | Stage | Forward Phrases | Back Phrases |
|---|---|---|---|
| mobile | product_customer | selesai, bayar, checkout | — |
| mobile | payment_method | selesai | kembali, balik |
| tablet | main | selesai, selesaikan | — |
| tablet | post_payment | — | kembali, selesai |

### 4. Module Stage Mapping — `MODULE_STAGE_MAPPING`

Each module maps to a specific screen stage:

| Layout | Module | Stage |
|---|---|---|
| mobile | product_selection | product_customer |
| mobile | customer_selection | product_customer |
| mobile | payment_method | payment_method |
| mobile | post_payment | post_payment |
| tablet | product_selection | main |
| tablet | customer_selection | main |
| tablet | payment_method | main |
| tablet | post_payment | post_payment |

### 5. Visible Modules — `visibleModulesForStage()`

Determines which modules are available on the current screen stage. This prevents parsing commands for modules not visible to the user.

## Command Filtering — `parseCommandsForModes()`

After parsing, commands go through:

1. **Filter** — Remove `unknown` intents
2. **Rich-slot detection** — Track which intents produce non-empty slots
3. **Deduplication** — Remove duplicate commands (same intent + same slots)
4. **Poor-slot removal** — Remove commands with empty slots if another command of the same intent has rich slots

## Key Types

```typescript
type VoiceTestMode = 'product_selection' | 'payment_method' | 'customer_selection' | 'post_payment';
type VoiceInteractionMode = 'eager' | 'safety';
type LayoutMode = 'mobile' | 'tablet';
type MobileStage = 'product_customer' | 'payment_method' | 'post_payment';
type TabletStage = 'main' | 'post_payment';
type StageMode = MobileStage | TabletStage;

type InteractionResult = {
  nextStage: StageMode;      // Target stage after processing
  nextModule: VoiceTestMode; // Target module after processing
  commands: ParsedVoiceCommand[];  // Parsed commands
  message: string;           // User-facing feedback message
  stageChanged: boolean;     // Did the stage change?
  moduleChanged: boolean;    // Did the module change?
};
```

## TOKEN_CATEGORIES

Defines semantic categories for segment boundary detection:

| Category | Keywords |
|---|---|
| product | tambah, hapus, ubah, ganti, edit, gajadi, gausah, ... |
| customer | pelanggan, customer, tab, cari, buat, ... |
| payment_method | metode, bayar, qris, transfer, tunai, cash, ... |
| discount | diskon, potongan, discount |
| nominal | dibayar, nominal |
| post_payment | cetak, print, bagikan, share, batal, cancel |
| finish | selesai, finish, done, ok |

## Integration Points

- **Called by**: `useVoiceInteractionDev` hook (React layer)
- **Calls**: `parseIntentStream`, `parseCustomerSelectionStream`, `parsePaymentMethodStream`, `parsePostPaymentStream`
- **Depends on**: `classifySegment` from `voiceClassifier.ts`, `normalizeVoiceText` from `normalizeVoiceText.ts`
