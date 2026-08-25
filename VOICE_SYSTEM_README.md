# Voice System README

Compact reference for how the voice pipeline works in this app.

## Core flow

1. Speech text enters the UI through `useVoiceInput` in `src/screens/VoiceTestingScreen.tsx`.
2. The screen chooses the active `layout`, `stage`, `interactionMode`, and `activeModule`.
3. `runVoiceInteraction` in `src/utils/voiceInteraction.ts` routes the text to the right parser.
4. Each module parser returns one or more `ParsedVoiceCommand` objects.
5. The UI test screen only logs the result today; it does not execute business actions.

## Routing rules

### Interaction modes

- `safety`: only the active visible module is parsed, unless the text explicitly says to switch module.
- `eager`: the input is split into segments and scanned left to right across visible modules.

### Layout and stage visibility

- Mobile `product_customer` -> `product_selection`, `customer_selection`
- Mobile `payment_method` -> `payment_method`
- Mobile `post_payment` -> `post_payment`
- Tablet `main` -> `product_selection`, `customer_selection`, `payment_method`
- Tablet `post_payment` -> `post_payment`

### Module switch phrases

- Product: `mode produk`, `pindah ke produk`, `ke produk`, `mode barang`, `pindah ke barang`, `ke barang`
- Customer: `mode pelanggan`, `pindah ke pelanggan`, `ke pelanggan`, `mode customer`, `ke customer`
- Payment: `mode pembayaran`, `mode bayar`, `pindah ke pembayaran`, `pindah ke bayar`, `ke pembayaran`, `ke bayar`
- Post payment: `mode post payment`, `mode pasca bayar`, `mode struk`, `pindah ke post payment`, `pindah ke pasca bayar`, `pindah ke struk`, `ke post payment`, `ke pasca bayar`, `ke struk`

## Module responsibilities

### Product selection

- Parser: `src/utils/parseIntent.ts`
- Uses `productNames` from Redux to match spoken product names.
- Handles product/cart style intents such as add, edit quantity, change price, delete product, discount, clear cart, and date/payment related product flow commands when supported by the parser.
- Product name matching is fuzzy and can use the live catalog; fallback names exist in the testing screen.

### Customer management

- Parser: `src/utils/parseCustomerSelection.ts`
- Handles customer and tab actions such as create customer, search customer, add walk-in tab, upgrade walk-in, edit customer, and delete tab.
- It tries to extract `name`, `phone`, `address`, `tabName`, and `customer` from the same utterance.

### Payment section

- Parser: `src/utils/parsePaymentMethod.ts`
- Handles payment method changes and payment amounts.
- Recognized methods include `cash`, `transfer`, and `qris` with common Indonesian aliases.
- Also parses discounts and nominal/total payment style phrases when the text contains payment context.

### Post payment

- Parser: `src/utils/parsePostPayment.ts`
- Handles `print_receipt`, `share_receipt`, `cancel_transaction`, `finish`, and amount-related post-payment phrases.
- Cancel commands can capture a reason, especially when the text includes `karena`, `alasan`, or similar markers.

## Behavior to remember

- `visibleModulesForStage` is the source of truth for which modules are allowed in each stage.
- In `safety` mode, module switching only happens when the text explicitly mentions a visible target module.
- In `eager` mode, the parser scans segments sequentially and can advance from product to customer to payment in the visible order.
- `runVoiceInteraction` currently keeps `nextStage` equal to the current stage; stage changes are not implemented yet.
- `VoiceTestingScreen.tsx` is a sandbox only. Real system integration should reuse the parsers and router, not the screen logic.

## If you ask me to implement something later

- Product flow -> check `src/utils/parseIntent.ts` and `src/utils/voiceInteraction.ts`
- Customer flow -> check `src/utils/parseCustomerSelection.ts` and `src/utils/voiceInteraction.ts`
- Payment flow -> check `src/utils/parsePaymentMethod.ts` and `src/utils/voiceInteraction.ts`
- Post payment flow -> check `src/utils/parsePostPayment.ts` and `src/utils/voiceInteraction.ts`
- Test harness / debugging -> check `src/screens/VoiceTestingScreen.tsx`
