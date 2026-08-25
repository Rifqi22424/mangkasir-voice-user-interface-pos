import { runVoiceInteraction } from '../src/utils/voiceInteraction';

const PRODUCT_NAMES = ['ayam goreng', 'nasi'];
const DISCOUNT_OPTIONS = [
  { key: 'member', value: '3' },
  { key: 'lebaran', value: '5' },
];

describe('voice interaction safety mobile', () => {
  test('switches module within product/customer screen', () => {
    let activeModule: 'product_selection' | 'customer_selection' = 'product_selection';
    const stage: 'product_customer' = 'product_customer';

    let result = runVoiceInteraction({
      input: 'mode pelanggan',
      layout: 'mobile',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.moduleChanged).toBe(true);
    activeModule = result.nextModule as typeof activeModule;

    result = runVoiceInteraction({
      input: 'pilih pelanggan andi',
      layout: 'mobile',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(['search_customer']);
  });

  test('payment screen only accepts payment module', () => {
    const stage: 'payment_method' = 'payment_method';
    const activeModule: 'payment_method' = 'payment_method';

    const result = runVoiceInteraction({
      input: 'dibayar dua ribu lima ratus',
      layout: 'mobile',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(['add_nominal_payment']);
  });

  test('post payment screen handles cancel reason and share', () => {
    const stage: 'post_payment' = 'post_payment';
    const activeModule: 'post_payment' = 'post_payment';

    let result = runVoiceInteraction({
      input: 'batalkan transaksi karena salah input barang',
      layout: 'mobile',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(['cancel_transaction']);
    expect(result.commands[0]?.slots.reason).toBe('salah input barang');

    result = runVoiceInteraction({
      input: 'bagikan struk selesai',
      layout: 'mobile',
      interactionMode: 'safety',
      stage,
      activeModule,
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    expect(result.commands.map(command => command.intent)).toEqual(
      expect.arrayContaining(['share_receipt', 'finish']),
    );
  });
});
