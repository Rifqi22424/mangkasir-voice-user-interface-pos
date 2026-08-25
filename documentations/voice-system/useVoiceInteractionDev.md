# useVoiceInteractionDev.ts — Voice Interaction React Hook

## Overview

`useVoiceInteractionDev` is the **React bridge** between the voice recognition system (`useContinuousVoiceMode`) and the voice interaction engine (`runVoiceInteraction`). It manages transcript processing, command queuing, stage transitions, and module tracking within the React component lifecycle.

## Architecture

```
useContinuousVoiceMode (speech-to-text)
        │
        │  transcript, transcriptVersion
        ▼
┌─────────────────────────────────────────┐
│  useVoiceInteractionDev                 │
│                                         │
│  ┌─ Effect 1: Process transcript ────┐ │
│  │  runVoiceInteraction()            │ │
│  │  → tag commands with stage/module │ │
│  │  → filter by stage order          │ │
│  │  → load into commandQueue         │ │
│  └────────────────────────────────────┘ │
│                                         │
│  ┌─ Effect 2: Process queue ─────────┐ │
│  │  → if same stage: execute batch   │ │
│  │  → if different: transition first │ │
│  └────────────────────────────────────┘ │
│                                         │
│  Returns: { activeModule, commands[],   │
│             message, interactionTick }  │
└─────────────────────────────────────────┘
        │
        ▼
  Component executors (product, customer, payment, post_payment)
```

## Hook Signature

```typescript
useVoiceInteractionDev({
  isEnabled: boolean,           // Voice system on/off
  transcript: string,           // Current speech transcript
  transcriptVersion: number,    // Monotonic version counter
  isTabletLayout: boolean,      // Tablet vs mobile layout
  productNames: string[],       // Product catalog for matching
  discountOptions?: DiscountOption[],
  interactionMode?: 'eager' | 'safety',  // Default: 'eager'
  initialModule?: VoiceTestMode,          // Default: 'product_selection'
  layoutOverride?: LayoutMode,            // Force layout mode
  stageOverride?: StageMode,              // Force stage (tablet modal sync)
  onStageChange?: (nextStage) => void,    // Stage change callback
})
```

## Key Parameters

| Parameter | Purpose |
|---|---|
| `stageOverride` | Forces the hook's stage state — used for tablet modal sync (modal open → post_payment) |
| `layoutOverride` | Overrides layout detection — used by mobile Order Detail to force 'mobile' |
| `onStageChange` | Callback when voice commands cause a stage transition — triggers screen navigation |
| `initialModule` | Starting module — used by Order Detail to lock to 'payment_method' |

## Two-Phase Processing

### Phase 1: Transcript → Command Queue

Each new transcript triggers `runVoiceInteraction()`. In eager mode, resulting commands are:

1. **Tagged** — Each command gets a `targetStage` and `targetModule` via `getIntentModuleAndStage()`
2. **Filtered** — Commands for earlier stages are dropped (e.g., product commands won't execute on post_payment screen). Exception: `stage_navigation` commands always pass through.
3. **Loaded** — Filtered commands go into the `commandQueue` state

### Phase 2: Queue → Execution

The queue is processed sequentially:

- **Same stage** — Commands for the current stage + module are batched and emitted together via `setResult()`, updating `interactionTick`
- **Different stage** — The first command triggers a stage transition via `onStageChange()`, then the queue re-processes on the next render with the new stage

```
Queue: [{stage:main, module:payment}, {stage:main, module:payment}, {stage:post_payment, module:post_payment}]
       ├─ Batch 1: both payment commands executed together
       ├─ Transition to post_payment (onStageChange)
       └─ Batch 2: post_payment command executed
```

## Intent-to-Module Mapping — `getIntentModuleAndStage()`

Maps parsed intents back to their modules and stages:

| Intent | Module | Stage (mobile) | Stage (tablet) |
|---|---|---|---|
| add_product, edit_quantity, change_price, delete_product | product_selection | product_customer | main |
| add_walkin, search_customer, create_customer, ... | customer_selection | product_customer | main |
| change_payment_method, add_discount, finish, ... | payment_method | payment_method | main |
| print_receipt, share_invoice, cancel_transaction | post_payment | post_payment | post_payment |
| stage_navigation | (first visible) | (from slots) | (from slots) |

## Stage Order Filtering

Commands are filtered by stage order to prevent executing commands from previous stages:

```
Mobile:  product_customer → payment_method → post_payment
Tablet:  main → post_payment
```

Commands targeting a stage **before** the current stage are dropped. This prevents:
- Product add commands executing on the payment screen
- Payment method changes executing on the post-payment screen

Exception: `stage_navigation` commands bypass this filter to allow backward navigation.

## State Tracking with Refs

The hook uses refs alongside state for **render-safe** access in effects:

```typescript
const activeModuleRef = useRef(activeModule);   // Stays in sync with state
activeModuleRef.current = activeModule;          // Updated every render

const stageRef = useRef(currentStage);           // Same pattern
stageRef.current = currentStage;
```

This is necessary because `runVoiceInteraction()` is called inside an effect and needs the *current* module/stage values without re-triggering the effect.

## Interaction Tick Pattern

The `interactionTick` is a monotonic counter incremented on each result emission. Downstream effects watch `interactionTick` (not `voiceCommands`) to avoid re-processing the same commands when other dependencies change:

```typescript
// In downstream component:
const processedTickRef = useRef(0);

useEffect(() => {
  if (interactionTick <= processedTickRef.current) return;
  processedTickRef.current = interactionTick;
  // ... execute commands
}, [interactionTick]);
```

## Return Value

```typescript
{
  activeModule: VoiceTestMode,    // Current module (for floating overlay display)
  commands: ParsedVoiceCommand[], // Current batch of commands to execute
  message: string,                // User feedback message
  interactionTick: number,        // Monotonic counter for deduplication
}
```

## Integration Points

- **Consumer**: `TabOrder.tsx` (main POS screen) and `orderDetail/index.tsx` (mobile detail)
- **Feeds**: `runVoiceInteraction()` in `voiceInteraction.ts`
- **Output consumed by**: `applyProductVoiceCommands`, `executeCustomerVoiceCommands`, `executePaymentVoiceCommands`, `pickPostPaymentVoiceAction`
- **Recognition source**: `useContinuousVoiceMode` hook (speech-to-text)
