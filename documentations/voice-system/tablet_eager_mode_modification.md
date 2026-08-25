# Voice Interaction System — Tablet View, Eager Mode

## Table of Contents

1. [Introduction](#1-introduction)
2. [System Architecture](#2-system-architecture)
3. [System Flow](#3-system-flow)
4. [Module Documentation](#4-module-documentation)
   - 4.1 [Main Module](#41-main-module)
     - 4.1.1 [Module: product_selection](#411-module-product_selection)
     - 4.1.2 [Module: customer_selection](#412-module-customer_selection)
     - 4.1.3 [Module: payment_method](#413-module-payment_method)
   - 4.2 [Post Payment Module](#42-post-payment-module)
5. [Intent Reference](#5-intent-reference)
6. [State Transitions](#6-state-transitions)
7. [Notes and Limitations](#7-notes-and-limitations)

---

## 1. Introduction

This document is the primary technical reference for the voice interaction system as implemented in the **Tablet View with Eager Mode** configuration. It is written to serve as a self-contained specification for thesis research and is intended to be read independently, without reference to any other documentation in this repository.

The voice interaction system enables cashiers to operate a point-of-sale (POS) application entirely through spoken Bahasa Indonesia commands. Users can add products to a cart, manage customer tabs, configure payment methods, and complete post-payment actions — all without touching the screen.

**Scope of this document:**

- **Device type:** Tablet (side-by-side layout)
- **Interaction mode:** Eager Mode (automatic intent classification)

All descriptions, flow diagrams, and intent specifications in this document apply exclusively to this configuration. Mobile layout and Safety Mode are outside the scope of this thesis and are not covered here.

---

## 2. System Architecture

The voice system consists of four layers that work together from speech input to application state update:

```
┌─────────────────────────────────────────────────────────────────┐
│  1. INPUT LAYER                                                 │
│     VoiceFloatingOverlay                                        │
│     "Mangkasir" → activates voice mode                         │
│     "Matikan"   → deactivates voice mode                       │
└───────────────────────────────┬─────────────────────────────────┘
                                │ transcript
┌───────────────────────────────▼─────────────────────────────────┐
│  2. RECOGNITION LAYER                                           │
│     useContinuousVoiceMode                                      │
│     Always-listening loop; increments speechVersion per result  │
└───────────────────────────────┬─────────────────────────────────┘
                                │ transcript + version
┌───────────────────────────────▼─────────────────────────────────┐
│  3. ORCHESTRATION LAYER                                         │
│     useVoiceInteractionDev  →  runVoiceInteraction()            │
│     Routes transcript to the correct module parser;             │
│     manages stage transitions and command queuing               │
└──────┬─────────────────┬──────────────────┬─────────────────────┘
       │ product_selection│ customer_selection│ payment_method / post_payment
┌──────▼──────┐  ┌────────▼────────┐  ┌─────▼──────────────────────┐
│parseIntent  │  │parseCustomer    │  │parsePaymentMethod /         │
│.ts          │  │Selection.ts     │  │parsePostPayment.ts          │
└──────┬──────┘  └────────┬────────┘  └─────┬──────────────────────┘
       │                  │                  │
┌──────▼──────────────────▼──────────────────▼─────────────────────┐
│  4. EXECUTION LAYER                                              │
│     voiceDevProductExecutor  →  Redux Cart                      │
│     voiceDevCustomerExecutor →  Customer Tabs                   │
│     voiceDevPaymentExecutor  →  Payment State (TabletOrder)     │
└──────────────────────────────────────────────────────────────────┘
```

### Key Design Principles

**Voice activation and deactivation.** Voice Mode is activated by saying **"Mangkasir"** and deactivated by saying **"Matikan"**. No physical button press is required.

**Always-listening loop.** Once activated, the speech recognizer restarts automatically after each recognized utterance with a 160 ms debounce, creating a continuous listening experience until the user says "Matikan".

**Text normalization.** All voice input is normalized before parsing:
- Converted to lowercase
- Punctuation stripped
- Whitespace collapsed

**Eager Mode classification.** In Eager Mode, the system automatically classifies each segment of an utterance to the most appropriate module without the user explicitly switching modules. Input can also be split across multiple intents in a single utterance using delimiter words (`, `, `lalu`, `kemudian`, `dan`, `terus`).

**Interaction tick.** Each successfully parsed utterance increments a monotonic counter (`interactionTick`). Downstream executors watch this counter rather than the raw commands array, ensuring each command batch is processed exactly once regardless of re-renders.

---

## 3. System Flow

In the Tablet View, the application is organized into two stages:

```
┌────────────────────────────────────────────────┐
│                  MAIN STAGE                    │
│                                                │
│  ┌──────────────┐  ┌──────────────┐            │
│  │  Product     │  │  Customer    │            │
│  │  Selection   │  │  Selection   │            │
│  └──────────────┘  └──────────────┘            │
│  ┌──────────────────────────────────┐          │
│  │         Payment Method           │          │
│  └──────────────────────────────────┘          │
└────────────────────────┬───────────────────────┘
                         │ "selesai" / "selesaikan"
                         ▼
┌────────────────────────────────────────────────┐
│               POST PAYMENT STAGE               │
│                                                │
│         Receipt · Cancel · Finish              │
└────────────────────────┬───────────────────────┘
                         │ "kembali" / "selesai" (finish)
                         ▼
                    [back to Main]
```

### Transaction Walkthrough

The following describes a complete transaction from start to finish using voice commands:

1. **Cashier activates voice mode** by saying **"Mangkasir"**. The system enters the `main` stage with `product_selection` as the default active module.

2. **Product entry.** The cashier speaks product names and quantities. Eager Mode automatically routes the utterance to the `product_selection` parser. Multiple products can be added in a single utterance.

   > *Example:* `"tambah nasi goreng 2 lalu es teh 1"`

3. **Customer management.** The cashier speaks a customer-related command at any point during the main stage. Eager Mode detects the customer keyword and automatically routes to `customer_selection`.

   > *Example:* `"cari pelanggan budi"` or `"tambah tamu"`

4. **Payment configuration.** The cashier speaks payment-related commands, which are automatically routed to `payment_method`.

   > *Example:* `"bayar qris"` or `"diskon lebaran"`

5. **Stage transition to post_payment.** The cashier says the completion phrase to advance to the receipt screen.

   > *Example:* `"selesai"` or `"selesaikan"`

6. **Post-payment actions.** On the receipt screen, the cashier can print, share, or cancel the transaction.

   > *Example:* `"cetak struk"` or `"kirim wa"`

7. **Return to main.** The cashier says `"selesai"` (finish) or `"kembali"` to return to the main screen and begin a new transaction.

---

## 4. Module Documentation

In the Tablet View, the application has two stage-level modules: **Main** and **Post Payment**. The Main module contains three parsers that are all active simultaneously in Eager Mode.

---

### 4.1 Main Module

**Stage identifier:** `main`

**Purpose.** The Main module covers the entire order-creation phase of a transaction. It is the default state when a transaction is started.

**Responsibilities.**
- Accepting product additions and cart modifications via voice
- Managing customer tabs (creation, selection, editing, deletion)
- Configuring payment details (method, discount, amount, date)

**Screen layout.** On the tablet, all three modules correspond to UI components displayed simultaneously on a single screen. The voice system selects the appropriate parser automatically based on the content of the utterance.

**Active modules (all active in parallel):**

| Module | Parser File | Primary Domain |
|---|---|---|
| `product_selection` | `parseIntent.ts` | Cart management |
| `customer_selection` | `parseCustomerSelection.ts` | Customer/tab management |
| `payment_method` | `parsePaymentMethod.ts` | Payment configuration |

**Eager Mode routing.** The system classifies each segment of voice input by scanning for domain-specific keywords:

| Token category | Representative keywords | Routes to |
|---|---|---|
| Product action | `tambah`, `hapus`, `ubah`, `ganti` + product name | `product_selection` |
| Customer action | `pelanggan`, `cari`, `tamu`, `tab`, `walkin` | `customer_selection` |
| Payment action | `qris`, `transfer`, `cash`, `diskon`, `bayar` | `payment_method` |

**Transition to Post Payment.** Speaking one of the following phrases (as a standalone short utterance) advances the system to the `post_payment` stage:

| Phrase | Notes |
|---|---|
| `"selesai"` | Primary completion phrase |
| `"selesaikan"` | Alternative completion phrase |

These phrases are detected using strict matching — the entire normalized input must consist of only the trigger word with optional short prefix/suffix. Longer utterances containing `"selesai"` embedded inside product commands (e.g., `"bayar nasi goreng selesai"`) are not treated as stage navigation.

---

#### 4.1.1 Module: `product_selection`

**Purpose.** Handles all commands related to adding, modifying, and removing products from the shopping cart.

**Responsibilities.**
- Adding a product with a specified quantity
- Editing the quantity of an existing cart item
- Removing a product from the cart

**Parser:** `src/utils/parseIntent.ts`  
**Executor:** `src/utils/voiceDevProductExecutor.ts`  
**Target state:** Redux Cart

**Available Intents:**

| Intent | Trigger Keywords | Required Slots | Confirmation Required |
|---|---|---|---|
| `add_product` | `tambah`, `nambah`, `add`, `masukkan`, `tambahin`, `beli`, `pesan` | `product_name` | No |
| `edit_quantity` | `ubah`, `ganti`, `edit`, `rubah`, `genti` + `jumlah`/`jadi` | `product_name`, `qty` | No |
| `delete_product` | `hapus`, `delete`, `buang`, `remove`, `apus` | `product_name` | Yes |

**Product name matching.** The parser resolves a spoken product name against the product catalog using three strategies in priority order:

1. **Exact match** — normalized spoken name equals normalized catalog name
2. **Partial/contains match** — one name contains the other as a substring
3. **Fuzzy match** — Levenshtein distance within 25% of the phrase length

**Quantity parsing.** The parser resolves quantities from both Indonesian number words and digits:

| Spoken input | Parsed value |
|---|---|
| `"2"` | 2 |
| `"dua"` | 2 |
| `"dua puluh satu"` | 21 |
| `"dua dua"` (retail shorthand) | 22 |
| `"selusin"` | 12 |
| `"seribu lima ratus"` | 1500 |

If no quantity is spoken, the default is `1`.

**Multi-product utterances.** In Eager Mode, the parser handles compound utterances by splitting on intent keywords and delimiter words:

> `"tambah nasi goreng 2 lalu tambah es teh 1"`  
> → `[add_product(nasi goreng, qty=2), add_product(es teh, qty=1)]`

The parser also handles "quantity-first" word order common in spoken Indonesian:

> `"dua nasi goreng"` → `add_product(nasi goreng, qty=2)`

**Command execution logic:**

- `add_product`: If the product is already in the cart, increments its quantity. Otherwise, appends a new cart item.
- `edit_quantity`: Sets the product's quantity to the specified value. If the new quantity is ≤ 0, the product is removed.
- `delete_product`: Removes the product from the cart (requires confirmation).

**Confidence threshold.** Commands with a confidence score below `0.65` are treated as `unknown` and no action is taken. Fallback suggestions are surfaced in the floating overlay UI.

**Input/Output summary:**

| | Detail |
|---|---|
| **Input** | Normalized voice transcript + product catalog |
| **Output** | `ParsedVoiceCommand[]` with intent, slots (`product_name`, `qty`), confidence |
| **Side effect** | Redux cart state update via `applyProductVoiceCommands()` |

---

#### 4.1.2 Module: `customer_selection`

**Purpose.** Handles all commands related to managing customer tabs — creating, searching, editing, upgrading, and deleting tabs.

**Responsibilities.**
- Selecting an existing customer
- Adding walk-in (guest) tabs
- Creating new named customers with optional phone/address
- Renaming customer tabs
- Upgrading a walk-in tab to a named customer
- Deleting a customer tab

**Parser:** `src/utils/parseCustomerSelection.ts`  
**Executor:** `src/utils/voiceDevCustomerExecutor.ts`  
**Target state:** Customer Tabs

**Available Intents:**

| Intent | Trigger Keywords | Required Slots | Confirmation Required |
|---|---|---|---|
| `search_customer` | `cari`, `pilih`, `search`, `select` | `name` | No |
| `add_walkin` | `tamu`, `walkin`, `cepat`, `guest` | — | No |
| `create_customer` | `buat pelanggan`, `tambah pelanggan baru` | `name` (optional) | No |
| `edit_customer` | `ubah pelanggan`, `ganti nama` | `current_name`, `new_name` | No |
| `upgrade_walkin` | `upgrade tamu`, `jadikan pelanggan`, `jadi` | `name` | No |
| `delete_tab` | `hapus tab`, `tutup transaksi` | `name` | No |

**Name extraction.** The parser extracts customer names by:
1. Identifying intent-boundary keywords in the token stream
2. Removing stopwords (e.g., `"pelanggan"`, `"baru"`, `"tab"`, `"nama"`)
3. Treating the remaining tokens as the candidate name

> `"cari pelanggan budi santoso"` → `search_customer(name: "budi santoso")`

**Customer matching.** The executor resolves spoken names against the active tab list using three strategies in priority order:

1. **Exact normalized match** — the spoken name equals the stored tab name after normalization
2. **Partial/contains match** — one name contains the other as a substring
3. **Fuzzy match (Levenshtein distance)** — the closest stored name within an edit-distance tolerance is selected, allowing the system to tolerate minor Speech-to-Text recognition errors (e.g., `"budi"` matching `"bodi"`)

If no match is found in active tabs, the system falls back to searching the full customer database (`allCustomers`) using the same three strategies.

**Phone and address extraction.** When creating a customer, the parser extracts additional fields:

| Field | Marker words | Example |
|---|---|---|
| Phone | `nomor`, `no`, `hp`, `telepon`, `wa` | `"no 08123456789"` |
| Address | `alamat` | `"alamat jalan merdeka 12"` |

**Walk-in detection.** Walk-in tabs are identified by keywords: `"tamu"`, `"walkin"`, `"walk in"`, `"cepat"`, `"guest"`.

**Upgrade detection.** Upgrading a walk-in to a named customer is detected by combining walk-in keywords with `"jadi"` or `"menjadi"`:

> `"upgrade tamu jadi budi"` → `upgrade_walkin(name: "budi")`

**Command execution logic:**

- `search_customer`: Searches active tabs first, then `allCustomers`. Selects the customer if found; shows a toast notification if not found.
- `add_walkin`: Calls `addWalkIn()` directly, creating a new anonymous tab.
- `create_customer`: Sets name, phone, and address on the tab, then calls `addCustomerDirectly()`. If no name is provided, opens the Add Customer modal.
- `edit_customer`: Renames the specified tab using `handleEditName()`.
- `upgrade_walkin`: Converts the current walk-in tab to a named customer.
- `delete_tab`: Finds the tab by name and calls `removeTab(id)`.

**Error handling:**

| Scenario | Behavior |
|---|---|
| Customer name not found | Toast: `"Customer not found: {name}"` |
| `create_customer` without a name | Opens the Add Customer modal |
| Delete a non-existent tab | No-op |

**Input/Output summary:**

| | Detail |
|---|---|
| **Input** | Normalized voice transcript + active tab list + full customer database |
| **Output** | `ParsedVoiceCommand[]` with intent and slots (`name`, `phone`, `address`) |
| **Side effect** | Customer tab state update via `executeCustomerVoiceCommands()` |

---

#### 4.1.3 Module: `payment_method`

**Purpose.** Handles all commands related to configuring payment before completing the transaction — selecting a payment method, applying or removing discounts, overriding amounts, and setting the transaction date.

**Responsibilities.**
- Switching between cash, QRIS, and transfer payment methods
- Applying a configured discount preset already defined in the POS system
- Removing an active discount
- Overriding the final total amount
- Setting the amount tendered (pay field)
- Clearing all cart items
- Changing the transaction date

**Parser:** `src/utils/parsePaymentMethod.ts`  
**Executor:** `src/utils/voiceDevPaymentExecutor.ts`  
**Target state:** Payment state (`TabletOrder`)

**Available Intents:**

| Intent | Trigger Keywords | Required Slots | Confirmation Required |
|---|---|---|---|
| `change_payment_method` | `cash`, `qris`, `transfer` | `method` | No |
| `add_discount` | `diskon`, `potongan` | `discount_id` | No |
| `remove_discount` | `hapus diskon`, `hapus potongan` | — | No |
| `change_total_payment` | `total jadi`, `total` | `amount` | No |
| `add_nominal_payment` | `bayar`, `dibayar` | `amount` | No |
| `clear_cart` | `kosongkan keranjang`, `hapus semua` | — | Yes |
| `change_tx_date` | `tanggal`, `tanggal transaksi` | `date` | No |

**Payment method recognition.** The parser detects payment methods using two strategies applied in priority order:

1. **Exact match** — the spoken method name exactly matches an existing payment method name in the POS system after text normalization.
2. **Levenshtein distance (fuzzy match)** — if no exact match is found, the system selects the payment method whose name is closest to the spoken input by edit distance. This corrects minor Speech-to-Text recognition errors (e.g., `"qyuris"` resolving to `qris`).

**Discount selection.** The `add_discount` intent selects a discount preset that has already been configured in the POS system. The user specifies a discount by speaking its label; the parser matches the spoken label against the available presets using partial and exact string matching (e.g., `"diskon lebaran"` → finds the preset whose label contains `"lebaran"`). Users cannot create new discounts or specify arbitrary amounts through voice commands.

**Total override.** `change_total_payment` allows the cashier to directly specify the desired total, from which the system back-calculates the required nominal discount:

> `"total jadi 50000"` → `nominalDiscount = currentTotal - 50000`

**Transaction date parsing.** The parser accepts multiple date formats:

| Input | Interpretation |
|---|---|
| `"hari ini"` | Today's date |
| `"kemarin"` | Yesterday |
| `"besok"` | Tomorrow |
| `"15-06"` | 15 June (current year) |
| `"15-06-2026"` | 15 June 2026 |

**Indonesian number parsing.** All monetary amounts are resolved using the full Indonesian number word parser (e.g., `"lima puluh ribu"` → 50000).

**Command execution logic:**

- `change_payment_method`: Resolves the spoken method name using exact match and Levenshtein distance fuzzy matching to its ID (`cash=1`, `qris=2`, `transfer=3`) and calls `setSelectedPaymentMethod(id)`.
- `add_discount`: Matches the spoken label against configured presets and calls `setSelectedDiscount(id)`.
- `remove_discount`: Clears the selected discount preset.
- `change_total_payment`: Computes and sets the nominal discount to produce the desired total.
- `add_nominal_payment`: Sets the payment amount input field.
- `clear_cart`: Calls `handleClearCart()` (requires confirmation).
- `change_tx_date`: Parses the date and calls `setTransactionDate(date)`.

**Input/Output summary:**

| | Detail |
|---|---|
| **Input** | Normalized voice transcript + available discount presets + current total amount |
| **Output** | `ParsedVoiceCommand[]` with intent and slots (`method`, `discount_id`, `amount`, `date`) |
| **Side effect** | Payment state updates via `executePaymentVoiceCommands()` in `TabletOrder.tsx` |

---

### 4.2 Post Payment Module

**Stage identifier:** `post_payment`

**Purpose.** The Post Payment module handles actions that occur after a transaction is confirmed — printing receipts, sharing them via WhatsApp, canceling the transaction, and returning to the main screen.

**Responsibilities.**
- Printing the transaction receipt
- Sharing the receipt via the native share sheet (WhatsApp, etc.)
- Canceling the transaction (with mandatory confirmation)
- Setting the payment amount from the receipt screen
- Finishing the post-payment flow and returning to Main

**Parser:** `src/utils/parsePostPayment.ts`  
**Executor:** Handled inline in the screen component (`DetailInvoiceTablet`); `voiceDevPaymentExecutor.ts` for `add_nominal_payment`

**Available Intents:**

| Intent | Trigger Keywords | Required Slots | Confirmation Required |
|---|---|---|---|
| `print_receipt` | `cetak`, `print`, `struk`, `receipt` | — | No |
| `share_receipt` | `kirim`, `share`, `wa`, `whatsapp`, `bagikan` | — | No |
| `cancel_transaction` | `batal`, `batalkan`, `cancel`, `retur`, `refund` | `reason` (optional) | Yes |
| `finish` | `selesai`, `finish`, `done`, `ok` | — | No |
| `add_nominal_payment` | `bayar`, `dibayar`, `nominal`, `total`, `jumlah` | `amount` | No |

**Intent priority.** The parser checks intents in a fixed priority order to resolve ambiguous utterances:

```
cancel_transaction  →  share_receipt  →  print_receipt  →  finish
```

This prevents, for example, `"kirim struk"` from matching `print_receipt` before `share_receipt`.

**Cancel reason extraction.** When canceling, the parser extracts an optional reason following reason marker words:

| Marker words | Example | Extracted reason |
|---|---|---|
| `karena`, `karna`, `alasan`, `sebab` | `"batal karena salah pesan"` | `"salah pesan"` |

**Command execution logic:**

- `finish`: Closes the invoice panel and returns the UI to the `main` stage. Resets all transaction state.
- `cancel_transaction`: Shows a mandatory confirmation dialog. If confirmed, calls the cancellation API, resets cart and payment state, and returns to `main`. The optional reason is passed to the API.
- `print_receipt`: Generates the invoice content and invokes the platform print API.
- `share_receipt`: Generates the invoice content and opens the native share sheet.
- `add_nominal_payment`: Sets the payment amount field (same executor as in `payment_method`).

**Return to Main.** The following phrases return the system to the `main` stage from `post_payment`:

| Phrase | Mechanism |
|---|---|
| `"selesai"` | `finish` intent — completes the flow |
| `"kembali"` | Stage navigation back phrase |

**Input/Output summary:**

| | Detail |
|---|---|
| **Input** | Normalized voice transcript |
| **Output** | `ParsedVoiceCommand[]` with intent and optional slots (`reason`, `amount`) |
| **Side effect** | UI navigation, print/share API calls, transaction cancellation API |

---

## 5. Intent Reference

This section provides a complete reference for every intent available in the Tablet + Eager Mode configuration. Intents are grouped by the stage in which they are active.

---

### Stage: `main`

#### `add_product`

| Field | Detail |
|---|---|
| **Intent name** | `add_product` |
| **Description** | Adds a product to the shopping cart, or increments its quantity if it is already present. |
| **Example utterances** | `"tambah nasi goreng 2"`, `"nambah es teh"`, `"masukkan ayam goreng 3"`, `"dua baso"` |
| **Expected action** | Appends the product to the cart with the specified quantity (default 1), or increments an existing cart item's quantity. |
| **Expected response** | Cart is updated; updated item quantity is reflected in the UI. |
| **Slots** | `product_name` (required), `qty` (optional, default 1) |

---

#### `edit_quantity`

| Field | Detail |
|---|---|
| **Intent name** | `edit_quantity` |
| **Description** | Changes the quantity of a product already in the cart to a new value. |
| **Example utterances** | `"ubah jumlah nasi goreng jadi 3"`, `"ganti es teh 5"`, `"edit ayam goreng 1"` |
| **Expected action** | Sets the cart item's quantity to the spoken value. If quantity ≤ 0, the item is removed. |
| **Expected response** | Cart item quantity is updated. |
| **Slots** | `product_name` (required), `qty` (required) |

---

#### `delete_product`

| Field | Detail |
|---|---|
| **Intent name** | `delete_product` |
| **Description** | Removes a product from the cart. Requires explicit user confirmation before execution. |
| **Example utterances** | `"hapus nasi goreng"`, `"buang es teh"`, `"delete ayam goreng"` |
| **Expected action** | Removes the cart item after confirmation. |
| **Expected response** | Confirmation dialog is shown; item is removed if confirmed. |
| **Slots** | `product_name` (required) |
| **Note** | Confirmation required. |

---

#### `search_customer`

| Field | Detail |
|---|---|
| **Intent name** | `search_customer` |
| **Description** | Selects an existing customer by name. The system first searches active tabs, then the full customer database. |
| **Example utterances** | `"cari pelanggan budi"`, `"pilih budi santoso"`, `"search customer andi"` |
| **Expected action** | Selects the matching customer tab, or imports the customer from the database if not already open. |
| **Expected response** | The customer tab becomes active. Toast notification if not found. |
| **Slots** | `name` (required) |

---

#### `add_walkin`

| Field | Detail |
|---|---|
| **Intent name** | `add_walkin` |
| **Description** | Creates a new anonymous walk-in (guest) customer tab. |
| **Example utterances** | `"tambah tamu"`, `"tamu cepat"`, `"walkin"`, `"guest"` |
| **Expected action** | Opens a new tab with an auto-generated guest label. |
| **Expected response** | A new anonymous tab appears in the tab list. |
| **Slots** | — |

---

#### `create_customer`

| Field | Detail |
|---|---|
| **Intent name** | `create_customer` |
| **Description** | Creates a new named customer. Optionally accepts a phone number and address. If no name is provided, opens the Add Customer modal. |
| **Example utterances** | `"buat pelanggan budi"`, `"tambah pelanggan baru andi no 08123456"`, `"buat pelanggan sari alamat jalan merdeka"` |
| **Expected action** | Creates a new customer tab with the specified name, phone, and address; persists the customer to the database. |
| **Expected response** | New named customer tab is created and selected. |
| **Slots** | `name` (optional), `phone` (optional), `address` (optional) |

---

#### `edit_customer`

| Field | Detail |
|---|---|
| **Intent name** | `edit_customer` |
| **Description** | Renames an existing customer tab. |
| **Example utterances** | `"ubah pelanggan budi jadi andi"`, `"ganti nama budi menjadi andi"` |
| **Expected action** | Renames the specified customer tab. |
| **Expected response** | Tab label is updated to the new name. |
| **Slots** | `current_name` (required), `new_name` (required) |

---

#### `upgrade_walkin`

| Field | Detail |
|---|---|
| **Intent name** | `upgrade_walkin` |
| **Description** | Converts the current walk-in (anonymous) tab to a named customer. |
| **Example utterances** | `"upgrade tamu jadi budi"`, `"jadikan pelanggan andi"` |
| **Expected action** | Assigns a name and customer profile to the current anonymous tab. |
| **Expected response** | Tab is updated from guest to named customer. |
| **Slots** | `name` (required) |

---

#### `delete_tab`

| Field | Detail |
|---|---|
| **Intent name** | `delete_tab` |
| **Description** | Closes and removes a customer tab from the active session. |
| **Example utterances** | `"hapus tab budi"`, `"tutup transaksi andi"` |
| **Expected action** | Removes the specified tab. |
| **Expected response** | Tab is removed from the tab list. No action if the tab is not found. |
| **Slots** | `name` (required) |

---

#### `change_payment_method`

| Field | Detail |
|---|---|
| **Intent name** | `change_payment_method` |
| **Description** | Switches the active payment method for the current transaction. |
| **Example utterances** | `"bayar cash"`, `"ganti ke qris"`, `"transfer"`, `"bayar qyuris"` (fuzzy match → qris) |
| **Expected action** | Sets the payment method to the closest matching method name via exact or Levenshtein distance matching. |
| **Expected response** | Payment method selector updates to the chosen option. |
| **Slots** | `method` (required) |

---

#### `add_discount`

| Field | Detail |
|---|---|
| **Intent name** | `add_discount` |
| **Description** | Selects a discount preset that has already been configured in the POS system. The user speaks the discount's label and the system matches it to the closest existing preset. Custom discount amounts cannot be specified through voice commands. |
| **Example utterances** | `"pakai diskon lebaran"`, `"diskon ramadan"`, `"potongan member"` |
| **Expected action** | Matches the spoken label against configured discount presets and activates the matching one. |
| **Expected response** | The discount preset is applied; the discounted total is displayed. |
| **Slots** | `discount_id` (required — resolved from spoken label) |

---

#### `remove_discount`

| Field | Detail |
|---|---|
| **Intent name** | `remove_discount` |
| **Description** | Removes the currently active discount preset from the transaction. |
| **Example utterances** | `"hapus diskon"`, `"hapus potongan"` |
| **Expected action** | Clears the selected discount preset. |
| **Expected response** | Discount is removed; total returns to its original amount. |
| **Slots** | — |

---

#### `change_total_payment`

| Field | Detail |
|---|---|
| **Intent name** | `change_total_payment` |
| **Description** | Overrides the transaction total to a specified amount by back-calculating the required nominal discount. |
| **Example utterances** | `"total jadi 50000"`, `"total 75000"` |
| **Expected action** | Computes `nominalDiscount = currentTotal - spokenAmount` and applies it, clearing any percentage discount. |
| **Expected response** | Total amount updates to the specified value; nominal discount is reflected. |
| **Slots** | `amount` (required) |

---

#### `add_nominal_payment` *(in Main stage)*

| Field | Detail |
|---|---|
| **Intent name** | `add_nominal_payment` |
| **Description** | Sets the payment amount tendered by the customer (the "pay" input field). Available in both the `main` and `post_payment` stages. |
| **Example utterances** | `"bayar 100000"`, `"dibayar lima puluh ribu"` |
| **Expected action** | Sets the payment input field to the specified amount. |
| **Expected response** | Change amount is recalculated and displayed. |
| **Slots** | `amount` (required) |

---

#### `clear_cart`

| Field | Detail |
|---|---|
| **Intent name** | `clear_cart` |
| **Description** | Removes all items from the shopping cart. Requires explicit user confirmation. |
| **Example utterances** | `"kosongkan keranjang"`, `"hapus semua produk"` |
| **Expected action** | Clears the entire cart after confirmation. |
| **Expected response** | Confirmation dialog is shown; cart is emptied if confirmed. |
| **Slots** | — |
| **Note** | Confirmation required. |

---

#### `change_tx_date`

| Field | Detail |
|---|---|
| **Intent name** | `change_tx_date` |
| **Description** | Changes the recorded transaction date. Supports relative dates and explicit DD-MM-YYYY format. |
| **Example utterances** | `"tanggal transaksi 15-06-2026"`, `"tanggal kemarin"`, `"transaksi hari ini"` |
| **Expected action** | Sets the transaction date to the parsed value. |
| **Expected response** | Transaction date field updates. |
| **Slots** | `date` (required) |

---

### Stage: `post_payment`

#### `print_receipt`

| Field | Detail |
|---|---|
| **Intent name** | `print_receipt` |
| **Description** | Prints the transaction receipt to a connected printer. |
| **Example utterances** | `"cetak struk"`, `"print receipt"`, `"struk"` |
| **Expected action** | Generates the invoice content and invokes the platform print API. |
| **Expected response** | Print dialog appears or print job is sent. |
| **Slots** | — |

---

#### `share_receipt`

| Field | Detail |
|---|---|
| **Intent name** | `share_receipt` |
| **Description** | Shares the transaction receipt via the native share sheet (WhatsApp, email, etc.). |
| **Example utterances** | `"kirim struk"`, `"kirim ke wa"`, `"share receipt"`, `"bagikan struk"` |
| **Expected action** | Generates the invoice content and opens the native share sheet. |
| **Expected response** | Share sheet appears with receipt content. |
| **Slots** | — |

---

#### `cancel_transaction`

| Field | Detail |
|---|---|
| **Intent name** | `cancel_transaction` |
| **Description** | Cancels the completed transaction. An optional cancellation reason can be provided. Requires mandatory confirmation to prevent accidental execution. |
| **Example utterances** | `"batal transaksi"`, `"batalkan"`, `"cancel"`, `"batal karena double order"` |
| **Expected action** | Shows a confirmation dialog. If confirmed, calls the cancellation API and returns to `main`. |
| **Expected response** | Confirmation dialog is shown; transaction is voided and the screen returns to `main` if confirmed. |
| **Slots** | `reason` (optional) |
| **Note** | Confirmation required. |
| **Next state** | `main` (after confirmed cancellation) |

---

#### `finish`

| Field | Detail |
|---|---|
| **Intent name** | `finish` |
| **Description** | Completes the post-payment flow, closes the receipt panel, and returns the system to the `main` stage for the next transaction. |
| **Example utterances** | `"selesai"`, `"finish"`, `"done"`, `"ok"` |
| **Expected action** | Closes the invoice modal/panel and resets to the main screen. |
| **Expected response** | The screen returns to the `main` stage, ready for a new transaction. |
| **Slots** | — |
| **Next state** | `main` |

---

#### `add_nominal_payment` *(in Post Payment stage)*

| Field | Detail |
|---|---|
| **Intent name** | `add_nominal_payment` |
| **Description** | Sets the payment amount tendered. Available in both `main` and `post_payment` stages to allow late payment amount adjustments on the receipt screen. |
| **Example utterances** | `"bayar 100000"`, `"nominal 50000"`, `"dibayar dua ratus ribu"` |
| **Expected action** | Sets the payment amount field. |
| **Expected response** | Change amount is updated on the receipt. |
| **Slots** | `amount` (required) |

---

## 6. State Transitions

The Tablet + Eager Mode voice system operates as a two-state machine at the stage level, with internal module switching handled automatically within the `main` stage.

### Stage-Level State Machine

```
                        ┌──────────────┐
                        │ Application  │
                        │   Launch     │
                        └──────┬───────┘
                               │
                               ▼
                  ┌────────────────────────┐
          ┌──────▶│    STAGE: main         │◀──────┐
          │       │                        │       │
          │       │  Active modules:        │       │
          │       │  • product_selection   │       │
          │       │  • customer_selection  │       │
          │       │  • payment_method      │       │
          │       └──────────┬─────────────┘       │
          │                  │                     │
          │  "kembali"       │ "selesai"            │
          │  "selesai"       │ "selesaikan"         │
          │  (finish)        ▼                     │
          │       ┌────────────────────────┐       │
          └───────│  STAGE: post_payment   │       │
                  │                        │       │
                  │  Active module:        │       │
                  │  • post_payment        │───────┘
                  └────────────────────────┘
                       (finish / kembali)
```

### Module Switching within `main`

Within the `main` stage, Eager Mode automatically routes each utterance (or utterance segment) to the correct module. There is no explicit user action required to switch between modules:

```
Utterance: "tambah nasi goreng 2 lalu bayar qris"
                │                        │
                ▼                        ▼
       product_selection          payment_method
       add_product(nasi goreng, qty=2)   change_payment_method(qris)
```

The routing decision is made by the `classifySegment()` function in `voiceInteraction.ts`, which scores each segment against keyword lists for each domain. The domain with the highest score wins.

### Stage Transition Trigger Phrases

Stage transitions are detected using strict phrase matching. The normalized utterance must consist only of the trigger phrase with at most minimal surrounding context words. Trigger phrases embedded in longer commands (e.g., `"bayar nasi goreng selesai"`) do not trigger a stage change.

| Current stage | Trigger phrase | Target stage |
|---|---|---|
| `main` | `"selesai"` | `post_payment` |
| `main` | `"selesaikan"` | `post_payment` |
| `post_payment` | `"kembali"` | `main` |
| `post_payment` | `"selesai"` (finish intent) | `main` |

### Command Queuing and Sequential Execution

When a single utterance produces commands across multiple stages (e.g., product commands followed by a stage transition phrase), the system processes them in order using a command queue:

1. Commands targeting the current stage are batched and executed immediately.
2. A stage transition is triggered after the current-stage commands complete.
3. Commands targeting the next stage are then executed after the transition.

This ensures multi-intent utterances execute in the correct order without race conditions.

### Confirmation-Required Intents

Three intents in this configuration require user confirmation before execution. The voice system recognizes the intent and raises a confirmation dialog; the action is only performed if the user explicitly confirms:

| Intent | Module | Risk |
|---|---|---|
| `delete_product` | product_selection | Irreversible item removal |
| `clear_cart` | payment_method | Clears all cart items |
| `cancel_transaction` | post_payment | Voids a completed transaction |

---

## 7. Notes and Limitations

### Configuration Scope

This documentation and the implementation it describes apply **exclusively** to the following configuration:

| Parameter | Value |
|---|---|
| Device type | **Tablet** |
| Interaction mode | **Eager Mode** |

### Out-of-Scope Configurations

The following configurations exist in the codebase but are outside the scope of this thesis and are not described in this document:

- **Mobile layout** — A three-stage sequential flow (`product_customer` → `payment_method` → `post_payment`) on a single-panel screen.
- **Safety Mode** — An alternative interaction mode in which the user must explicitly say a module-switching phrase (e.g., `"mode pembayaran"`) before speaking commands in that domain. Eager Mode is used exclusively in this thesis implementation.

### Behavioral Differences from Other Configurations

| Behavior | Tablet + Eager Mode | Mobile / Safety Mode |
|---|---|---|
| Stage count | 2 (`main`, `post_payment`) | 3 (`product_customer`, `payment_method`, `post_payment`) |
| Module switching | Automatic (by keyword classification) | Explicit (user says `"mode produk"` etc.) |
| Modules on same screen | Yes (all three in `main`) | No (one module per screen) |
| Multi-intent utterances | Supported | Limited |

### Language

All voice commands must be spoken in **Bahasa Indonesia**. The parser is not designed to handle English or mixed-language input, with the exception of a small number of accepted English loanwords (e.g., `"cash"`, `"transfer"`, `"qris"`, `"cancel"`).

### Confidence Threshold

The `product_selection` parser rejects commands with a confidence score below `0.65`. In such cases, the system returns an `unknown` intent and surfaces example command suggestions in the floating overlay. Other parsers use keyword-based detection and do not apply a numeric confidence threshold in the same way.

### Product Catalog Dependency

The `product_selection` parser requires access to the active product catalog to resolve product names. If the catalog is empty or unavailable, all product voice commands are silently ignored.

### Discount Data Dependency

The `payment_method` parser requires access to the configured discount presets to resolve discounts by label. If no presets are configured in the POS system, the `add_discount` intent cannot be fulfilled. Voice commands cannot create new discount presets or specify arbitrary discount amounts.

### No Partial Recognition Recovery

The system does not attempt to recover from partially misrecognized speech. If the speech recognizer returns a garbled transcript, the parser will return `unknown` and no action is taken. The user must repeat the command.
