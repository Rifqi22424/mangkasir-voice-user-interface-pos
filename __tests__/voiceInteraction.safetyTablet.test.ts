import { runVoiceInteraction } from '../src/utils/voiceInteraction';

const PRODUCT_NAMES = ['ayam goreng', 'nasi'];
const DISCOUNT_OPTIONS = [
  { key: 'member', value: '3' },
  { key: 'lebaran', value: '5' },
];

describe('voice interaction safety tablet', () => {
  test('switches module within main screen and parses customer', () => {
    const stage: 'main' = 'main';
    let activeModule: 'product_selection' | 'customer_selection' | 'payment_method' = 'product_selection';

    let result = runVoiceInteraction({
      input: 'mode pelanggan',
      layout: 'tablet',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.moduleChanged).toBe(true);
    activeModule = result.nextModule as typeof activeModule;

    result = runVoiceInteraction({
      input: 'pilih pelanggan budi',
      layout: 'tablet',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(['search_customer']);
  });

  test('switches module to payment in main screen', () => {
    const stage: 'main' = 'main';
    let activeModule: 'product_selection' | 'customer_selection' | 'payment_method' = 'product_selection';

    let result = runVoiceInteraction({
      input: 'mode pembayaran',
      layout: 'tablet',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.moduleChanged).toBe(true);
    activeModule = result.nextModule as typeof activeModule;

    result = runVoiceInteraction({
      input: 'bayar qris',
      layout: 'tablet',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(['change_payment_method']);
  });

  test('post payment screen handles cancel reason and share', () => {
    const stage: 'post_payment' = 'post_payment';
    const activeModule: 'post_payment' = 'post_payment';

    let result = runVoiceInteraction({
      input: 'batalkan transaksi karena dikembalikan pelanggan',
      layout: 'tablet',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(['cancel_transaction']);
    expect(result.commands[0]?.slots.reason).toBe('dikembalikan pelanggan');

    result = runVoiceInteraction({
      input: 'bagikan struk',
      layout: 'tablet',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(
      expect.arrayContaining(['share_receipt']),
    );
  });
});
