/**
 * Permission Interface for Grant Management System
 *
 * Sistem ini mengatur hak akses (permission) untuk setiap pengguna.
 * Owner memiliki akses penuh, sedangkan Kasir hanya memiliki akses terbatas.
 */

/**
 * Daftar semua permission yang tersedia dalam sistem
 */
export type PermissionType =
  | 'read_dashboard'
  | 'visit_dashboard'
  | 'read_product'
  | 'manage_product'
  | 'read_category'
  | 'manage_category'
  | 'read_transaction'
  | 'manage_transaction'
  | 'return_transaction'
  | 'read_report'
  | 'read_cashier'
  | 'manage_cashier'
  | 'read_store'
  | 'manage_store'
  | 'read_stock'
  | 'manage_stock'
  | 'manage_store_cash'
  | 'read_customer'
  | 'manage_customer';

/**
 * Object permission dengan boolean value
 */
export interface Permissions {
  read_dashboard: boolean;
  visit_dashboard: boolean;
  read_product: boolean;
  manage_product: boolean;
  read_category: boolean;
  manage_category: boolean;
  read_transaction: boolean;
  manage_transaction: boolean;
  return_transaction: boolean;
  read_report: boolean;
  read_cashier: boolean;
  manage_cashier: boolean;
  read_store: boolean;
  manage_store: boolean;
  read_stock: boolean;
  manage_stock: boolean;
  read_customer: boolean;
  manage_customer: boolean;
}

/**
 * Permission yang disimpan per user
 */
