// import React, {useState, useEffect, useCallback} from 'react';
// import {
//   View,
//   Text,
//   TouchableOpacity,
//   SafeAreaView,
//   StyleSheet,
//   StatusBar,
//   Alert,
//   ActivityIndicator,
//   Platform,
//   PermissionsAndroid,
//   ToastAndroid,
//   Dimensions,
//   ScrollView,
// } from 'react-native';
// import {
//   BLEPrinter,
//   NetPrinter,
//   IBLEPrinter,
//   INetPrinter,
//   ColumnAlignment,
//   COMMANDS,
// } from 'react-native-thermal-receipt-printer-image-qr';
// import {Picker} from '@react-native-picker/picker';
// import Input from '../../../components/element/Input/Input';
// import {GlobalStyles} from '../../../contants/GlobalStyles';
// import Colors from '../../../contants/Colors';
// import {useDimensions} from '../../../utils/dimensi';
// import {useTranslation} from 'react-i18next';
// import {useNavigation} from '@react-navigation/native';
// import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
// import { SafeAreaProvider } from 'react-native-safe-area-context';

// // Types
// interface SelectedPrinter extends Partial<IBLEPrinter & INetPrinter> {
//   printerType?: keyof typeof printerList;
// }

// interface TransactionData {
//   transactionNumber: string;
//   date: string;
//   cashier: string;
//   customer?: string;
//   items: Array<{
//     id: string;
//     name: string;
//     quantity: number;
//     price: number;
//     total: number;
//     notes?: string;
//   }>;
//   subtotal: number;
//   tax?: number;
//   discount?: number;
//   grandTotal: number;
//   paymentMethod: string;
//   cashReceived?: number;
//   change?: number;
// }

// interface StoreData {
//   name: string;
//   address: string;
//   phone: string;
//   currency: string;
// }

// const printerList: Record<string, any> = {
//   ble: BLEPrinter,
//   net: NetPrinter,
// };

// type Permission =
//   (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS];

// const deviceWidth = Dimensions.get('window').width;

// const Printer = () => {
//   const {t} = useTranslation();
//   const navigation = useNavigation();
//   const {isTablet} = useDimensions();

//   // States
//   const [selectedValue, setSelectedValue] =
//     useState<keyof typeof printerList>('ble');
//   const [devices, setDevices] = useState<any[]>([]);
//   const [loading, setLoading] = useState(false);
//   const [printing, setPrinting] = useState(false);
//   const [selectedPrinter, setSelectedPrinter] = useState<SelectedPrinter>({});
//   const [isConnected, setIsConnected] = useState(false);
//   const [netPrinterConfig, setNetPrinterConfig] = useState({
//     device_name: 'Network Printer',
//     host: '192.168.1.100',
//     port: '9100',
//   });

//   // Validation errors
//   const [errors, setErrors] = useState({
//     host: '',
//     port: '',
//   });

//   // Request permissions with better error handling
//   const requestPermissions = async (): Promise<boolean> => {
//     if (Platform.OS === 'android') {
//       try {
//         const apiLevel = Platform.Version as number;
//         let permissionConstants: Permission[] = [];

//         if (apiLevel >= 31) {
//           permissionConstants = [
//             PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
//             PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
//             PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
//           ];
//         } else {
//           permissionConstants = [
//             PermissionsAndroid.PERMISSIONS.BLUETOOTH,
//             PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADMIN,
//             PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
//           ];
//         }

//         // Filter out undefined permissions
//         const validPermissions = permissionConstants.filter(
//           permission => permission,
//         );

//         if (validPermissions.length === 0) {
//           console.warn('No valid permissions found');
//           return false;
//         }

//         const results = await PermissionsAndroid.requestMultiple(
//           validPermissions,
//         );
//         const allGranted = Object.values(results).every(
//           result => result === PermissionsAndroid.RESULTS.GRANTED,
//         );

