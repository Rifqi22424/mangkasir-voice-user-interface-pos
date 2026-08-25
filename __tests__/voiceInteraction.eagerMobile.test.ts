import { runVoiceInteraction } from '../src/utils/voiceInteraction';

const PRODUCT_NAMES = ['ayam bakar', 'nasi'];
const DISCOUNT_OPTIONS = [
  { key: 'member', value: '3' },
  { key: 'lebaran', value: '5' },
];

describe('voice interaction eager mobile', () => {
  test('processes modules sequentially and transitions stages automatically', () => {
    const result = runVoiceInteraction({
      input: 'Tambah ayam bakar 1, pilih pelanggan Sari, bayar qris',
      layout: 'mobile',
      interactionMode: 'eager',
      stage: 'product_customer',
      activeModule: 'product_selection',
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    const intents = result.commands.map(command => command.intent);
    expect(intents).toEqual(expect.arrayContaining(['add_product', 'search_customer', 'change_payment_method']));
    expect(result.nextModule).toBe('payment_method');
    expect(result.moduleChanged).toBe(true);
    expect(result.stageChanged).toBe(true);
    expect(result.nextStage).toBe('payment_method');
  });

  test('parses user specific flat stream case with automatic transitions', () => {
    const result = runVoiceInteraction({
      input: 'ayam goreng nasi mie kuah pelanggan juned metode pembayaran qris diskon lebaran dibayar 10000 selesai',
      layout: 'mobile',
      interactionMode: 'eager',
      stage: 'product_customer',
      activeModule: 'product_selection',
      productNames: ['ayam goreng', 'nasi', 'mie kuah'],
      discountOptions: [
        { key: 'lebaran', value: '5' }
      ],
    });

    const intents = result.commands.map(command => command.intent);
    expect(intents).toEqual([
      'add_product',
      'add_product',
      'add_product',
      'search_customer',
      'change_payment_method',
      'add_discount',
      'add_nominal_payment',
      'stage_navigation',
    ]);
    expect(result.nextStage).toBe('post_payment');
    expect(result.stageChanged).toBe(true);
    expect(result.nextModule).toBe('post_payment');
  });

  test('parses dibayar Rp50.000 correctly without dot splitting issues', () => {
    const result = runVoiceInteraction({
      input: 'dibayar Rp50.000',
      layout: 'mobile',
      interactionMode: 'eager',
      stage: 'payment_method',
      activeModule: 'payment_method',
      productNames: [],
    });

    const intents = result.commands.map(command => command.intent);
    expect(intents).toEqual(['add_nominal_payment']);
    expect(result.commands[0].slots.amount).toBe(50000);
  });
});
