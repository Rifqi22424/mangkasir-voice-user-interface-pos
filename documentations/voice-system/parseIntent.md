# parseIntent.ts — Product Selection Voice Parser

## Overview

`parseIntent.ts` is the **product_selection module parser** in the voice interaction pipeline. It converts natural-language Indonesian voice input into structured `ParsedVoiceCommand` objects for product-related actions: adding, editing quantity, changing price, and deleting products from the cart.

## Architecture

```
Raw Voice Text
     │
     ▼
┌─────────────────────────────────┐
│  parseIntentStream()            │  ← Entry point (multi-command)
│  ├─ splitByIntentKeywords()     │  Split by action keywords (tambah/hapus/ubah)
│  ├─ parseSegment() per segment  │
│  │   ├─ Product matching        │  Fuzzy match against catalog
│  │   ├─ Quantity extraction     │  Indonesian number parsing
│  │   └─ parseIntentWithProducts │  Single-command parser
│  └─ FlatMap results             │
└─────────────────────────────────┘
     │
     ▼
ParsedVoiceCommand[]  →  voiceDevProductExecutor.ts  →  Redux Cart
```

## Core Types

```typescript
type ParsedVoiceCommand = {
  intent: VoiceIntent;       // 'add_product' | 'edit_quantity' | 'change_price' | 'delete_product' | 'unknown'
  slots: VoiceSlots;         // { product_name?, barcode?, qty?, price? }
  confidence: number;        // 0–1 confidence score
  raw: string;               // Original input text
  normalized: string;        // Normalized text
  suggestions?: string[];    // Fallback suggestions when intent is 'unknown'
};
```

## Supported Intents

| Intent | Trigger Keywords | Required Slots | Example |
|---|---|---|---|
| `add_product` | tambah, nambah, add, masukkan, beli, pesan | `product_name` | "tambah nasi goreng 2" |
| `edit_quantity` | ubah, ganti, edit, rubah | `product_name`, `qty` | "ubah nasi goreng jadi 3" |
| `change_price` | ubah/ganti + harga | `product_name`, `price` | "ubah harga nasi goreng 15000" |
| `delete_product` | hapus, delete, buang, remove | `product_name` | "hapus nasi goreng" |

## Key Parsing Strategies

### 1. Segment Splitting

Multi-command input is split into individual commands using two strategies:

- **`splitByIntentKeywords()`** — Splits at action keywords (`tambah`/`hapus`/`ubah`).  
  _"tambah nasi goreng 2 hapus es teh"_ → `["tambah nasi goreng 2", "hapus es teh"]`

- **`splitByProductQty()`** — Splits at quantity boundaries when no explicit action keyword.  
  _"nasi goreng 2 es teh 1"_ → `["nasi goreng 2", "es teh 1"]`

### 2. Product Name Matching

Products are matched against the catalog using **fuzzy Levenshtein distance**:

```typescript
buildProductCandidates(productNames)  // Normalize all product names
findBestProductMatch(phrase, candidates)  // Find closest match
// Accepts if distance ≤ 25% of phrase length
```

- Matches longest possible phrase first (multi-word products like "nasi goreng special")
- Skips phrases containing numeric tokens (those are quantities, not names)

### 3. Quantity Extraction → `readQtyAt()`

Handles both digit and word-based Indonesian numbers:

| Input | Parsed |
|---|---|
| `3` | 3 |
| `dua` | 2 |
| `dua puluh satu` | 21 |
| `dua dua` | 22 (retail shorthand) |
| `seratus dua puluh tiga` | 123 |
| `seribu lima ratus` | 1500 |
| `selusin` | 12 |

Two quantity placement modes are supported:
- **Qty-first**: "3 nasi goreng" → qty=3
- **Qty-after**: "nasi goreng 3" → qty=3

### 4. Bulk Quantity → `matchAllQtyPattern()`

Handles patterns where one quantity applies to all products:

| Input | Result |
|---|---|
| "nasi goreng es teh semuanya 2" | Both products get qty=2 |
| "semuanya 3 nasi goreng es teh" | Both products get qty=3 |

## Indonesian Number Parser — `parseIndonesianNumberAt()`

The core number parser handles the full Indonesian number system:

```
UNITS:        nol(0) … sembilan(9), sepuluh(10), sebelas(11)
TENS:         dua puluh → 20, tiga puluh satu → 31
-teens:       dua belas → 12, tiga belas → 13
HUNDREDS:     dua ratus lima → 205
THOUSANDS:    dua ribu tiga ratus → 2300
THOUSANDS:    dua puluh ribu → 20000
SHORTHAND:    dua dua → 22, tiga lima → 35
SPECIAL:      seratus(100), seribu(1000), selusin(12)
```

## Confidence Scoring

```typescript
scoreIntent(matchResult, maxDistance, base)
```

- **Boolean match**: returns `base` (typically 0.6–0.8)
- **Distance-based**: `base + (1-base) × (1 - distance/maxDistance)`, clamped to [0, 1]
- Commands below `CONFIDENCE_THRESHOLD` (0.65) are re-evaluated with fallback parsing

## Stream Parsing Flow

```
parseIntentStream("tambah nasi goreng 3 ubah es teh jadi 2")
    │
    ├─ splitByIntentKeywords → ["tambah nasi goreng 3", "ubah es teh jadi 2"]
    │
    ├─ Segment 1: "tambah nasi goreng 3"
    │   ├─ hasAdd = true
    │   ├─ extractAddCommandsByProductsWithQty()
    │   │   ├─ match "nasi goreng" in catalog (fuzzy)
    │   │   └─ readQtyAt("3") → 3
    │   └─ → { intent: 'add_product', slots: { product_name: 'Nasi Goreng', qty: 3 } }
    │
    ├─ Segment 2: "ubah es teh jadi 2"
    │   ├─ hasChange = true
    │   ├─ parseIntentWithProducts()
    │   │   ├─ match "es teh" in catalog
    │   │   └─ readQty → 2
    │   └─ → { intent: 'edit_quantity', slots: { product_name: 'Es Teh', qty: 2 } }
    │
    └─ → [command1, command2]
```

## Fallback Behavior

When no intent is confidently matched, the parser returns `'unknown'` with `VOICE_FALLBACK_SUGGESTIONS` — a list of example phrases to guide the user toward valid commands.

## Integration Points

- **Called by**: `runVoiceInteraction()` → `parseCommandsForModes()` in `voiceInteraction.ts`
- **Feeds into**: `applyProductVoiceCommands()` in `voiceDevProductExecutor.ts` — which modifies the Redux cart state
- **Depends on**: `VOICE_SYNONYMS` from `contants/voice.ts` for action keyword lists
- **Depends on**: `normalizeVoiceText()` for input normalization
- **Depends on**: `extractSlotsForProduct()` / `extractPriceSlot()` from `extractSlots.ts`
