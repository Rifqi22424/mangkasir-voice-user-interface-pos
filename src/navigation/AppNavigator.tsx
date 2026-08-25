import React, { useEffect } from 'react';
import { AppState, AppStateStatus, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  createStackNavigator,
  TransitionPresets,
} from '@react-navigation/stack';

// Navigators
import DrawerNavigator from './DrawerNavigator';

// Types
import { RootStackParamList } from './RootParamList';

// Hooks
import useAppInitialization from '../hooks/useAppInitialization';

// Constants
import Colors from '../contants/Colors';

// Auth Screens
import ForgetPassword from '../screens/AuthScreen/ForgetPassword';
import OAuthProfileSetup from '../screens/AuthScreen/OAuthProfileSetup';

// Main Stack Screens
import Notification from '../screens/StackScreen/notification';
import OrderDetail from '../screens/StackScreen/orderDetail';
import SuccessTransaction from '../screens/StackScreen/successTransaction';
import ChooseStore from '../screens/StackScreen/chooseStore';
import VoiceTestingScreen from '../screens/VoiceTestingScreen';
// import ChoseLangAuth from '../screens/StackScreen/choseLangAuth';

// Product Screens
import AddProduct from '../screens/StackScreen/ProductAction/addProduct';
import EditProduct from '../screens/StackScreen/ProductAction/editProduct';
import ScanBarcode from '../screens/StackScreen/scanBarcode/ScanBarcode';
import ScanEditByBarcode from '../screens/StackScreen/scanBarcode/ScanEditByBarcode';
import ScanAddBarcodeEditScreen from '../screens/StackScreen/scanBarcode/ScanAddBarcodeEditScreen';

// Financial Screens
import Tax from '../screens/StackScreen/tax';
import Discount from '../screens/StackScreen/discount';
import PaymentMethod from '../screens/StackScreen/paymentMethod';
import Printer from '../screens/StackScreen/Printer';

// Report Screens
import IncomeReport from '../screens/StackScreen/Report/IncomeReport';
import TransactionReport from '../screens/StackScreen/Report/transactionReport';
import TransactionReportDetail from '../screens/StackScreen/Report/transactionReport/TransactionReportDetail';

// Transaction Screens
import HistoryTransactionScreen from '../screens/TabScreen/historyTransaction';
import DetailInvoice from '../screens/TabScreen/historyTransaction/detail';

// Account & Settings Screens
import ResetPassword from '../screens/StackScreen/ResetPassword';
import AccountInformation from '../screens/StackScreen/AccountInformation';

// Support Screens
import Faq from '../screens/StackScreen/Faq';
import ContactUs from '../screens/StackScreen/contactUs';
import UserGuide from '../screens/StackScreen/userGuide';
import PrinterService from '../utils/handlePrint';
import { ensureBluetoothPermissions } from '../utils/printerPermissions';
import StockInScreen from '../screens/StackScreen/StockIn';
import StockOutScreen from '../screens/StackScreen/StockOut';
import AddStockInScreen from '../screens/StackScreen/StockIn/addStockIn/AddStockin';
import AddStockOutScreen from '../screens/StackScreen/StockOut/addStockOut/AddStockOut';
import OverViewStock from '../screens/StackScreen/StockIn/overViewDetail';
import OverViewStockOut from '../screens/StackScreen/StockOut/overviewDetail';
import StockInDetailScreen from '../screens/StackScreen/StockIn/detail';
import StockOutDetailScreen from '../screens/StackScreen/StockOut/detail';
import ProductReport from '../screens/StackScreen/Report/productReport';
import ProductReportDetail from '../screens/StackScreen/Report/productReport/ProductReportDetail';
import CategoryManagement from '../screens/StackScreen/CategoryManagement';
import IncomeReportDetail from '../screens/StackScreen/Report/IncomeReport/IncomeReportDetail';
import useCheckInternet from '../hooks/useCheckInternet';
import { useOfflineMode } from '../contexts/OfflineMode';
import { useStoreId } from '../contexts/StoreIdContext';
import useFetchProducts from '../services/Product/useFetchProduct';
// import CategoryStoreCash from '../screens/DrawerScreen/StoreCash/screens/CategoryStoreCash';
import CashCategoryManagement from '../screens/StackScreen/CashCategoryManagement';

const Stack = createStackNavigator<RootStackParamList>();

