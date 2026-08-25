import { parsePostPayment, parsePostPaymentStream } from '../src/utils/parsePostPayment';

describe('post payment parsers', () => {
  test('parses print and finish in stream', () => {
    const res = parsePostPaymentStream('Cetak struk selesai');
    expect(res).toHaveLength(2);
    expect(res[0].intent).toBe('print_receipt');
    expect(res[1].intent).toBe('finish');
  });

  test('parses share receipt', () => {
    const res = parsePostPayment('Bagikan struk');
    expect(res.intent).toBe('share_receipt');
  });

  test('parses cancel with explicit reason (long segment)', () => {
    const res = parsePostPayment('Batalkan transaksi karena salah input barang');
    expect(res.intent).toBe('cancel_transaction');
    expect(res.slots.reason).toBe('salah input barang');
  });

  test('parses cancel with reason in stream and followed by finish', () => {
    const res = parsePostPaymentStream('Batalkan transaksi karena salah input barang selesai');
    expect(res[0].intent).toBe('cancel_transaction');
    expect(res[0].slots.reason).toBe('salah input barang');
    expect(res[1].intent).toBe('finish');
  });
});