//         if (!allGranted) {
//           Alert.alert(
//             t('printer.permissionsRequiredTitle'),
//             t('printer.permissionsRequiredMessage'),
//           );
//           return false;
//         }
//         return true;
//       } catch (error) {
//         console.error('Permission error:', error);
//         Alert.alert(
//           t('global.error'),
//           t('printer.requestPermissionsFailed'),
//         );
//         return false;
//       }
//     }
//     return true;
//   };

//   // Enhanced IP validation
//   const validateNetworkConfig = (): boolean => {
//     const newErrors = {host: '', port: ''};
//     let isValid = true;

//     // Validate host
//     if (!netPrinterConfig.host.trim()) {
//       newErrors.host = t('printer.validation.ipRequired');
//       isValid = false;
//     } else {
//       // Enhanced IP validation
//       const ipRegex =
//         /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
//       if (!ipRegex.test(netPrinterConfig.host.trim())) {
//         newErrors.host = t('printer.validation.invalidIp');
//         isValid = false;
//       }
//     }

//     // Validate port
//     if (!netPrinterConfig.port.trim()) {
//       newErrors.port = t('printer.validation.portRequired');
//       isValid = false;
//     } else {
//       const port = parseInt(netPrinterConfig.port);
//       if (isNaN(port) || port < 1 || port > 65535) {
//         newErrors.port = t('printer.validation.invalidPort');
//         isValid = false;
//       }
//     }

//     setErrors(newErrors);
//     return isValid;
//   };

//   // Enhanced device list with error handling
//   const getListDevices = async () => {
//     try {
//       const Printer = printerList[selectedValue];

//       if (!Printer) {
//         throw new Error('Invalid printer type selected');
//       }

//       if (selectedValue === 'net') {
//         await Printer.init();
//         setLoading(false);
//         return;
//       }

//       await Printer.init();
//       const results = await Printer.getDeviceList();

//       if (results && Array.isArray(results)) {
//         setDevices(
//           results.map((item: any) => ({
//             ...item,
//             printerType: selectedValue,
//             // Ensure required fields exist
//             device_name: item.device_name || item.name || 'Unknown Device',
//             inner_mac_address: item.inner_mac_address || item.address,
//           })),
//         );
//       } else {
//         setDevices([]);
//         ToastAndroid.show(t('printer.noDevicesFound'), ToastAndroid.SHORT);
//       }
//     } catch (error) {
//       console.error('Get devices error:', error);
//       setDevices([]);
//       const errorMessage =
//         error instanceof Error ? error.message : String(error);
//       Alert.alert(
//         t('global.error'),
//         t('printer.scanFailed', {error: errorMessage}),
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   // Enhanced connection handling
//   const handleConnectPrinter = async () => {
//     setLoading(true);

//     try {
//       const hasPermissions = await requestPermissions();
//       if (!hasPermissions) {
//         return;
//       }

//       switch (selectedValue) {
//         case 'ble':
//           if (!selectedPrinter?.inner_mac_address) {
//             Alert.alert(
//               t('global.error'),
//               t('printer.selectBleFirst'),
//             );
//             return;
//           }

//           await BLEPrinter.connectPrinter(selectedPrinter.inner_mac_address);
//           setIsConnected(true);
//           ToastAndroid.show(t('printer.bleConnected'), ToastAndroid.SHORT);
//           break;

//         case 'net':
//           if (!validateNetworkConfig()) {
//             return;
//           }

//           const status = await NetPrinter.connectPrinter(
//             netPrinterConfig.host.trim(),
//             parseInt(netPrinterConfig.port),
//           );

//           setIsConnected(true);
//           const connectedHost = status.host || netPrinterConfig.host;
//           Alert.alert(
//             t('global.success'),
//             t('printer.networkConnectedWithHost', {host: connectedHost}),
//           );
//           break;

