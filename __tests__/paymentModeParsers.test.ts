import {
  parsePaymentMethod,
  parsePaymentMethodStream,
} from '../src/utils/parsePaymentMethod';
import { parsePostPayment } from '../src/utils/parsePostPayment';

const discountOptions = [
  { key: '1', value: 'lima' },
  { key: '2', value: 'dua' },
];

const now = new Date();
const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
const currentYear = String(now.getFullYear());

describe('payment mode parsers', () => {
  test('parses payment method with fuzzy qris', () => {
    const res = parsePaymentMethod('Bayar qyuris');
    expect(res.intent).toBe('change_payment_method');
    expect(res.slots.method).toBe('qris');
  });

  test('parses existing discount as add_discount', () => {
    const res = parsePaymentMethod('Pakai diskon lima persen', { discountOptions });
    expect(res.intent).toBe('add_discount');
    expect(res.slots.discount_id).toBe('1');
    expect(res.slots.percent).toBe(5);
  });

  test('parses existing discount and payment actions in stream', () => {
    const res = parsePaymentMethodStream('Diskon lima persen bayar qris selesai', {
      discountOptions,
    });
    expect(res[0].intent).toBe('add_discount');
    expect(res[0].slots.discount_id).toBe('1');
    expect(res[0].slots.percent).toBe(5);
    expect(res[1].intent).toBe('change_payment_method');
    expect(res[2].intent).toBe('finish');
  });

  test('parses remove discount', () => {
    const res = parsePaymentMethod('Hapus diskon');
    expect(res.intent).toBe('remove_discount');
  });

  test('parses sequential payment actions', () => {
    const res = parsePaymentMethodStream('Ubah tanggal jadi dua satu bayar qyuris selesai');
    expect(res).toHaveLength(3);
    expect(res[0].intent).toBe('change_tx_date');
    expect(res[0].slots.date).toBe(`21-${currentMonth}-${currentYear}`);
    expect(res[1].intent).toBe('change_payment_method');
    expect(res[1].slots.method).toBe('qris');
    expect(res[2].intent).toBe('finish');
  });

  test('parses clear cart', () => {
    const res = parsePaymentMethod('Hapus keranjang');
    expect(res.intent).toBe('clear_cart');
  });

  test('parses transaction date change', () => {
    const res = parsePaymentMethod('Ubah tahun dua ribu dua enam');
    expect(res.intent).toBe('change_tx_date');
    expect(res.slots.date).toBe('2026');
  });

  test('parses transaction date with Indonesian month', () => {
    const res = parsePaymentMethod('Ubah tanggal menjadi dua belas agustus');
    expect(res.intent).toBe('change_tx_date');
    expect(res.slots.date).toBe(`12-08-${currentYear}`);
  });

  test('parses transaction date with Indonesian month in stream', () => {
    const res = parsePaymentMethodStream('Ubah tanggal menjadi dua belas agustus');
    expect(res).toHaveLength(1);
    expect(res[0].intent).toBe('change_tx_date');
    expect(res[0].slots.date).toBe(`12-08-${currentYear}`);
  });

  test('parses date-only change completed with current month and year', () => {
    const res = parsePaymentMethod('Ubah tanggal 15');
    expect(res.intent).toBe('change_tx_date');
    expect(res.slots.date).toBe(`15-${currentMonth}-${currentYear}`);
  });

  test('parses discount percent', () => {
    const res = parsePaymentMethod('Tambah diskon lima persen');
    expect(res.intent).toBe('unknown');
  });

  test('parses total payment change', () => {
    const res = parsePaymentMethod('Ganti total bayar jadi dua ratus');
    expect(res.intent).toBe('change_total_payment');
    expect(res.slots.amount).toBe(200);
  });

  test('parses nominal payment', () => {
    const res = parsePaymentMethod('Dibayar dua ribu lima ratus');
    expect(res.intent).toBe('add_nominal_payment');
    expect(res.slots.amount).toBe(2500);
  });

  test('parses finish', () => {
    const res = parsePaymentMethod('Selesai');
    expect(res.intent).toBe('finish');
  });

  test('parses post payment print receipt', () => {
    const res = parsePostPayment('Cetak struk');
    expect(res.intent).toBe('print_receipt');
  });

  test('parses post payment share receipt', () => {
    const res = parsePostPayment('Bagikan struk');
    expect(res.intent).toBe('share_receipt');
  });

  test('parses post payment cancel with reason marker', () => {
    const res = parsePostPayment('Batalkan transaksi karena salah input barang');
    expect(res.intent).toBe('cancel_transaction');
    expect(res.slots.reason).toBe('salah input barang');
  });

  test('parses post payment cancel without marker', () => {
    const res = parsePostPayment('Retur transaksi dikembalikan pelanggan');
    expect(res.intent).toBe('cancel_transaction');
    expect(res.slots.reason).toBe('dikembalikan pelanggan');
  });

  test('parses post payment finish', () => {
    const res = parsePostPayment('Selesai');
    expect(res.intent).toBe('finish');
  });

  test('parses total Rp15.000 as change_total_payment', () => {
    const res = parsePaymentMethod('total Rp15.000');
    expect(res.intent).toBe('change_total_payment');
    expect(res.slots.amount).toBe(15000);
  });

  test('parses dibayar uang pas as add_nominal_payment with exact amount', () => {
    const res = parsePaymentMethod('dibayar uang pas');
    expect(res.intent).toBe('add_nominal_payment');
    expect(res.slots.amount).toBe('exact');
  });

  test('executor handles add_nominal_payment with exact amount', () => {
    const setPaymentAmount = jest.fn();
    const formatCurrencyInput = jest.fn(val => `Rp ${val}`);
    const executePaymentVoiceCommands = require('../src/utils/voiceDevPaymentExecutor').executePaymentVoiceCommands;

    executePaymentVoiceCommands(
      [
        {
          intent: 'add_nominal_payment',
          slots: { amount: 'exact' },
          confidence: 0.95,
          raw: 'dibayar uang pas',
          normalized: 'dibayar uang pas',
        },
      ],
      {
        setPaymentAmount,
        formatCurrencyInput,
        totalAmount: 15000,
      }
    );

    expect(setPaymentAmount).toHaveBeenCalledWith('Rp 15000');
  });
});
