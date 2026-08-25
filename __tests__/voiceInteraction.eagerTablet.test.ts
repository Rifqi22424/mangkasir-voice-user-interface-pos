import { runVoiceInteraction } from '../src/utils/voiceInteraction';

const PRODUCT_NAMES = ['ayam goreng', 'ayam bakar', 'nasi'];
const DISCOUNT_OPTIONS = [
  { key: 'member', value: '3' },
  { key: 'lebaran', value: '5' },
];

describe('voice interaction eager tablet', () => {
  test('moves module left-to-right as intents are detected and transitions stages', () => {
    const result = runVoiceInteraction({
      input: 'Tambah ayam goreng 2, pilih pelanggan Budi, bayar qris, bagikan struk',
      layout: 'tablet',
      interactionMode: 'eager',
      stage: 'main',
      activeModule: 'product_selection',
      productNames: PRODUCT_NAMES,
      discountOptions: DISCOUNT_OPTIONS,
    });

    const intents = result.commands.map(command => command.intent);
    expect(intents).toEqual(expect.arrayContaining(['add_product', 'search_customer', 'change_payment_method', 'share_receipt']));
    expect(result.nextModule).toBe('post_payment');
    expect(result.moduleChanged).toBe(true);
    expect(result.stageChanged).toBe(true);
    expect(result.nextStage).toBe('post_payment');
  });
});