//         default:
//           throw new Error('Invalid printer type');
//       }
//     } catch (error) {
//       console.error('Connection error:', error);
//       setIsConnected(false);
//       const errorMessage =
//         error instanceof Error ? error.message : String(error);
//       Alert.alert(
//         t('printer.connectionFailedTitle'),
//         t('printer.connectionFailed', {error: errorMessage}),
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   // Disconnect printer
//   const handleDisconnectPrinter = async () => {
//     try {
//       const Printer = printerList[selectedValue];
//       await Printer.closeConn();
//       setIsConnected(false);
//       ToastAndroid.show(
//         t('printer.printerDisconnected'),
//         ToastAndroid.SHORT,
//       );
//     } catch (error) {
//       console.error('Disconnect error:', error);
//     }
//   };

//   // Enhanced format currency
//   const formatCurrency = (amount: number, currency: string = 'IDR'): string => {
//     try {
//       if (currency === 'IDR') {
//         return `Rp ${amount.toLocaleString('id-ID')}`;
//       }
//       return `${currency} ${amount.toLocaleString()}`;
//     } catch (error) {
//       return `${currency} ${amount}`;
//     }
//   };

//   // Enhanced print test receipt with error handling
//   const printTestReceipt = async () => {
//     if (!isConnected) {
//       Alert.alert(
//         t('global.error'),
//         t('printer.connectPrinterFirst'),
//       );
//       return;
//     }

//     setPrinting(true);

//     try {
//       const Printer = printerList[selectedValue];

//       // Test connectivity first
//       const testText = '<C><B>MKASIR TEST RECEIPT</B></C>\n';
//       await Printer.printText(testText, {cut: false});

//       // Continue with full receipt
//       await Printer.printText(
//         '<C>Test Date: ' + new Date().toLocaleString('id-ID') + '</C>\n',
//         {cut: false},
//       );
//       await Printer.printText('<C>============================</C>\n', {
//         cut: false,
//       });
//       await Printer.printText('Test Item 1                x2   Rp 20,000\n', {
//         cut: false,
//       });
//       await Printer.printText('Test Item 2                x1   Rp 15,000\n', {
//         cut: false,
//       });
//       await Printer.printText('<C>============================</C>\n', {
//         cut: false,
//       });
//       await Printer.printText('<C><B>TOTAL: Rp 35,000</B></C>\n', {cut: false});
//       await Printer.printText('<C>Terima kasih!</C>\n', {cut: false});
//       await Printer.printText('<C>Powered by MKASIR</C>\n\n\n', {cut: true});

//       ToastAndroid.show(t('printer.testPrintSuccess'), ToastAndroid.SHORT);
//     } catch (error) {
//       console.error('Print error:', error);
//       const errorMessage =
//         error instanceof Error ? error.message : String(error);
//       Alert.alert(
//         t('printer.printErrorTitle'),
//         t('printer.printFailed', {error: errorMessage}),
//       );
//       // Check if connection is still valid
//       setIsConnected(false);
//     } finally {
//       setPrinting(false);
//     }
//   };

//   // Enhanced detailed bill printing
//   const printDetailedBill = async () => {
//     if (!isConnected) {
//       Alert.alert(
//         t('global.error'),
//         t('printer.connectPrinterFirst'),
//       );
//       return;
//     }

//     setPrinting(true);

//     try {
//       const Printer = printerList[selectedValue];

//       const testTransaction: TransactionData = {
//         transactionNumber: 'TRX001',
//         date: new Date().toLocaleString('id-ID'),
//         cashier: 'Admin',
//         customer: 'Walk-in Customer',
//         items: [
//           {
//             id: '1',
//             name: 'Kopi Americano',
//             quantity: 2,
//             price: 15000,
//             total: 30000,
//             notes: 'Less sugar',
//           },
//           {
//             id: '2',
//             name: 'Croissant',
//             quantity: 1,
//             price: 25000,
//             total: 25000,
//           },
//         ],
//         subtotal: 55000,
//         tax: 5500,
//         discount: 0,
//         grandTotal: 60500,
//         paymentMethod: 'Cash',
//         cashReceived: 100000,
//         change: 39500,
//       };

//       const storeData: StoreData = {
//         name: 'MKASIR STORE',
//         address: 'Jl. Contoh No. 123, Jakarta',
//         phone: '021-12345678',
//         currency: 'IDR',
//       };