const AppNavigator = () => {
  const { hasInternet } = useCheckInternet();
  const { isOfflineMode } = useOfflineMode();
  const { storeId } = useStoreId();
  const { fetchProducts } = useFetchProducts();

  useAppInitialization();

  useEffect(() => {
    fetchProducts();
  }, [isOfflineMode, storeId]);

  useEffect(() => {
    let mounted = true;
    const printerService = PrinterService.getInstance();

    const tryAutoReconnect = async () => {
      try {
        // Request permissions silently
        const hasPermissions = await ensureBluetoothPermissions();

        if (hasPermissions && mounted) {
          // Attempt to restore connection
          const success = await printerService.restoreConnection();

          if (success) {
            console.log('Printer auto-reconnected on app start');
          } else {
            console.log('No printer to auto-reconnect');
          }
        }
      } catch (error) {
        console.warn('Auto-reconnect error:', error);
      }
    };

    // Try reconnect on mount
    setTimeout(() => {
      tryAutoReconnect();
    }, 800);

    // Listen for app state changes (foreground/background)
    const subscription = AppState.addEventListener(
      'change',
      (nextAppState: AppStateStatus) => {
        if (nextAppState === 'active' && mounted) {
          tryAutoReconnect();
        }
      },
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.primary} />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          ...TransitionPresets.SlideFromRightIOS,
        }}
        initialRouteName="Main"
      >
        {/* Store-related Screens */}
        <Stack.Screen name="ChooseStore" component={ChooseStore} />
        <Stack.Screen name="VoiceTesting" component={VoiceTestingScreen} />

        {/* Main Screens */}
        <Stack.Screen name="Main" component={DrawerNavigator} />
        <Stack.Screen name="Notification" component={Notification} />
        <Stack.Screen name="OrderDetail" component={OrderDetail} />
        <Stack.Screen
          name="SuccessTransaction"
          component={SuccessTransaction}
        />
        <Stack.Screen
          name="HistoryTransaction"
          component={HistoryTransactionScreen}
        />
        <Stack.Screen name="DetailInvoice" component={DetailInvoice} />

        {/* Product Screens */}
        <Stack.Screen name="AddProduct" component={AddProduct} />
        <Stack.Screen name="EditProduct" component={EditProduct} />
        <Stack.Screen name="ScanBarcode" component={ScanBarcode} />
        <Stack.Screen name="ScanEditByBarcode" component={ScanEditByBarcode} />
        <Stack.Screen
          name="ScanAddBarcodeEditScreen"
          component={ScanAddBarcodeEditScreen}
        />

        {/* Category Product Screens */}
        <Stack.Screen name="ManageCategory" component={CategoryManagement}/>

        {/* Financial Screens */}
        <Stack.Screen name="Tax" component={Tax} />
        <Stack.Screen name="Discount" component={Discount} />
        <Stack.Screen name="PaymentMethod" component={PaymentMethod} />
        <Stack.Screen name="Printer" component={Printer} />

        {/* Report Screens */}
        <Stack.Screen name="ProductReport" component={ProductReport} />
        <Stack.Screen name="IncomeReport" component={IncomeReport} />
        <Stack.Screen name="TransactionReport" component={TransactionReport} />
        <Stack.Screen
          name="TransactionReportDetail"
          component={TransactionReportDetail}
        />
        <Stack.Screen
          name="ProductReportDetail"
          component={ProductReportDetail}
        />
        <Stack.Screen
          name="IncomeReportDetail"
          component={IncomeReportDetail}
        />
        {/* Auth Screens */}
        <Stack.Screen name="ForgetPassword" component={ForgetPassword} />
        <Stack.Screen name="OAuthProfileSetup" component={OAuthProfileSetup} />
        {/* <Stack.Screen name="ChoseLangAuth" component={ChoseLangAuth} /> */} 

        {/* Account Screens */}
        <Stack.Screen name="ResetPassword" component={ResetPassword} />
        <Stack.Screen
          name="AccountInformation"
          component={AccountInformation}
        />

        {/* Support & Other Screens */}
        <Stack.Screen name="FAQ" component={Faq} />
        <Stack.Screen name="ContactUs" component={ContactUs} />
        <Stack.Screen name="UserGuide" component={UserGuide} />

        {/* Stock Management Screens */}
        <Stack.Screen name="StockInScreen" component={StockInScreen} />
        <Stack.Screen name="StockOutScreen" component={StockOutScreen} />
        <Stack.Screen name="AddStockInScreen" component={AddStockInScreen} />
        <Stack.Screen name="AddStockOutScreen" component={AddStockOutScreen} />
        <Stack.Screen name="OverviewStockIn" component={OverViewStock} />
        <Stack.Screen name="OverviewStockOut" component={OverViewStockOut} />
        <Stack.Screen
          name="StockInDetailScreen"
          component={StockInDetailScreen}
        />
        <Stack.Screen
          name="StockOutDetailScreen"
          component={StockOutDetailScreen}
        />

        {/* Store Cash Screens */}
        {/* <Stack.Screen name="CategoryStoreCash" component={CategoryStoreCash} /> */}
        <Stack.Screen name="ManageCashCategory" component={CashCategoryManagement} />
      </Stack.Navigator>
    </SafeAreaView>
  );
};

const styles = {
  container: {
    flex: 1,
    backgroundColor: Colors.tertiary,
  },
};

export default AppNavigator;
