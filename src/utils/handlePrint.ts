import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BLEPrinter,
  NetPrinter,
  IBLEPrinter,
  ColumnAlignment,
  COMMANDS,
} from 'react-native-thermal-receipt-printer-image-qr';
import { Image } from 'react-native';

interface PrinterConfig {
  type: 'ble' | 'net';
  deviceInfo?: IBLEPrinter;
  networkConfig?: {
    host: string;
    port: string;
  };
  isConnected: boolean;
}

interface InvoiceData {
  store?: string;
  storeAddress?: string;
  transactionId: string;
  date: string;
  cart: any[];
  totalAmount: string;
  paymentMethod: string;
  changeAmount: string;
  tax?: number;
  discount?: number;
  paymentAmount?: number;
  casier?: string;
  customer?: string;
}

class PrinterService {
  private static instance: PrinterService;
  private config: PrinterConfig | null = null;

  // Constants for 57mm thermal printer
  private readonly PAPER_WIDTH_57MM = 240; // pixels for 57mm paper
  private readonly MAX_CHARS_57MM = 42; // Max characters per line for 57mm

  private constructor() {}

  public static getInstance(): PrinterService {
    if (!PrinterService.instance) {
      PrinterService.instance = new PrinterService();
    }
    return PrinterService.instance;
  }

  async printTextInvoice(invoiceData: InvoiceData): Promise<boolean> {
    try {
      const Printer = this.getCurrentPrinter();
      // await this.testConnection();

      const {
        store = '',
        storeAddress,
        transactionId,
        date,
        cart,
        totalAmount,
        paymentMethod,
        changeAmount,
        tax = 0,
        discount = 0,
        paymentAmount = 0,
        casier = '',
        customer = ''
      } = invoiceData;

      const cashierNotEmpty = casier !== '';
      const customerNotEmpty = customer !== '';

      const resolvedStoreAddress =
        typeof storeAddress === 'string' && storeAddress.trim().length > 0
          ? storeAddress.trim()
          : '';

      // console.log('🖨️ Starting text print for 57mm with data:', {
      //   store,
      //   transactionId,
      //   itemCount: cart.length,
      // });

      // Format currency helper
      const formatCurrency = (amount: number | string): string => {
        const numAmount =
          typeof amount === 'string' ? parseFloat(amount) : amount;
        return `${numAmount.toLocaleString('id-ID')}`;
      };

      // Add delay helper for consistent printing
      // const printDelay = (ms: number = 100) =>
      //   new Promise<void>(resolve => setTimeout(resolve, ms));

      // Use COMMANDS from the library for better formatting
      const BOLD_ON = COMMANDS.TEXT_FORMAT.TXT_BOLD_ON;
      const BOLD_OFF = COMMANDS.TEXT_FORMAT.TXT_BOLD_OFF;
      const CENTER = COMMANDS.TEXT_FORMAT.TXT_ALIGN_CT;
      const LEFT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_LT;
      const NORMAL_SIZE = COMMANDS.TEXT_FORMAT.TXT_NORMAL;
      const DOUBLE_HEIGHT = COMMANDS.TEXT_FORMAT.TXT_2HEIGHT;

      // ESC/POS commands for smaller font
      const ESC = '\x1B';
      const GS = '\x1D';

      // Font size commands
      const SMALL_FONT = `${ESC}!${String.fromCharCode(1)}`; // Small font
      const NORMAL_FONT = `${ESC}!${String.fromCharCode(0)}`; // Normal font
      const CONDENSED_FONT = `${ESC}!${String.fromCharCode(16)}`; // Condensed font (even smaller)

      // Character size control (width x height multipliers)
      const setCharSize = (width: number, height: number) => {
        const n = width - 1 + (height - 1) * 16;
        return `${GS}!${String.fromCharCode(n)}`;
      };

      const TINY_SIZE = setCharSize(1, 1); // Smallest size 1x1

      // Build a single receipt string to print in one call
      let receiptContent = '';
      const padText = (
        value: string,
        width: number,
        align: ColumnAlignment,
      ) => {
        const raw = value.length > width ? value.slice(0, width) : value;
        const padding = Math.max(0, width - raw.length);
        if (align === ColumnAlignment.RIGHT) {
          return `${' '.repeat(padding)}${raw}`;
        }
        if (align === ColumnAlignment.CENTER) {
          const left = Math.floor(padding / 2);
          const right = padding - left;
          return `${' '.repeat(left)}${raw}${' '.repeat(right)}`;
        }
        return `${raw}${' '.repeat(padding)}`;
      };
      const formatRow = (
        values: string[],
        widths: number[],
        aligns: ColumnAlignment[],
      ) => {
        return values
          .map((value, index) =>
            padText(value, widths[index], aligns[index] || ColumnAlignment.LEFT),
          )
          .join(' ');
      };

      // Header section with store name (larger text)
      receiptContent += `${CENTER}${DOUBLE_HEIGHT}${BOLD_ON}${store}${BOLD_OFF}${NORMAL_SIZE}${CENTER}\n`;

      receiptContent += `\n`;

      // Store address if provided (small text)
      receiptContent += `${CENTER}${resolvedStoreAddress}${NORMAL_FONT}${CENTER}\n`;

      // Line separator (small text)
      receiptContent += `${CENTER}${TINY_SIZE}--------------------------------${NORMAL_FONT}${LEFT}\n`;

      const formattedDate = new Date(date).toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
      });
      const formattedTime = new Date(date).toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      // Date and transaction info (small text)
      receiptContent += `${SMALL_FONT}${formattedDate} - ${formattedTime}/ ${transactionId} ${cashierNotEmpty ? `/ plg.${customer}` : ''}${customerNotEmpty ? `/ ksr.${casier}` : ''}/ ${paymentMethod}${NORMAL_FONT}\n`;

