export type VoiceIntent =
  | 'add_product'
  | 'edit_quantity'
  | 'change_price'
  | 'delete_product'
  | 'decrease_product'
  | 'create_customer'
  | 'add_walkin'
  | 'search_customer'
  | 'upgrade_walkin'
  | 'edit_customer'
  | 'delete_tab'
  | 'change_tx_date'
  | 'add_discount'
  | 'remove_discount'
  | 'change_payment_method'
  | 'clear_cart'
  | 'change_total_payment'
  | 'add_nominal_payment'
  | 'print_receipt'
  | 'share_receipt'
  | 'cancel_transaction'
  | 'finish'
  | 'stage_navigation'
  | 'unknown';

export type VoiceSlotName =
  | 'product_name'
  | 'barcode'
  | 'qty'
  | 'price'
  | 'name'
  | 'phone'
  | 'address'
  | 'tabName'
  | 'currentName'
  | 'date'
  | 'percent'
  | 'nominal'
  | 'label'
  | 'discount_id'
  | 'method'
  | 'amount'
  | 'stage'
  | 'reason'
  | 'customer';

export type VoiceSlotValue = string | number | undefined;

export type VoiceSlots = Partial<Record<VoiceSlotName, VoiceSlotValue>>;

export type VoiceIntentSchema = {
  intent: VoiceIntent;
  required: VoiceSlotName[];
  optional?: VoiceSlotName[];
  confirmationRequired?: boolean;
  examples?: string[];
};

export const INTENT_SCHEMAS: VoiceIntentSchema[] = [
  {
    intent: 'add_product',
    required: ['product_name'],
    optional: ['barcode', 'qty'],
    examples: ['tambah produk teh botol 2', 'add product barcode 899123 qty 3'],
  },
  {
    intent: 'edit_quantity',
    required: ['product_name'],
    optional: ['barcode', 'qty'],
    examples: ['ubah jumlah teh botol jadi 3', 'edit qty barcode 899123 2'],
  },
  {
    intent: 'change_price',
    required: ['product_name', 'price'],
    optional: ['barcode'],
    confirmationRequired: true,
    examples: ['ubah harga teh botol 5000', 'ganti harga barcode 899123 12000'],
  },
  {
    intent: 'add_discount',
    required: [],
    optional: ['discount_id', 'label', 'percent', 'nominal'],
    examples: ['pakai diskon lebaran', 'tambah diskon lima persen'],
  },
  {
    intent: 'remove_discount',
    required: [],
    examples: ['hapus diskon'],
  },
  {
    intent: 'delete_product',
    required: ['product_name'],
    optional: ['barcode'],
    confirmationRequired: true,
    examples: ['hapus produk teh botol', 'delete barcode 899123'],
  },
  {
    intent: 'clear_cart',
    required: [],
    confirmationRequired: true,
  },
  {
    intent: 'cancel_transaction',
    required: [],
    confirmationRequired: true,
  },
  {
    intent: 'finish',
    required: [],
  },
];

export const CONFIRMATION_REQUIRED: VoiceIntent[] = [
  'delete_product',
  'cancel_transaction',
  'change_price',
  'clear_cart',
];

export const VOICE_SYNONYMS = {
  add: ['tambah', 'nambah', 'add', 'masukkan', 'tambahin', 'beli', 'membeli','pesan', 'pesen', 'order'],
  delete: ['hapus', 'delete', 'buang', 'remove', 'apus',  'gajadi', 'gausah', 'gak jadi', 'ga jadi', 'ga usah', 'gak usah', 'nggak jadi', 'nggak usah', 'gak', 'ga', 'nggak'],
  decrease: ['kurang', 'kurangi', 'dikurangin', 'kurangin', 'dikurangi'],
  change: ['ubah', 'ganti', 'edit', 'rubah' , 'genti'],
  qty: ['jumlah', 'qty', 'banyak', 'pcs', 'x', 'kali', 'kuantitas', 'kuantiti'],
  price: ['harga', 'price'],
  discount: ['diskon', 'potongan'],
  customer: ['pelanggan', 'customer', 'client', 'nama', 'atas nama', 'nama pelanggan'],
  tab: ['tab', 'transaksi', 'order'],
  exact: ['pas', 'uang pas', 'exact', 'tepat'],
} as const;

export const VOICE_FALLBACK_SUGGESTIONS: string[] = [
  'Coba: tambah produk Teh Botol 2',
  'Coba: ubah jumlah Teh Botol jadi 3',
  'Coba: ganti harga Teh Botol 5000',
  'Coba: hapus produk Teh Botol',
];
