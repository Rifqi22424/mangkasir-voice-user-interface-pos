import { parseIntent, parseIntentStream } from '../src/utils/parseIntent';

describe('product mode parsers', () => {
  test('edit quantity with word number', () => {
    const res = parseIntent('Ganti ayam goreng jadi empat');
    expect(res.intent).toBe('edit_quantity');
    expect(res.slots.product_name).toBe('ayam goreng');
    expect(res.slots.qty).toBe(4);
  });

  test('edit quantity with digit', () => {
    const res = parseIntent('Ganti ayam goreng jadi 4');
    expect(res.intent).toBe('edit_quantity');
    expect(res.slots.product_name).toBe('ayam goreng');
    expect(res.slots.qty).toBe(4);
  });

  test('parses bulk quantities like semuanya 20', () => {
    const res = parseIntentStream('ayam goreng nasi mie kuah semuanya 20', ['ayam goreng', 'nasi', 'mie kuah']);
    expect(res).toHaveLength(3);
    
    expect(res[0].intent).toBe('add_product');
    expect(res[0].slots.product_name).toBe('ayam goreng');
    expect(res[0].slots.qty).toBe(20);

    expect(res[1].intent).toBe('add_product');
    expect(res[1].slots.product_name).toBe('nasi');
    expect(res[1].slots.qty).toBe(20);

    expect(res[2].intent).toBe('add_product');
    expect(res[2].slots.product_name).toBe('mie kuah');
    expect(res[2].slots.qty).toBe(20);
  });

  test('parses bulk quantities with prefix modifier like semuanya 20 ayam goreng nasi', () => {
    const res = parseIntentStream('semuanya 20 ayam goreng nasi mie kuah', ['ayam goreng', 'nasi', 'mie kuah']);
    expect(res).toHaveLength(3);
    expect(res[0].slots.qty).toBe(20);
    expect(res[1].slots.qty).toBe(20);
    expect(res[2].slots.qty).toBe(20);
  });

  test('parses bulk quantities with noise/connector words like semuanya tolong dibikin 20 porsi ayam goreng nasi', () => {
    const res = parseIntentStream('ayam goreng nasi mie kuah semuanya itu minta tolong dibikin 20 porsi ya', ['ayam goreng', 'nasi', 'mie kuah']);
    expect(res).toHaveLength(3);
    expect(res[0].slots.product_name).toBe('ayam goreng');
    expect(res[0].slots.qty).toBe(20);
    expect(res[1].slots.product_name).toBe('nasi');
    expect(res[1].slots.qty).toBe(20);
    expect(res[2].slots.product_name).toBe('mie kuah');
    expect(res[2].slots.qty).toBe(20);
  });

  test('parses bulk quantities with word numbers like masing-masing lima buah ayam goreng nasi', () => {
    const res = parseIntentStream('nasi mie kuah masing-masing lima buah', ['ayam goreng', 'nasi', 'mie kuah']);
    expect(res).toHaveLength(2);
    expect(res[0].slots.product_name).toBe('nasi');
    expect(res[0].slots.qty).toBe(5);
    expect(res[1].slots.product_name).toBe('mie kuah');
    expect(res[1].slots.qty).toBe(5);
  });

  test('parses bulk quantities with suffix modifier and trailing word like ayam goreng nasi 10 semuanya', () => {
    const res = parseIntentStream('ayam goreng nasi mie kuah 10 semuanya', ['ayam goreng', 'nasi', 'mie kuah']);
    expect(res).toHaveLength(3);
    expect(res[0].slots.qty).toBe(10);
    expect(res[1].slots.qty).toBe(10);
    expect(res[2].slots.qty).toBe(10);
  });

  test('parses multiple item additions with word numbers like ayam goreng dua puluh satu nasi dua dua', () => {
    const res = parseIntentStream('pesan ayam goreng dua puluh satu sama nasi dua dua', ['ayam goreng', 'nasi']);
    expect(res).toHaveLength(2);
    
    expect(res[0].intent).toBe('add_product');
    expect(res[0].slots.product_name).toBe('ayam goreng');
    expect(res[0].slots.qty).toBe(21);

    expect(res[1].intent).toBe('add_product');
    expect(res[1].slots.product_name).toBe('nasi');
    expect(res[1].slots.qty).toBe(22);
  });
});
