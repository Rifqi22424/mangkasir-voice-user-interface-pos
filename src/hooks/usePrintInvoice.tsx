import { useState, useEffect } from 'react';
import { Alert, ToastAndroid } from 'react-native';
import { useTranslation } from 'react-i18next';
import PrinterService from '../utils/handlePrint';
import { CartInterface } from '../screens/StackScreen/orderDetail';

interface PrintInvoiceData {
  store: string;
  storeAddress: string;
  transactionId: string;
  date: string;
  cart: any[];
  totalAmount: string | number;
  totalAmountWithOutTaxDiscount?: string | number;
  paymentMethod: string;
  changeAmount: string | number;
  tax: number;
  discount: number;
  paymentAmount: number | string;
  casier: string;
  customer: string;
}

interface UsePrintInvoiceOptions {
  onPrintStart?: () => void;
  onPrintComplete?: () => void;
  onPrintError?: (error: any) => void;
  navigation?: any;
}

export const usePrintInvoice = (options: UsePrintInvoiceOptions = {}) => {
  const { t } = useTranslation();
  const [isPrinting, setIsPrinting] = useState(false);
  const [printerConfig, setPrinterConfig] = useState<any>(null);
  const printerService = PrinterService.getInstance();

  useEffect(() => {
    loadPrinterConfiguration();
  }, []);

  const loadPrinterConfiguration = async () => {
    try {
      const config = await printerService.loadPrinterConfig();
      setPrinterConfig(config);
    } catch (error) {
      console.error('Failed to load printer config:', error);
    }
  };

  const transformCartForPrinting = (cart: any[]) => {
    if (!Array.isArray(cart)) {
      console.warn('Cart is not an array, returning empty array');
      return [];
    }

    return cart.map(cartItem => {
      // Handle both normalized and non-normalized cart items
      const item = cartItem.item || cartItem;
      const quantity = cartItem.quantity || cartItem.qty || 1;

      return {
        id: item.id || Math.random(),
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: item.updatedAt || new Date().toISOString(),
        createdBy: item.createdBy || 'system',
        updatedBy: item.updatedBy || 'system',
        deleted: false,
        productGuid: item.guid || item.barcode || item.productGuid || 'unknown',
        productName: item.name || item.productName || 'Unknown Product',
        productSku: item.sku || item.productSku || null,
        unit: item.unit || cartItem.unit || null,
        qty: quantity,
        price: item.price || 0,
        discount: 0,
        ppn: 0,
        totalPrice: (item.price || 0) * quantity,
      };
    });
  };

  const normalizeValue = (value: any): number => {
    if (value === null || value === undefined) {
      return 0;
    }

    const numericValue =
      typeof value === 'string'
        ? parseFloat(value.replace(/[^\d.-]/g, ''))
        : Number(value);

    return isNaN(numericValue) ? 0 : Math.abs(numericValue);
  };

  const printInvoice = async (invoiceData: PrintInvoiceData) => {
    if (isPrinting) {
      console.warn('Print already in progress');
      return false;
    }

    setIsPrinting(true);
    options.onPrintStart?.();

    try {
      const isReady = await printerService.isPrinterReady();
      if (!isReady) {
        Alert.alert(
          t('invoice.printerNotConfigured'),
          t('invoice.setupPrinterFirst'),
          [
            {
              text: t('global.cancel'),
              style: 'cancel',
              onPress: () => setIsPrinting(false),
            },
            {
              text: t('invoice.setupNow'),
              onPress: () => {
                setIsPrinting(false);
                if (options.navigation) {
                  options.navigation.navigate('Printer');
                }
              },
            },
          ],
        );
        return false;
      }

      // Transform cart data
      const transformedCart = transformCartForPrinting(invoiceData.cart);

      if (transformedCart.length === 0) {
        throw new Error('No items found in cart');
      }

      // Normalize tax and discount values
      const normalizedTax = normalizeValue(invoiceData.tax);
      const normalizedDiscount = normalizeValue(invoiceData.discount);

      console.log('📊 Print invoice data normalization:');
      console.log(
        '- Original tax:',
        invoiceData.tax,
        '→ Normalized:',
        normalizedTax,
      );
      console.log(
        '- Original discount:',
        invoiceData.discount,
        '→ Normalized:',
        normalizedDiscount,
      );

      const printData = {
        ...invoiceData,
        cart: transformedCart,
        totalAmount: String(invoiceData.totalAmount),
        totalAmountWithOutTaxDiscount: invoiceData.totalAmountWithOutTaxDiscount
          ? String(invoiceData.totalAmountWithOutTaxDiscount)
          : undefined,
        changeAmount: String(invoiceData.changeAmount),
        tax: normalizedTax,
        discount: normalizedDiscount,
        paymentAmount:
          typeof invoiceData.paymentAmount === 'string'
            ? parseFloat(invoiceData.paymentAmount)
            : invoiceData.paymentAmount || 0,
      };

      console.log(
        '🖨️ Printing invoice with data:',
        JSON.stringify(printData, null, 2),
      );

      const success = await printerService.printTextInvoice(printData);

      if (success) {
        ToastAndroid.show(
          t('invoice.invoicePrintedSuccessfully'),
          ToastAndroid.SHORT,
        );
        console.log('✅ Print completed successfully');
        options.onPrintComplete?.();
        return true;
      } else {
        throw new Error('Print operation returned false');
      }
    } catch (error: any) {
      console.error('❌ Print error:', error);
      options.onPrintError?.(error);

      Alert.alert(
        t('global.error'),
        `${t('invoice.printError')}: ${error.message || error}`,
        [
          {
            text: t('global.retry'),
            onPress: () => printInvoice(invoiceData),
          },
          {
            text: t('global.cancel'),
            style: 'cancel',
          },
        ],
      );
      return false;
    } finally {
      setTimeout(() => setIsPrinting(false), 2000);
    }
  };

  return {
    isPrinting,
    printerConfig,
    printInvoice,
    loadPrinterConfiguration,
  };
};