      // Line separator (small text)
      receiptContent += `${CENTER}${TINY_SIZE}--------------------------------${NORMAL_FONT}${LEFT}\n`;

      // Hitung subtotal
      let subtotal = 0;
      for (const item of cart) {
        const totalPrice = item.totalPrice || 0;
        subtotal += totalPrice;
      }

      // Items section (justify-between using printColumnsText)
      const columnAlignment = [
        ColumnAlignment.LEFT, // Nama produk rata kiri
        ColumnAlignment.CENTER, // Qty rata tengah
        ColumnAlignment.RIGHT, // Harga/total rata kanan
        ColumnAlignment.RIGHT, // Total rata kanan
      ];

      const columnAlignmentFooter = [
        ColumnAlignment.RIGHT,
        ColumnAlignment.LEFT,
        ColumnAlignment.CENTER,
        ColumnAlignment.RIGHT,
      ];

      // Sesuaikan total karakter per baris dengan printer (misal 32, 42, 46)
      const maxChars = this.MAX_CHARS_57MM || 42;
      // Kolom: nama produk, qty, harga, total
      const columnWidth = [
        Math.min(maxChars, 16), // Nama produk (maks 16 karakter)
        3, // Qty (maks 4 karakter)
        10, // Harga (maks 10 karakter)
        10, // Total (maks 10 karakter)
      ];

      // const columnWidthFooter = [Math.min(maxChars, 10), 15, 5, 10];
      const columnWidthFooter = [Math.min(maxChars, 10), 12, 3, 14];


      // Header kolom
      const header = ['Produk', 'Qty', 'Harga', 'Total'];
      receiptContent += `${SMALL_FONT}${BOLD_ON}${formatRow(
        header.map(String),
        columnWidth,
        columnAlignment,
      )}${BOLD_OFF}${NORMAL_FONT}\n`;

      for (const item of cart) {
        const itemName = item.productName || 'Unknown Item';
        const qty = item.qty || 1;
        const price = item.price || 0;
        const totalPrice = item.totalPrice || 0;

        // Truncate nama produk jika terlalu panjang
        const displayName =
          itemName.length > columnWidth[0]
            ? itemName.substring(0, columnWidth[0] - 3) + '...'
            : itemName;

        const qtyStr = qty.toString();
        const priceStr = `${formatCurrency(price)}`;
        const totalStr = `${formatCurrency(totalPrice)}`;

        receiptContent += `${SMALL_FONT}${formatRow(
          [
            String(displayName ?? ''),
            String(qtyStr ?? ''),
            String(priceStr ?? ''),
            String(totalStr ?? ''),
          ],
          columnWidth,
          columnAlignment,
        )}${NORMAL_FONT}\n`;
      }

