import React, { useEffect } from 'react';
import {
  View,
  Text,
  StatusBar,
  Alert,
  AppState,
  AppStateStatus,
} from 'react-native';
import { Provider } from 'react-redux';
import store from './src/redux/store';
import RootNavigator from './src/navigation/RootNavigator';

import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { ViewMoreProvider } from './src/contexts/ViewMoreContext';
import { CollapseProvider } from './src/contexts/CollapseContext';
import {
  OfflineModeProvider,
  useOfflineMode,
} from './src/contexts/OfflineMode';

import Database from './src/database/database';
import PrinterService from './src/utils/handlePrint';
import { ensureBluetoothPermissions } from './src/utils/printerPermissions';
// import {
//   Dynatrace,
//   DataCollectionLevel,
//   UserPrivacyOptions,
// } from '@dynatrace/react-native-plugin';

import {
  setLogoutFunction,
  setShowAlertFunction,
} from './src/services/ApiClient/ApiClient';
import { LanguageProvider } from './src/contexts/LanguageContext';
import { FontSizeProvider } from './src/contexts/FontSizeContext';
import { StoreIdProvider } from './src/contexts/StoreIdContext';
import { CustomerProvider } from './src/contexts/CustomerContext';
import { CashierProvider } from './src/contexts/CashierContext';
import { CurrencyProvider } from './src/contexts/CurrencyContext';
import { PermissionProvider } from './src/contexts/PermissionContext';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { TransactionReportProvider } from './src/contexts/TransactionReportContext-new';
import { ProductReportProvider } from './src/contexts/ProductReportContext-new';
import { IncomeReportProvider } from './src/contexts/IncomeReportContext-new';
import { QueryProvider } from './src/providers/QueryProvider';
import { DashboardFilterProvider } from './src/hooks/useDashboardFilter';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import BootSplash from 'react-native-bootsplash';

const AppProviders = ({ children }: { children: any }) => (
  <QueryProvider>
    <LanguageProvider>
      <FontSizeProvider>
        <CurrencyProvider>
          <DashboardFilterProvider>
            <Provider store={store}>
              <StoreIdProvider>
                <AuthProvider>
                  <PermissionProvider>
                    <OfflineModeProvider>
                      <CustomerProvider>
                      <CashierProvider>
                      <CollapseProvider>
                            <TransactionReportProvider>
                              <ProductReportProvider>
                                <IncomeReportProvider>
                                  <ViewMoreProvider>
                                            {children}
                                  </ViewMoreProvider>
                                </IncomeReportProvider>
                              </ProductReportProvider>
                            </TransactionReportProvider>
                      </CollapseProvider>
                      </CashierProvider>
                      </CustomerProvider>
                    </OfflineModeProvider>
                  </PermissionProvider>
                </AuthProvider>
              </StoreIdProvider>
            </Provider>
          </DashboardFilterProvider>
        </CurrencyProvider>
      </FontSizeProvider>
    </LanguageProvider>
  </QueryProvider>
);

const AppContent = () => {
  const { logout } = useAuth();

  // let privacyConfig = new UserPrivacyOptions(
  //   DataCollectionLevel.UserBehavior,
  //   true,
  // );
  // Dynatrace.applyUserPrivacyOp2tions(privacyConfig);

  useEffect(() => {
    const initializeApp = async () => {
      await Database.getInstance().initializeDatabase();
    };

    initializeApp()
      .catch(() => {
        // Keep init errors from blocking splash hide.
      })
      .finally(() => {
        console.log("BootSplash run");
        BootSplash.hide({ fade: true });
      });
  }, []);

  // Printer auto-reconnect on app start/foreground
  // useEffect(() => {
  //   const handleAppStateChange = async (nextAppState: AppStateStatus) => {
  //     if (nextAppState === 'active') {
  //       console.log('📱 App became active, attempting printer reconnect...');

  //       try {
  //         // Request Bluetooth permissions silently
  //         const hasPermissions = await ensureBluetoothPermissions();

  //         if (hasPermissions) {
  //           // Delay to ensure Bluetooth subsystem is ready
  //           await new Promise<void>(resolve => setTimeout(resolve, 1000));

  //           // Attempt to restore printer connection
  //           const printerService = PrinterService.getInstance();
  //           await printerService.restoreConnection();
  //         } else {
  //           console.log('Bluetooth permissions not granted');
  //         }
  //       } catch (error) {
  //         // Silent fail - don't disrupt user experience
  //       }
  //     }
  //   };

  //   // Run on mount
  //   handleAppStateChange('active');

  //   // Listen for app state changes
  //   const subscription = AppState.addEventListener('change', handleAppStateChange);

  //   return () => {
  //     subscription.remove();
  //   };
  // }, []);

  useEffect(() => {
    setLogoutFunction(logout);
    setShowAlertFunction((title, message, onConfirm) => {
      Alert.alert(
        title,
        message,
        [
          {
            text: 'OK',
            onPress: onConfirm,
          },
        ],
        { cancelable: false },
      );
    });
  }, [logout]);

  return <RootNavigator />;
};

const App = () => {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <AppProviders>
          <View style={{ flex: 1 }}>
            <AppContent />
          </View>
        </AppProviders>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
};

export default App;