//       const BOLD_ON = COMMANDS.TEXT_FORMAT.TXT_BOLD_ON;
//       const BOLD_OFF = COMMANDS.TEXT_FORMAT.TXT_BOLD_OFF;
//       const CENTER = COMMANDS.TEXT_FORMAT.TXT_ALIGN_CT;
//       const LEFT = COMMANDS.TEXT_FORMAT.TXT_ALIGN_LT;

//       // Header
//       await Printer.printText(
//         `${CENTER}${BOLD_ON}${storeData.name}${BOLD_OFF}\n`,
//       );
//       await Printer.printText(`${CENTER}${storeData.address}\n`);
//       await Printer.printText(`${CENTER}Tel: ${storeData.phone}\n`);
//       await Printer.printText(`${CENTER}${COMMANDS.HORIZONTAL_LINE.HR_80MM}\n`);

//       // Transaction info
//       await Printer.printText(
//         `${LEFT}No. Transaksi: ${testTransaction.transactionNumber}\n`,
//       );
//       await Printer.printText(`${LEFT}Tanggal: ${testTransaction.date}\n`);
//       await Printer.printText(`${LEFT}Kasir: ${testTransaction.cashier}\n`);
//       await Printer.printText(`${CENTER}${COMMANDS.HORIZONTAL_LINE.HR_80MM}\n`);

//       // Items header
//       await Printer.printText(`${CENTER}${BOLD_ON}DAFTAR ITEM${BOLD_OFF}\n`);
//       await Printer.printText(
//         `${CENTER}${COMMANDS.HORIZONTAL_LINE.HR3_80MM}\n`,
//       );

//       // Print items using columns
//       const columnAlignment = [
//         ColumnAlignment.LEFT,
//         ColumnAlignment.CENTER,
//         ColumnAlignment.RIGHT,
//       ];
//       const columnWidth = [20, 8, 20];

//       const header = ['Item', 'Qty', 'Total'];
//       await Printer.printColumnsText(header, columnWidth, columnAlignment, [
//         `${BOLD_ON}`,
//         '',
//         '',
//       ]);
//       await Printer.printText(
//         `${CENTER}${COMMANDS.HORIZONTAL_LINE.HR3_80MM}\n`,
//       );

//       for (const item of testTransaction.items) {
//         const itemName =
//           item.name.length > 18
//             ? item.name.substring(0, 15) + '...'
//             : item.name;
//         const row = [
//           itemName,
//           `x${item.quantity}`,
//           formatCurrency(item.total, storeData.currency),
//         ];
//         await Printer.printColumnsText(row, columnWidth, columnAlignment, [
//           `${BOLD_OFF}`,
//           '',
//           '',
//         ]);

//         if (item.notes) {
//           await Printer.printText(`  Note: ${item.notes}\n`);
//         }
//       }

//       // Totals
//       await Printer.printText(`${CENTER}${COMMANDS.HORIZONTAL_LINE.HR_80MM}\n`);
//       await Printer.printText(
//         `${LEFT}Subtotal: ${formatCurrency(
//           testTransaction.subtotal,
//           storeData.currency,
//         )}\n`,
//       );

//       if (testTransaction.tax && testTransaction.tax > 0) {
//         await Printer.printText(
//           `${LEFT}Pajak: ${formatCurrency(
//             testTransaction.tax,
//             storeData.currency,
//           )}\n`,
//         );
//       }

//       await Printer.printText(
//         `${LEFT}${BOLD_ON}TOTAL: ${formatCurrency(
//           testTransaction.grandTotal,
//           storeData.currency,
//         )}${BOLD_OFF}\n`,
//       );