      // Gunakan nilai discount dan tax yang sudah dikirim (sudah dalam bentuk nilai absolut)
      const discountAmount = discount || 0;
      const taxAmount = tax || 0;
      const finalTotal = subtotal - discountAmount + taxAmount;

      // Line separator
      // await printDelay(100);
      if (discountAmount > 0 || taxAmount > 0) {
        receiptContent += `${CENTER}${TINY_SIZE}--------------------------------${NORMAL_FONT}${LEFT}\n`;

        // Subtotal (Total Belanja sebelum discount dan tax)
        receiptContent += `${SMALL_FONT}${formatRow(
          ['', 'Subtotal ', ':', formatCurrency(subtotal)],
          columnWidthFooter,
          columnAlignmentFooter,
        )}${NORMAL_FONT}\n`;
      }

      // Discount (jika ada)
      if (discountAmount > 0) {
        receiptContent += `${SMALL_FONT}${formatRow(
          ['', 'Diskon ', ':', formatCurrency(discountAmount)],
          columnWidthFooter,
          columnAlignmentFooter,
        )}${NORMAL_FONT}\n`;
      }

      // PPN (jika ada)
      if (taxAmount > 0) {
        receiptContent += `${SMALL_FONT}${formatRow(
          ['', 'PPN ', ':', formatCurrency(taxAmount)],
          columnWidthFooter,
          columnAlignmentFooter,
        )}${NORMAL_FONT}\n`;
      }

      // Line separator
      receiptContent += `${CENTER}${TINY_SIZE}--------------------------------${NORMAL_FONT}${LEFT}\n`;

      // Total (hasil akhir setelah discount dan tax)
      receiptContent += `${SMALL_FONT}${BOLD_ON}${formatRow(
        ['', 'Total ', ':', formatCurrency(finalTotal)],
        columnWidthFooter,
        columnAlignmentFooter,
      )}${BOLD_OFF}${NORMAL_FONT}\n`;

      // Line separator
      receiptContent += `${CENTER}${TINY_SIZE}--------------------------------${NORMAL_FONT}${LEFT}\n`;

      // Cash (pembayaran)
      receiptContent += `${SMALL_FONT}${formatRow(
        ['', 'Bayar ', ':', formatCurrency(paymentAmount || totalAmount)],
        columnWidthFooter,
        columnAlignmentFooter,
      )}${NORMAL_FONT}\n`;

      // Kembali (kembalian)
      receiptContent += `${SMALL_FONT}${formatRow(
        ['', 'Kembali ', ':', formatCurrency(changeAmount)],
        columnWidthFooter,
        columnAlignmentFooter,
      )}${NORMAL_FONT}\n`;

      // Print footer content
      receiptContent += `\n`;
      // await printDelay(80);
      receiptContent += `${CENTER}${SMALL_FONT}Terimakasih dan Selamat Berbelanja Kembali${NORMAL_FONT}${CENTER}\n`;
      // await printDelay(150);
      // await Printer.printText(`\n`, {cut: false});
      // await Printer.printText(receiptFooterContent, {cut: false});

      // Print logo image from assets
      // try {
      //   console.log('🖼️ Printing logo image...');

      //   let logoPath: string;

      //   // Try different path methods to find the image
      //   try {
      //     // Method 1: Direct require with exact path
      //     logoPath = Image.resolveAssetSource(
      //       require('../assets/images/struk/logo.jpg'),
      //     ).uri;
      //   } catch (pathError1) {
      //     try {
      //       // Method 2: Alternative path structure
      //       logoPath = Image.resolveAssetSource(
      //         require('../../assets/images/struk/logo.jpg'),
      //       ).uri;
      //     } catch (pathError2) {
      //       try {
      //         // Method 3: Without spaces in filename
      //         logoPath = Image.resolveAssetSource(
      //           require('../assets/images/struk/logo.jpg'),
      //         ).uri;
      //       } catch (pathError3) {
      //         throw new Error('Could not resolve image path');
      //       }
      //     }
      //   }

      //   console.log('📍 Logo path resolved:', logoPath);

      //   // Print the logo image centered and optimized for 57mm
      //   // await Printer.printText(`${CENTER}`, {cut: false});

