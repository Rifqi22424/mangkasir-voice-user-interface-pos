import { useCallback } from 'react';
import { usePermission } from '../contexts/PermissionContext';
// import {PermissionType} from '../types/PermissionInterface';

/**
 * Hook untuk mempermudah pengecekan permission spesifik
 * Menyediakan helper functions untuk setiap permission
 *
 * @example
 * ```tsx
 * const { canManageProduct, canReadReport, isOwner } = usePermissionCheck();
 *
 * // Di dalam component
 * {canManageProduct() && <AddProductButton />}
 * {canReadReport() && <ReportSection />}
 * ```
 */
export const usePermissionCheck = () => {
  const {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    isOwner,
    isKasir,
    loading,
    permissions,
  } = usePermission();

  // ==================== DASHBOARD ====================
  /**
   * Check if user can read dashboard
   * Owner: YES | Cashier: YES (dengan pengecualian)
   */
  const canReadDashboard = useCallback(
    () => hasPermission('read_dashboard'),
    [hasPermission],
  );

  // ==================== PRODUCT ====================
  /**
   * Check if user can read/view products
   * Owner: YES | Cashier: YES
   */
  const canReadProduct = useCallback(
    () => hasPermission('read_product'),
    [hasPermission],
  );

  /**
   * Check if user can manage products (create, edit, delete)
   * Owner: YES | Cashier: NO
   */
  const canManageProduct = useCallback(
    () => hasPermission('manage_product'),
    [hasPermission],
  );

  /**
   * Check if user can create new product
   */
  const canCreateProduct = useCallback(
    () => hasPermission('manage_product'),
    [hasPermission],
  );

  /**
   * Check if user can edit existing product
   */
  const canEditProduct = useCallback(
    () => hasPermission('manage_product'),
    [hasPermission],
  );

  /**
   * Check if user can delete product
   */
  const canDeleteProduct = useCallback(
    () => hasPermission('manage_product'),
    [hasPermission],
  );

  // ==================== CATEGORY ====================

  /**
   * Check if user can read/view category
   * Owner: YES | Cashier: YES
   */
  const canReadCategory = useCallback(
    () => hasPermission('read_category'),
    [hasPermission],
  );

  /**
   * Check if user can manage category (create, edit, delete)
   * Owner: YES | Cashier: NO
   */
  const canManageCategory = useCallback(
    () => hasPermission('manage_category'),
    [hasPermission],
  );

    /**
   * Check if user can create new category
   */
  const canCreateCategory = useCallback(
    () => hasPermission('manage_category'),
    [hasPermission],
  );

  /**
   * Check if user can edit existing category
   */
  const canEditCategory = useCallback(
    () => hasPermission('manage_category'),
    [hasPermission],
  );

  /**
   * Check if user can delete category
   */
  const canDeleteCategory = useCallback(
    () => hasPermission('manage_category'),
    [hasPermission],
  );

  // ==================== TRANSACTION ====================
  /**
   * Check if user can read transaction history
   * Owner: YES | Cashier: YES
   */
  const canReadTransaction = useCallback(
    () => hasPermission('read_transaction'),
    [hasPermission],
  );

  /**
   * Check if user can manage transactions (create new)
   * Owner: YES | Cashier: YES
   */
  const canManageTransaction = useCallback(
    () => hasPermission('manage_transaction'),
    [hasPermission],
  );

  /**
   * Check if user can create new transaction/sale
   */
  const canCreateTransaction = useCallback(
    () => hasPermission('manage_transaction'),
    [hasPermission],
  );

  /**
   * Check if user can return/refund transaction
   * Owner: YES | Cashier: NO
   */
  const canReturnTransaction = useCallback(
    () => hasPermission('return_transaction'),
    [hasPermission],
  );

  // ==================== REPORT ====================
  /**
   * Check if user can read reports
   * Owner: YES | Cashier: NO
   */
  const canReadReport = useCallback(
    () => hasPermission('read_report'),
    [hasPermission],
  );

  /**
   * Check if user can access sales report
   */
  const canAccessSalesReport = useCallback(
    () => hasPermission('read_report'),
    [hasPermission],
  );

  /**
   * Check if user can access income report
   */
  const canAccessIncomeReport = useCallback(
    () => hasPermission('read_report'),
    [hasPermission],
  );

  // ==================== STOCK ====================
  /**
   * Check if user can read stock data
   * Owner: YES | Cashier: NO
   */
  const canReadStock = useCallback(
    () => hasPermission('read_stock'),
    [hasPermission],
  );

  /**
   * Check if user can manage stock (stock in/out)
   * Owner: YES | Cashier: NO
   */
  const canManageStock = useCallback(
    () => hasPermission('manage_stock'),
    [hasPermission],
  );

  /**
   * Check if user can do stock in
   */
  const canStockIn = useCallback(
    () => hasPermission('manage_stock'),
    [hasPermission],
  );

  /**
   * Check if user can do stock out
   */
  const canStockOut = useCallback(
    () => hasPermission('manage_stock'),
    [hasPermission],
  );

  // ==================== CASHIER ====================
  /**
   * Check if user can read cashier list
   * Owner: YES | Cashier: NO
   */
  const canReadCashier = useCallback(
    () => hasPermission('read_cashier'),
    [hasPermission],
  );

  /**
   * Check if user can manage cashiers (create, edit, delete)
   * Owner: YES | Cashier: NO
   */
  const canManageCashier = useCallback(
    () => hasPermission('manage_cashier'),
    [hasPermission],
  );

  /**
   * Check if user can invite/add new cashier
   */
  const canAddCashier = useCallback(
    () => hasPermission('manage_cashier'),
    [hasPermission],
  );

  // ==================== STORE ====================
  /**
   * Check if user can read store info
   * Owner: YES | Cashier: NO
   */
  const canReadStore = useCallback(
    () => hasPermission('read_store'),
    [hasPermission],
  );

  /**
   * Check if user can manage store settings
   * Owner: YES | Cashier: NO
   */
  const canManageStore = useCallback(
    () => hasPermission('manage_store'),
    [hasPermission],
  );

  /**
   * Check if user can edit store profile
   */
  const canEditStore = useCallback(
    () => hasPermission('manage_store'),
    [hasPermission],
  );

  // ==================== COMBINED CHECKS ====================
  /**
   * Check if user can access any product management feature
   */
  const canAccessProductManagement = useCallback(
    () => hasAnyPermission(['read_product', 'manage_product']),
    [hasAnyPermission],
  );

  /**
   * Check if user can access any category management feature
   */
  const canAccessCategoryManagement = useCallback(
    () => hasAnyPermission(['read_category', 'manage_category']),
    [hasAnyPermission],
  );

  /**
   * Check if user can access any stock management feature
   */
  const canAccessStockManagement = useCallback(
    () => hasAnyPermission(['read_stock', 'manage_stock']),
    [hasAnyPermission],
  );

  /**
   * Check if user can access settings menu
   * (requires at least one manage permission)
   */
  const canAccessSettings = useCallback(
    () =>
      hasAnyPermission(['manage_store', 'manage_cashier', 'manage_product', 'manage_category']),
    [hasAnyPermission],
  );

  /**
   * Check if user has full admin access
   */
  const hasFullAccess = useCallback(
    () =>
      isOwner ||
      hasAllPermissions([
        'read_dashboard',
        'read_product',
        'manage_product',
        'read_category',
        'manage_category',
        'read_transaction',
        'manage_transaction',
        'read_report',
        'read_cashier',
        'manage_cashier',
        'read_store',
        'manage_store',
        'read_stock',
        'manage_stock',
      ]),
    [isOwner, hasAllPermissions],
  );

  return {
    // State
    loading,
    isOwner,
    isKasir,
    permissions,

    // Generic permission checks
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,

    // Dashboard
    canReadDashboard,

    // Product
    canReadProduct,
    canManageProduct,
    canCreateProduct,
    canEditProduct,
    canDeleteProduct,

    // Category
    canReadCategory,
    canManageCategory,
    canCreateCategory,
    canEditCategory,
    canDeleteCategory,

    // Transaction
    canReadTransaction,
    canManageTransaction,
    canCreateTransaction,
    canReturnTransaction,

    // Report
    canReadReport,
    canAccessSalesReport,
    canAccessIncomeReport,

    // Stock
    canReadStock,
    canManageStock,
    canStockIn,
    canStockOut,

    // Cashier
    canReadCashier,
    canManageCashier,
    canAddCashier,

    // Store
    canReadStore,
    canManageStore,
    canEditStore,

    // Combined
    canAccessProductManagement,
    canAccessCategoryManagement,
    canAccessStockManagement,
    canAccessSettings,
    hasFullAccess,
  };
};

export default usePermissionCheck;