//       // Payment info
//       await Printer.printText(
//         `${LEFT}Metode Bayar: ${testTransaction.paymentMethod}\n`,
//       );
//       if (testTransaction.cashReceived) {
//         await Printer.printText(
//           `${LEFT}Bayar: ${formatCurrency(
//             testTransaction.cashReceived,
//             storeData.currency,
//           )}\n`,
//         );
//         if (testTransaction.change && testTransaction.change > 0) {
//           await Printer.printText(
//             `${LEFT}Kembalian: ${formatCurrency(
//               testTransaction.change,
//               storeData.currency,
//             )}\n`,
//           );
//         }
//       }

//       // Footer
//       await Printer.printText(`${CENTER}${COMMANDS.HORIZONTAL_LINE.HR_80MM}\n`);
//       await Printer.printText(`${CENTER}TERIMA KASIH ATAS KUNJUNGAN ANDA\n`);
//       await Printer.printText(`${CENTER}Powered by MKASIR\n\n\n`);

//       await Printer.printBill('', {beep: false, cut: true});

//       ToastAndroid.show(
//         t('printer.detailedPrintSuccess'),
//         ToastAndroid.SHORT,
//       );
//     } catch (error) {
//       console.error('Print error:', error);
//       const errorMessage =
//         error instanceof Error ? error.message : String(error);
//       Alert.alert(
//         t('printer.printErrorTitle'),
//         t('printer.printDetailedFailed', {error: errorMessage}),
//       );
//       setIsConnected(false);
//     } finally {
//       setPrinting(false);
//     }
//   };

//   // Enhanced printer type change
//   const handleChangePrinterType = async (type: keyof typeof printerList) => {
//     try {
//       // Disconnect current printer first
//       if (isConnected) {
//         await handleDisconnectPrinter();
//       }

//       setSelectedValue(type);
//       setSelectedPrinter({});
//       setDevices([]);
//       setErrors({host: '', port: ''});
//       setIsConnected(false);
//     } catch (error) {
//       console.error('Error changing printer type:', error);
//     }
//   };

//   // Handle network config changes with validation
//   const handleHostChange = (text: string) => {
//     const cleanText = text.trim();
//     setNetPrinterConfig({...netPrinterConfig, host: cleanText});
//     if (errors.host) {
//       setErrors({...errors, host: ''});
//     }
//   };

//   const handlePortChange = (text: string) => {
//     // Only allow numeric input for port
//     const numericText = text.replace(/[^0-9]/g, '');
//     setNetPrinterConfig({...netPrinterConfig, port: numericText});
//     if (errors.port) {
//       setErrors({...errors, port: ''});
//     }
//   };

//   // Connection status component
//   const renderConnectionStatus = () => (
//     <View style={styles.section}>
//       <Text style={styles.sectionTitle}>Connection Status</Text>
//       <View style={styles.statusContainer}>
//         <View
//           style={[
//             styles.statusIndicator,
//             isConnected ? styles.connected : styles.disconnected,
//           ]}>
//           <Text style={styles.statusText}>
//             {isConnected ? 'Connected' : 'Disconnected'}
//           </Text>
//         </View>
//         {isConnected && (
//           <TouchableOpacity
//             style={[
//               styles.button,
//               styles.buttonDanger,
//               {flex: 0, paddingHorizontal: 20},
//             ]}
//             onPress={handleDisconnectPrinter}>
//             <Text style={styles.buttonText}>Disconnect</Text>
//           </TouchableOpacity>
//         )}
//       </View>
//     </View>
//   );

//   // Render network printer input
//   const renderNetworkPrinter = () => (
//     <View style={styles.section}>
//       <Text style={styles.sectionTitle}>Network Printer Configuration</Text>

//       <Text style={styles.label}>Printer IP Address:</Text>
//       <Input
//         placeholder="192.168.1.100"
//         value={netPrinterConfig.host}
//         onChangeText={handleHostChange}
//         error={errors.host}
//         customStyle={styles.inputMargin}
//       />

//       <Text style={styles.label}>Port:</Text>
//       <Input
//         placeholder="9100"
//         value={netPrinterConfig.port}
//         onChangeText={handlePortChange}
//         type="numeric"
//         error={errors.port}
//         customStyle={styles.inputMargin}
//       />
//     </View>
//   );