      //   await Printer.printImage(logoPath, {
      //     imageWidth: 150, // Optimized for 57mm thermal printer
      //     imageHeight: undefined,
      //   });
      //   await printDelay(200);

      //   console.log('✅ Logo printed successfully');
      // } catch (logoError) {
      //   console.warn('⚠️ Logo print failed, falling back to text:', logoError);
      //   // Fallback to text if image fails
      //   await Printer.printText(
      //     `${CENTER}${BOLD_ON}Mangkasir${BOLD_OFF}${CENTER}\n`,
      //     { cut: false },
      //   );
      //   await printDelay(100);
      // }

      // Final spacing and cut
      // await printDelay(100);
      receiptContent += '\n';
      await Printer.printText(receiptContent, { cut: true });

      console.log('✅ Text print for 57mm completed successfully');
      return true;
    } catch (error) {
      console.error('❌ Print text invoice error:', error);
      return false;
    }
  }

  // Save printer configuration
  async savePrinterConfig(config: PrinterConfig): Promise<void> {
    try {
      await AsyncStorage.setItem('printerConfig', JSON.stringify(config));
      this.config = config;
      console.log('✅ Printer config saved:', config.type);
    } catch (error) {
      console.error('❌ Failed to save printer config:', error);
      throw error;
    }
  }

  // Load printer configuration
  async loadPrinterConfig(): Promise<PrinterConfig | null> {
    try {
      const configStr = await AsyncStorage.getItem('printerConfig');
      if (configStr) {
        this.config = JSON.parse(configStr);
        console.log('✅ Printer config loaded:', this.config?.type);
        return this.config;
      }
      console.log('ℹ️ No printer config found');
      return null;
    } catch (error) {
      console.error('❌ Failed to load printer config:', error);
      return null;
    }
  }

  async clearPrinterConfig(): Promise<void> {
    try {
      await AsyncStorage.removeItem('printerConfig');
      this.config = null;
      console.log('🧹 Printer config cleared');
    } catch (error) {
      console.error('❌ Failed to clear printer config:', error);
      throw error;
    }
  }

  async isPrinterReady(): Promise<boolean> {
    try {
      if (!this.config) {
        await this.loadPrinterConfig();
      }
      if (!this.config) {
        console.log('🔍 Printer ready check: false');
        return false;
      }

      await this.testConnection();
      console.log('🔍 Printer ready check: true');
      return true;
    } catch (error) {
      console.error('❌ Printer ready check failed:', error);
      return false;
    }
  }

  // Auto-reconnect to saved printer configuration
  async restoreConnection(): Promise<boolean> {
    try {
      console.log('🔄 Attempting to restore printer connection...');

      // Load saved config
      const config = await this.loadPrinterConfig();

      if (!config) {
        console.log('ℹ️ No saved printer config found');
        return false;
      }

      // Always try to reconnect - don't trust isConnected flag from storage
      console.log(`🔄 Reconnecting to ${config.type} printer...`);

      // Initialize printer library
      if (config.type === 'ble') {
        if (!config.deviceInfo?.inner_mac_address) {
          console.warn('⚠️ BLE config missing device MAC address');
          return false;
        }

        try {
      //     setSelectedPrinter(target);
      // await BLEPrinter.init();
      // await BLEPrinter.connectPrinter(target.inner_mac_address);

      // console.log("printers ", printers)

     

          // Initialize BLE
          await BLEPrinter.init();
          console.log('🔵 BLE initialized, checking device availability...');

          // Wait a bit for Bluetooth subsystem
          await new Promise<void>(resolve => setTimeout(resolve, 500));

          // Get available devices to verify Bluetooth is ready
          const devices = await BLEPrinter.getDeviceList();
          console.log(`🔍 Found ${devices.length} BLE devices`);

          // Check if our target device is available
          const targetDevice = devices.find(
            d => d.inner_mac_address === config.deviceInfo?.inner_mac_address,
          );

          if (!targetDevice) {
            console.warn('⚠️ Target BLE printer not found in device list');
            // Mark as disconnected but don't fail - printer might be off
            this.config = { ...config, isConnected: false };
            await this.savePrinterConfig(this.config);
            return false;
          }

          console.log('🔵 Connecting to:', config.deviceInfo.device_name);

          // Connect to printer
          await BLEPrinter.closeConn();
          await BLEPrinter.connectPrinter(config.deviceInfo.inner_mac_address);

          await new Promise<void>(resolve => setTimeout(resolve, 1500));

          const verified = await BLEPrinter.isConnected();
          console.log(verified);
          if (!verified) {
            throw new Error(
              'Printer tidak dapat terhubung',
            );
          }

          // await this.testConnection();

          // Wait for connection to stabilize
          // await new Promise<void>(resolve => setTimeout(resolve, 1500));

          // Update config as connected
          this.config = { ...config, isConnected: true };
          await this.savePrinterConfig(this.config);

          console.log('✅ BLE printer reconnected successfully');
          return true;
        } catch (bleError) {
          console.warn('⚠️ BLE reconnection failed:', bleError);

          // Mark as disconnected
          this.config = { ...config, isConnected: false };
          await this.savePrinterConfig(this.config);
          return false;
        }
      } else if (config.type === 'net') {
        if (!config.networkConfig?.host || !config.networkConfig?.port) {
          console.warn('⚠️ Network config missing host/port');
          return false;
        }

        try {
          await NetPrinter.init();
          console.log(
            '🌐 Network printer initialized, connecting to:',
            `${config.networkConfig.host}:${config.networkConfig.port}`,
          );

          await NetPrinter.connectPrinter(
            config.networkConfig.host,
            parseInt(config.networkConfig.port),
          );

          // Wait for printer to be fully ready
          await new Promise<void>(resolve => setTimeout(resolve, 1500));

          // Update config as connected
          this.config = { ...config, isConnected: true };
          await this.savePrinterConfig(this.config);

          console.log('✅ Network printer reconnected successfully');
          return true;
        } catch (netError) {
          console.warn('⚠️ Network reconnection failed:', netError);

          // Mark as disconnected
          this.config = { ...config, isConnected: false };
          await this.savePrinterConfig(this.config);
          return false;
        }
      }

      return false;
    } catch (error) {
      console.warn('⚠️ Auto-reconnect failed:', error);

      // Mark as disconnected if reconnect fails
      if (this.config) {
        this.config.isConnected = false;
        await this.savePrinterConfig(this.config);
      }

      return false;
    }
  }

  private getCurrentPrinter() {
    if (!this.config) {
      throw new Error('No printer configured');
    }

    const printer = this.config.type === 'ble' ? BLEPrinter : NetPrinter;
    console.log('🖨️ Using printer type:', this.config.type);
    return printer;
  }

  private async testConnection(): Promise<void> {
    try {
      if (this.config?.type === 'ble') {
        console.log('🔍 Testing BLE connection...');
        if (!this.config.deviceInfo?.inner_mac_address) {
          throw new Error('BLE device MAC address missing');
        }

        await BLEPrinter.init();
        await BLEPrinter.closeConn();
        await BLEPrinter.connectPrinter(this.config.deviceInfo.inner_mac_address);

        const connected = await BLEPrinter.isConnected();
        if (!connected) {
          throw new Error('BLE printer is not connected');
        }
      }

      console.log('✅ Printer connection test passed');
    } catch (error) {
      console.error('❌ Printer connection test failed:', error);

      if (this.config) {
        this.config.isConnected = false;
        await this.savePrinterConfig(this.config);
      }

      throw new Error('Printer connection lost. Please reconnect.');
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.config) {
        const Printer = this.getCurrentPrinter();
        await Printer.closeConn();

        this.config.isConnected = false;
        await this.savePrinterConfig(this.config);

        console.log('✅ Printer disconnected');
      }
    } catch (error) {
      console.error('❌ Disconnect error:', error);
    }
  }

  async getAvailableMethods(): Promise<string[]> {
    try {
      const Printer = this.getCurrentPrinter();
      const methods = [];

      if (typeof Printer.printText === 'function') methods.push('printText');
      if (typeof Printer.printImage === 'function') methods.push('printImage');
      if (typeof Printer.printImageBase64 === 'function')
        methods.push('printImageBase64');
      if (typeof Printer.printBill === 'function') methods.push('printBill');

      console.log('🔍 Available printer methods:', methods);
      return methods;
    } catch (error) {
      console.error('❌ Failed to check available methods:', error);
      return [];
    }
  }
}

export default PrinterService;
