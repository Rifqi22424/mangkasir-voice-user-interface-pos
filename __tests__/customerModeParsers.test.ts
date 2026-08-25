import {
  parseCustomerSelection,
  parseCustomerSelectionStream,
} from '../src/utils/parseCustomerSelection';

describe('customer mode parsers', () => {
  test('parses customer selection', () => {
    const res = parseCustomerSelection('Pilih pelanggan Budi Santoso');
    expect(res.intent).toBe('search_customer');
    expect(res.slots.customer).toBe('budi santoso');
  });

  test('parses customer selection in stream', () => {
    const res = parseCustomerSelectionStream('Tambah tab cepat cari pelanggan Ahmad');
    expect(res).toHaveLength(2);
    expect(res[0].intent).toBe('add_walkin');
    expect(res[1].intent).toBe('search_customer');
    expect(res[1].slots.customer).toBe('ahmad');
  });

  test('parses create customer', () => {
    const res = parseCustomerSelection('Buat pelanggan baru Andi');
    expect(res.intent).toBe('create_customer');
    expect(res.slots.name).toBe('andi');
  });

  test('parses create customer with phone and address in stream', () => {
    const res = parseCustomerSelectionStream(
      'Buat pelanggan asep kosong delapan lima tujuh dua satu kosong lima kosong delapan alamat di puri cibereum',
    );
    expect(res).toHaveLength(1);
    expect(res[0].intent).toBe('create_customer');
    expect(res[0].slots.name).toBe('asep');
    expect(res[0].slots.phone).toBe('0857210508');
    expect(res[0].slots.address).toBe('di puri cibereum');
  });

  test('parses upgrade walkin', () => {
    const res = parseCustomerSelectionStream('Ubah tamu 2 menjadi asep');
    expect(res).toHaveLength(1);
    expect(res[0].intent).toBe('upgrade_walkin');
    expect(res[0].slots.tabName).toBe('tamu 2');
    expect(res[0].slots.name).toBe('asep');
  });

  test('parses delete tab', () => {
    const res = parseCustomerSelectionStream('Hapus tab subadri nurahmad');
    expect(res).toHaveLength(1);
    expect(res[0].intent).toBe('delete_tab');
    expect(res[0].slots.tabName).toBe('subadri nurahmad');
  });

  test('parses combined customer stream without breakers', () => {
    const res = parseCustomerSelectionStream(
      'Tambah tab cepat cari pelanggan Ahmad buat pelanggan asep kosong delapan lima tujuh dua satu kosong lima kosong delapan alamat di puri cibereum ubah tamu 2 menjadi ujang hapus tab subadri nurahmad',
    );
    expect(res).toHaveLength(5);
    expect(res[0].intent).toBe('add_walkin');
    expect(res[1].intent).toBe('search_customer');
    expect(res[1].slots.customer).toBe('ahmad');
    expect(res[2].intent).toBe('create_customer');
    expect(res[2].slots.name).toBe('asep');
    expect(res[2].slots.phone).toBe('0857210508');
    expect(res[2].slots.address).toBe('di puri cibereum');
    expect(res[3].intent).toBe('upgrade_walkin');
    expect(res[3].slots.tabName).toBe('tamu 2');
    expect(res[3].slots.name).toBe('ujang');
    expect(res[4].intent).toBe('delete_tab');
    expect(res[4].slots.tabName).toBe('subadri nurahmad');
  });
});