//   // Render device picker with better error handling
//   const renderDevicePicker = () => (
//     <View style={styles.section}>
//       <Text style={styles.sectionTitle}>
//         Select {selectedValue.toUpperCase()} Printer:
//       </Text>
//       <View style={styles.pickerContainer}>
//         <Picker
//           selectedValue={selectedPrinter}
//           onValueChange={setSelectedPrinter}
//           style={styles.picker}>
//           <Picker.Item label="Select a printer..." value={{}} />
//           {devices.map((item: any, index) => (
//             <Picker.Item
//               key={`printer-item-${index}`}
//               label={item.device_name || 'Unknown Device'}
//               value={item}
//             />
//           ))}
//         </Picker>
//       </View>

//       {devices.length === 0 && !loading && (
//         <Text style={styles.noDevicesText}>
//           No devices found. Try scanning again.
//         </Text>
//       )}
//     </View>
//   );

//   useEffect(() => {
//     setLoading(true);
//     getListDevices();
//   }, [selectedValue]);

//   // Cleanup on unmount
//   useEffect(() => {
//     return () => {
//       if (isConnected) {
//         try {
//           const Printer = printerList[selectedValue];
//           Printer.closeConn();
//         } catch (error) {
//           console.log('Cleanup error:', error);
//         }
//       }
//     };
//   }, []);

//   const styles = StyleSheet.create({
//     container: {
//       flex: 1,
//       backgroundColor: '#f5f5f5',
//     },
//     header: {
//       backgroundColor: Colors.primary,
//       padding: 20,
//       paddingTop: 40,
//     },
//     headerTitle: {
//       color: 'white',
//       fontSize: 20,
//       fontWeight: 'bold',
//       textAlign: 'center',
//     },
//     section: {
//       backgroundColor: 'white',
//       margin: 10,
//       borderRadius: 10,
//       padding: 15,
//     },
//     sectionTitle: {
//       fontSize: 16,
//       fontWeight: 'bold',
//       marginBottom: 10,
//       color: Colors.primary,
//     },
//     label: {
//       fontSize: 14,
//       color: '#333',
//       marginBottom: 8,
//       marginTop: 15,
//       fontWeight: '500',
//     },
//     inputMargin: {
//       marginBottom: 5,
//     },
//     pickerContainer: {
//       borderWidth: 1,
//       borderColor: Colors.borderColor2,
//       borderRadius: 100,
//       backgroundColor: 'white',
//       overflow: 'hidden',
//     },
//     picker: {
//       height: 50,
//       color: '#333',
//     },
//     button: {
//       flexDirection: 'row',
//       height: 50,
//       backgroundColor: Colors.primary,
//       alignItems: 'center',
//       justifyContent: 'center',
//       borderRadius: 100,
//       marginVertical: 8,
//     },
//     buttonSecondary: {
//       backgroundColor: '#6c757d',
//     },
//     buttonSuccess: {
//       backgroundColor: '#28a745',
//     },
//     buttonDanger: {
//       backgroundColor: '#dc3545',
//     },
//     buttonDisabled: {
//       backgroundColor: '#ccc',
//     },
//     buttonText: {
//       color: 'white',
//       fontSize: 16,
//       fontWeight: 'bold',
//     },
//     loadingContainer: {
//       flex: 1,
//       justifyContent: 'center',
//       alignItems: 'center',
//     },
//     loadingText: {
//       marginTop: 10,
//       fontSize: 16,
//       color: '#666',
//     },
//     statusContainer: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       alignItems: 'center',
//     },
//     statusIndicator: {
//       paddingHorizontal: 12,
//       paddingVertical: 6,
//       borderRadius: 20,
//       flex: 1,
//       marginRight: 10,
//     },
//     connected: {
//       backgroundColor: '#d4edda',
//     },
//     disconnected: {
//       backgroundColor: '#f8d7da',
//     },
//     statusText: {
//       textAlign: 'center',
//       fontWeight: 'bold',
//       color: '#333',
//     },
//     noDevicesText: {
//       textAlign: 'center',
//       color: '#666',
//       fontStyle: 'italic',
//       marginTop: 10,
//     },
//   });

