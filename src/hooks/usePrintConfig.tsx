import { useCallback, useState } from 'react';
import {
  Alert,
  Linking,
  NativeModules,
  PermissionsAndroid,
  Platform,
  ToastAndroid,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  BLEPrinter,
  IBLEPrinter,
} from 'react-native-thermal-receipt-printer-image-qr';
import PrinterService from '../utils/handlePrint';

interface SelectedPrinter extends Partial<IBLEPrinter> {}

type Permission =
  (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS];

type UsePrintConfigParams = {
  t: (key: string, options?: Record<string, any>) => string;
};

export const usePrintConfig = ({ t }: UsePrintConfigParams) => {
  const [devices, setDevices] = useState<any[]>([]);
  const [scanning, setScanning] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectingDeviceId, setConnectingDeviceId] = useState<string | null>(null);
  const [selectedPrinter, setSelectedPrinter] =
    useState<SelectedPrinter | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const printerService = PrinterService.getInstance();

  const requestPermissions = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'android') {
      try {
        const apiLevel = Platform.Version as number;
        let permissionConstants: Permission[] = [];

        if (apiLevel >= 31) {
          permissionConstants = [
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ];
        } else {
          permissionConstants = [
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          ];
        }

        const validPermissions = permissionConstants.filter(
          permission => permission,
        );

        if (validPermissions.length === 0) {
          console.warn('No valid permissions found');
          return false;
        }

        const results =
          await PermissionsAndroid.requestMultiple(validPermissions);
        const allGranted = Object.values(results).every(
          result => result === PermissionsAndroid.RESULTS.GRANTED,
        );

        if (!allGranted) {
          Alert.alert(
            t('printer.permissionsRequiredTitle'),
            t('printer.permissionsRequiredMessage'),
          );
          return false;
        }
        return true;
      } catch (error) {
        console.error('Permission error:', error);
        Alert.alert(t('global.error'), t('printer.requestPermissionsFailed'));
        return false;
      }
    }
    return true;
  }, [t]);

  // const checkBluetoothEnabled = useCallback(async (): Promise<boolean> => {
  //   if (Platform.OS !== 'android') {
  //     return true;
  //   }

  //   // console.log(Platform.OS);
    
  //   const bluetoothManager =
  //   NativeModules.BluetoothManager ?? NativeModules.BLEPrinter;
  //   // const test = BLEPrinter
  //   const isEnabledFn =
  //   bluetoothManager?.isEnabled || bluetoothManager?.isBluetoothEnabled;
  //   console.log("bluetoothManager ", bluetoothManager);
  //   console.log("NativeModules.BLEPrinter ", NativeModules.BLEPrinter);
  //   console.log("isEnabledFn ", isEnabledFn);

  //   if (typeof isEnabledFn !== 'function') {
  //     return true;
  //   }

  //   try {
  //     console.log('[Bluetooth] Checking status...');
  //     const enabled = await isEnabledFn();
  //     console.log('[Bluetooth] Enabled:', enabled);
  //     if (!enabled) {
  //       console.log('[Bluetooth] Disabled, showing alert.');
  //       Alert.alert(
  //         'Bluetooth belum aktif',
  //         'Aktifkan bluetooth untuk melanjutkan',
  //         [
  //           { text: 'Nanti', style: 'cancel' },
  //           {
  //             text: 'Aktifkan',
  //             onPress: () => {
  //               Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS');
  //             },
  //           },
  //         ],
  //       );
  //     }
  //     return Boolean(enabled);
  //   } catch (error) {
  //     console.error('Bluetooth check error:', error);
  //     return true;
  //   }
  // }, []);

  const ensureBluetoothReady = useCallback(async (): Promise<boolean> => {
    console.log('[Bluetooth] ensureBluetoothReady start');
    const hasPermissions = await requestPermissions();
    if (!hasPermissions) {
      console.log('[Bluetooth] Permissions not granted');
      return false;
    }

    // const isEnabled = await checkBluetoothEnabled();
    // console.log("isEnabled ", isEnabled);
    // if (!isEnabled) {
    //   console.log('[Bluetooth] Not enabled');
    //   return false;
    // }

    try {
      await BLEPrinter.init();
      console.log('[Bluetooth] BLE init success');
      return true;
    } catch (error) {
      console.log('[Bluetooth] BLE init failed', error);
      Alert.alert(
        'Bluetooth belum aktif',
        'Aktifkan bluetooth untuk melanjutkan',
        [
          { text: 'Nanti', style: 'cancel' },
          {
            text: 'Aktifkan',
            onPress: () => {
              Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS');
            },
          },
        ],
      );
      // await requestEnableBluetooth();
      return false;
    }
  }, [requestPermissions]);

  const syncSavedPrinter = useCallback(async () => {
    try {
      setScanning(true);
      const config = await printerService.loadPrinterConfig();

      if (!config || config.type !== 'ble' || !config.deviceInfo?.inner_mac_address) {
        setSelectedPrinter(null);
        setIsConnected(false);
        return;
      }

      setSelectedPrinter(config.deviceInfo);

      const isReady = await ensureBluetoothReady();
      if (!isReady) {
        setIsConnected(false);
        return;
      }

      const restored = await printerService.restoreConnection();
      if (restored) {
        setIsConnected(true);
      } else {
        setIsConnected(false);
        setSelectedPrinter(null);
        await printerService.clearPrinterConfig();
      }
    } catch (error) {
      console.warn('Failed to sync printer state:', error);
      setIsConnected(false);
      setSelectedPrinter(null);
    } finally {
      setScanning(false);
    }
  }, [ensureBluetoothReady, printerService]);

  const getListDevices = useCallback(async () => {
    setScanning(true);
    try {
      const isReady = await ensureBluetoothReady();
      console.log("isReady ", isReady);
      if (!isReady) {
        setDevices([]);
        return;
      }
      const results = await BLEPrinter.getDeviceList();

      if (results && Array.isArray(results)) {
        setDevices(
          results.map((item: any, index: number) => {
            const fallbackId =
              item.inner_mac_address ||
              item.address ||
              `${item.device_name || item.name || 'device'}-${index}`;
            return {
              ...item,
              device_name: item.device_name || item.name || 'Unknown Device',
              inner_mac_address: fallbackId,
            };
          }),
        );
      } else {
        setDevices([]);
        ToastAndroid.show(t('printer.noDevicesFound'), ToastAndroid.SHORT);
      }
    } catch (error) {
      console.error('Get devices error:', error);
      setDevices([]);
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      Alert.alert(
        t('global.error'),
        t('printer.scanFailed', { error: errorMessage }),
      );
    } finally {
      setScanning(false);
    }
  }, [ensureBluetoothReady, t]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const hydrate = async () => {
        await syncSavedPrinter();
        if (isActive) {
          await getListDevices();
        }
      };

      hydrate();

      return () => {
        isActive = false;
      };
    }, [getListDevices, syncSavedPrinter]),
  );

  const handleConnectPrinter = useCallback(async (device?: SelectedPrinter | null) => {
    setConnecting(true);
    const target = device ?? selectedPrinter;
    setConnectingDeviceId(target?.inner_mac_address ?? null);

    try {
      const isReady = await ensureBluetoothReady();
      if (!isReady) {
        return;
      }

      if (!target?.inner_mac_address) {
        Alert.alert(t('global.error'), t('printer.selectBleFirst'));
        return;
      }

      if (!devices.find(item => item.inner_mac_address === target.inner_mac_address)) {
        Alert.alert(
          'Perangkat tidak ditemukan',
          'Perangkat tidak tersedia. Silakan scan ulang dan coba lagi.',
        );
        return;
      }

      setSelectedPrinter(target);
      await BLEPrinter.init();
      await BLEPrinter.closeConn();
      console.log("target ", target);
      console.log("target.inner_mac_address ", target.inner_mac_address);
      await BLEPrinter.connectPrinter(target.inner_mac_address);

      // console.log("printers ", printers)

      await new Promise<void>(resolve => setTimeout(resolve, 1500));

      const verified = await BLEPrinter.isConnected();

      console.log("verifikasi ", verified);
      
      if (!verified) {
        throw new Error(
          'Printer tidak dapat terhubung',
        );
      }

      setIsConnected(true);

      await printerService.savePrinterConfig({
        type: 'ble',
        deviceInfo: target as IBLEPrinter,
        isConnected: true,
      });

      ToastAndroid.show(t('printer.bleConnected'), ToastAndroid.SHORT);
    } catch (error) {
      console.error('Connection error:', error);
      setIsConnected(false);
      setSelectedPrinter(null);
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const friendlyMessage = errorMessage.includes('OutputStream')
        ? 'Gagal tersambung ke printer. Pastikan printer menyala dan dalam jangkauan, lalu scan ulang.'
        :  errorMessage;
      Alert.alert(t('printer.connectionFailedTitle'), friendlyMessage);
    } finally {
      setConnecting(false);
      setConnectingDeviceId(null);
    }
  }, [devices, ensureBluetoothReady, printerService, selectedPrinter, t]);
  

  const handleDisconnectPrinter = useCallback(async () => {
    try {
      await printerService.disconnect();
      await printerService.clearPrinterConfig();
      setIsConnected(false);
      setSelectedPrinter(null);
      ToastAndroid.show(t('printer.printerDisconnected'), ToastAndroid.SHORT);
    } catch (error) {
      console.error('Disconnect error:', error);
    }
  }, [printerService, t]);

  const printTestReceipt = useCallback(async () => {
    if (!isConnected) {
      Alert.alert(t('global.error'), t('printer.connectPrinterFirst'));
      return;
    }

    setPrinting(true);

    try {
      const ready = await printerService.isPrinterReady();
      if (!ready) {
        await handleDisconnectPrinter();
        Alert.alert(t('global.error'), t('printer.connectPrinterFirst'));
        return;
      }

      const testInvoiceData = {
        store: 'MKASIR STORE',
        storeAddress: 'Jl. Contoh No. 123, Jakarta',
        transactionId: 'TEST-' + Date.now().toString().slice(-6),
        date: new Date().toISOString(),
        cart: [
          {
            productName: 'Kopi Americano',
            productSku: '101',
            unit: 'cup',
            qty: 2,
            price: 15000,
            totalPrice: 30000,
          },
          {
            productName: 'Croissant',
            productSku: '202',
            unit: 'pcs',
            qty: 1,
            price: 25000,
            totalPrice: 25000,
          },
        ],
        totalAmount: '55000',
        paymentMethod: 'Cash',
        changeAmount: '45000',
        tax: 0,
        discount: 0,
        paymentAmount: 100000,
        casier: 'Admin',
      };

      const success = await printerService.printTextInvoice(testInvoiceData);

      if (success) {
        ToastAndroid.show(t('printer.testPrintSuccess'), ToastAndroid.SHORT);
      } else {
        throw new Error('Print operation returned false');
      }
    } catch (error) {
      console.error('Print error:', error);
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      Alert.alert(
        t('printer.printErrorTitle'),
        t('printer.printFailed', { error: errorMessage }),
      );
      setIsConnected(false);
    } finally {
      setPrinting(false);
    }
  }, [handleDisconnectPrinter, isConnected, printerService, t]);

  const handleSelectPrinter = useCallback(
    (device: SelectedPrinter | null) => {
      setSelectedPrinter(device);
    },
    [],
  );

  return {
    devices,
    scanning,
    printing,
    connecting,
    connectingDeviceId,
    selectedPrinter,
    isConnected,
    getListDevices,
    handleConnectPrinter,
    handleDisconnectPrinter,
    printTestReceipt,
    handleSelectPrinter,
    syncSavedPrinter
  };
};