export interface UserPermission {
  id?: number;
  userId: number;
  storeId: number;
  permissions: Permissions;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Payload untuk update permission
 */
export interface UpdatePermissionPayload {
  userId: number;
  storeId: number;
  permissions: Partial<Permissions>;
}

/**
 * Default permission untuk KASIR (Cashier)
 * Berdasarkan matriks permission:
 * - Dashboard: YES (dengan pengecualian)
 * - Product: READ only, NO manage
 * - Transaction: YES (read & manage)
 * - Report: NO
 * - Cashier: NO
 * - Store: NO
 * - Stock: NO
 */
export const DEFAULT_CASHIER_PERMISSIONS: Permissions = {
  read_dashboard: true, // YES - dengan pengecualian
  visit_dashboard: false, // NO - hanya owner
  read_product: true, // YES
  manage_product: false, // NO - tidak bisa tambah/edit/hapus produk
  read_transaction: true, // YES
  manage_category: false, // NO - tidak bisa tambah/edit/hapus produk
  read_category: true, // YES
  manage_transaction: true, // YES - bisa buat transaksi
  return_transaction: false, // NO - hanya owner
  read_report: true, // NO
  read_cashier: false, // NO
  manage_cashier: false, // NO
  read_store: false, // NO
  manage_store: false, // NO
  read_stock: false, // NO
  manage_stock: false, // NO
  read_customer: false, // NO
  manage_customer: false, // NO
};

/**
 * Permission untuk OWNER (semua akses)
 */
export const OWNER_PERMISSIONS: Permissions = {
  read_dashboard: true,
  visit_dashboard: true,
  read_product: true,
  manage_product: true,
  read_category: true,
  manage_category: true,
  read_transaction: true,
  manage_transaction: true,
  return_transaction: true,
  read_report: true,
  read_cashier: true,
  manage_cashier: true,
  read_store: true,
  manage_store: true,
  read_stock: true,
  manage_stock: true,
  read_customer: true,
  manage_customer: true,

};

/**
 * Grouping permission berdasarkan feature
 */
export const PERMISSION_GROUPS = {
  dashboard: ['read_dashboard', 'visit_dashboard'] as PermissionType[],
  product: ['read_product', 'manage_product'] as PermissionType[],
  category: ['read_category', 'manage_category'] as PermissionType[],
  transaction: ['read_transaction', 'manage_transaction', 'return_transaction'] as PermissionType[],
  report: ['read_report'] as PermissionType[],
  cashier: ['read_cashier', 'manage_cashier'] as PermissionType[],
  store: ['read_store', 'manage_store'] as PermissionType[],
  stock: ['read_stock', 'manage_stock'] as PermissionType[],
  customer: ['read_customer', 'manage_customer'] as PermissionType[],
} as const;

/**
 * Label permission untuk UI (i18n key)
 */
export const PERMISSION_LABELS: Record<PermissionType, string> = {
  read_dashboard: 'permission.readDashboard',
  visit_dashboard: 'permission.visitDashboard',
  read_product: 'permission.readProduct',
  manage_product: 'permission.manageProduct',
  read_category: 'permission.readCategory',
  manage_category: 'permission.manageCategory',
  read_transaction: 'permission.readTransaction',
  manage_transaction: 'permission.manageTransaction',
  return_transaction: 'permission.returnTransaction',
  read_report: 'permission.readReport',
  read_cashier: 'permission.readCashier',
  manage_cashier: 'permission.manageCashier',
  read_store: 'permission.readStore',
  manage_store: 'permission.manageStore',
  read_stock: 'permission.readStock',
  manage_stock: 'permission.manageStock',
  manage_store_cash: 'permission.manageStoreCash',
  read_customer: 'permission.readCustomer',
  manage_customer: 'permission.manageCustomer',
};

/**
 * Label permission dalam Bahasa Indonesia (fallback)
 */
export const PERMISSION_LABELS_ID: Record<PermissionType, string> = {
  read_dashboard: 'Lihat Dashboard',
  visit_dashboard: 'Kunjungi Dashboard (Web)',
  read_product: 'Lihat Produk',
  manage_product: 'Kelola Produk (Tambah/Edit/Hapus)',
  read_category: 'Lihat Kategori',
  manage_category: 'Kelola Kategori (Tambah/Edit/Hapus)',
  read_transaction: 'Lihat Riwayat Transaksi',
  manage_transaction: 'Buat Transaksi',
  return_transaction: 'Retur Transaksi',
  read_report: 'Lihat Laporan',
  read_cashier: 'Lihat Daftar Kasir',
  manage_cashier: 'Kelola Kasir',
  read_store: 'Lihat Info Toko',
  manage_store: 'Kelola Toko',
  read_stock: 'Lihat Stok',
  manage_stock: 'Kelola Stok (Masuk/Keluar)',
  manage_store_cash: 'Kelola Keuangan',
  read_customer: 'Lihat Pelanggan',
  manage_customer: 'Kelola Pelanggan',
};

/**
 * Deskripsi permission untuk UI
 */
export const PERMISSION_DESCRIPTIONS: Record<PermissionType, string> = {
  read_dashboard: 'Melihat ringkasan dashboard dan statistik',
  visit_dashboard: 'Membuka website dashboard mangkasir.com',
  read_product: 'Melihat daftar produk dan detail produk',
  manage_product: 'Menambah, mengedit, dan menghapus produk',
  read_category: 'Melihat daftar kategori',
  manage_category: 'Menambah, mengedit, dan menghapus kategori',
  read_transaction: 'Melihat riwayat transaksi yang sudah dilakukan',
  manage_transaction: 'Membuat transaksi penjualan baru',
  return_transaction: 'Melakukan retur transaksi',
  read_report: 'Melihat laporan penjualan dan keuangan',
  read_cashier: 'Melihat daftar kasir yang terdaftar',
  manage_cashier: 'Menambah, mengedit, dan menghapus kasir',
  read_store: 'Melihat informasi toko',
  manage_store: 'Mengubah pengaturan dan informasi toko',
  read_stock: 'Melihat data stok dan riwayat stok',
  manage_stock: 'Melakukan stok masuk dan stok keluar',
  manage_store_cash: 'Kelola Keuangan',
  read_customer: 'Melihat daftar pelanggan',
  manage_customer: 'Mengelola pelanggan',
};