//   if (loading && selectedValue !== 'net') {
//     return (
//       <SafeAreaProvider style={styles.container}>
//         <StatusBar backgroundColor={Colors.primary} barStyle="dark-content" />
//         <View style={styles.loadingContainer}>
//           <ActivityIndicator size="large" color={Colors.primary} />
//           <Text style={styles.loadingText}>
//             Scanning for {selectedValue.toUpperCase()} devices...
//           </Text>
//         </View>
//       </SafeAreaProvider>
//     );
//   }

//   return (
//     <SafeAreaProvider style={styles.container}>
//       <StatusBar backgroundColor={Colors.primary} barStyle="dark-content" />

//       {/* <View style={styles.header}>
//         <Text style={styles.headerTitle}>Thermal Printer</Text>
//       </View>
//        */}
//       <View
//         style={{
//           paddingHorizontal: 10,
//         }}>
//         <HeaderScreen title="Printer" arrowgoBack />
//       </View>

//       <ScrollView showsVerticalScrollIndicator={false}>
//         {/* Connection Status */}
//         {renderConnectionStatus()}

//         {/* Printer Type Selection */}
//         <View style={styles.section}>
//           <Text style={styles.sectionTitle}>Select Printer Type:</Text>
//           <View style={styles.pickerContainer}>
//             <Picker
//               selectedValue={selectedValue}
//               onValueChange={handleChangePrinterType}
//               style={styles.picker}>
//               {Object.keys(printerList).map((item, index) => (
//                 <Picker.Item
//                   key={`printer-type-${index}`}
//                   label={item.toUpperCase()}
//                   value={item}
//                 />
//               ))}
//             </Picker>
//           </View>
//         </View>

//         {/* Printer Configuration */}
//         {selectedValue === 'net'
//           ? renderNetworkPrinter()
//           : renderDevicePicker()}

//         {/* Action Buttons */}
//         <View style={styles.section}>
//           <Text style={styles.sectionTitle}>Actions</Text>

//           {selectedValue !== 'net' && (
//             <TouchableOpacity
//               style={[styles.button, loading && styles.buttonDisabled]}
//               onPress={() => {
//                 setLoading(true);
//                 getListDevices();
//               }}
//               disabled={loading}>
//               <Text style={styles.buttonText}>
//                 {loading
//                   ? 'Scanning...'
//                   : `Scan ${selectedValue.toUpperCase()} Devices`}
//               </Text>
//             </TouchableOpacity>
//           )}

//           <TouchableOpacity
//             style={[
//               styles.button,
//               styles.buttonSuccess,
//               (loading || isConnected) && styles.buttonDisabled,
//             ]}
//             onPress={handleConnectPrinter}
//             disabled={loading || isConnected}>
//             <Text style={styles.buttonText}>
//               {isConnected ? 'Already Connected' : 'Connect Printer'}
//             </Text>
//           </TouchableOpacity>

//           <TouchableOpacity
//             style={[
//               styles.button,
//               styles.buttonSecondary,
//               (printing || !isConnected) && styles.buttonDisabled,
//             ]}
//             onPress={printTestReceipt}
//             disabled={printing || !isConnected}>
//             <Text style={styles.buttonText}>
//               {printing ? 'Printing...' : 'Print Test Receipt'}
//             </Text>
//           </TouchableOpacity>

//           {/* <TouchableOpacity
//             style={[
//               styles.button,
//               styles.buttonSecondary,
//               (printing || !isConnected) && styles.buttonDisabled,
//             ]}
//             onPress={printDetailedBill}
//             disabled={printing || !isConnected}>
//             <Text style={styles.buttonText}>
//               {printing ? 'Printing...' : 'Print Detailed Bill'}
//             </Text>
//           </TouchableOpacity> */}
//         </View>
//       </ScrollView>
//     </SafeAreaProvider>
//   );
// };

// export default Printer;
