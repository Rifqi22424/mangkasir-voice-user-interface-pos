import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Alert,
  ToastAndroid,
  Platform,
} from 'react-native';
import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import LottieView from 'lottie-react-native';
import { RouteProp, useRoute, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../../navigation/RootParamList';
import Colors from '../../../contants/Colors';
import ShareIcon from '../../../assets/svg/Share';
import PrintIcon from '../../../assets/svg/Print';
import { CartInterface } from '../../StackScreen/orderDetail';
import { useDimensions } from '../../../utils/dimensi';
import { useAuth } from '../../../contexts/AuthContext';
import { Invoice2 } from '../../../layouts/Invoice/invoiceStruk';
import { useTranslation } from 'react-i18next';
import { useStoreId } from '../../../contexts/StoreIdContext';
import useCheckInternet from '../../../hooks/useCheckInternet';
import { handleShare } from '../../../utils/handleShare';
import { usePrintInvoice } from '../../../hooks/usePrintInvoice';
import RefundIcon from '../../../assets/svg/refund';
import RefundModal from '../../../components/Modal/RefundModal';
import { postReturnTransaction } from '../../../services/refund/refundService';
import { useOfflineMode } from '../../../contexts/OfflineMode';
import { useQueryClient } from '@tanstack/react-query';
import { dashboardKeys } from '../../../hooks/useDashboard';
import { transactionKeys } from '../../../hooks/useTransactionQueries';
import { usePermissionCheck } from '../../../hooks/usePermissionCheck';

type DetailInvoiceRouteProps = RouteProp<RootStackParamList, 'DetailInvoice'>;

type InvoiceProps = {
  store?: string;
  tabName: string;
  totalAmount: string;
  totalAmountWithOutTaxDiscount: string;
  cart: CartInterface[];
  paymentAmount: string;
  changeAmount: string;
  date: string;
  transactionId: string;
  tax: any;
  discount: any;
};

type DetailInvoiceNavigationProp = StackNavigationProp<
  RootStackParamList,
  'DetailInvoice'
>;

const DetailInvoice = ({
  navigation,
}: {
  navigation: DetailInvoiceNavigationProp;
}) => {
  const route = useRoute<DetailInvoiceRouteProps>();
  const {
    id,
    cart,
    tabName,
    totalAmount,
    totalAmountWithOutTaxDiscount,
    paymentAmount,
    paymentMethod,
    changeAmount,
    date,
    transactionId,
    tax,
    discount,
    transactionGuid,
    storeId: routeStoreId,
    storeName: routeStoreName,
    storeAddress: routeStoreAddress,
    isFromOffline = false,
    isFromSuccessTransaction = false,
    voicePostAction,
    customer,
    flag
  } = route.params;

  const animationRef = useRef<LottieView | null>(null);
  const [loading, setLoading] = useState(false);
  const [invoiceReady, setInvoiceReady] = useState(false);
  const [showAnimation, setShowAnimation] = useState(
    isFromSuccessTransaction && !invoiceReady,
  );
  const invoiceRef = useRef<any>(null);
  const cartData: CartInterface[] = cart;
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [hasExecutedAutoAction, setHasExecutedAutoAction] = useState(false);

  // Hooks
  const { user, refreshUser } = useAuth();
  const { storeId: selectedStoreId } = useStoreId();
  const { t } = useTranslation();
  const { isTablet } = useDimensions();
  const { hasInternet } = useCheckInternet();
  const { isOfflineMode, setIsOfflineMode } = useOfflineMode();
  const queryClient = useQueryClient();
  const { canReturnTransaction } = usePermissionCheck();
  const { isPrinting, printerConfig, printInvoice } = usePrintInvoice({
    navigation,
  });

  // Computed values
  const defaultStoreAddress = t('detailOrder.defaultStoreAddress', {
    defaultValue: 'Alamat toko belum diatur',
  });

  const effectiveStoreId = routeStoreId ?? selectedStoreId;

  const storeName = useMemo(() => {
    if (routeStoreName && typeof routeStoreName === 'string') {
      const trimmed = routeStoreName.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }

    const stores = user?.stores || [];
    const matchedStore = stores.find(store => store.id === effectiveStoreId);
    return matchedStore?.name || 'MKASIR STORE';
  }, [routeStoreName, user, effectiveStoreId]);

  const storeAddress = useMemo(() => {
    const addressCandidates = [
      routeStoreAddress,
      user?.stores?.find(store => store.id === effectiveStoreId)?.address,
      user?.userData?.address,
    ];

    for (const candidate of addressCandidates) {
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate;
      }
    }

    return defaultStoreAddress;
  }, [routeStoreAddress, user, effectiveStoreId, defaultStoreAddress]);

  const fullname = route.params.cashierName || "Kasir";

  // Initialize component
  useEffect(() => {
    initializeComponent();
  }, []);

  useEffect(() => {
    const syncUserProfile = async () => {
      if (!hasInternet) {
        return;
      }
      try {
        await refreshUser();
      } catch (error) {
        console.error('Failed to refresh user profile:', error);
      }
    };
    syncUserProfile();
  }, [hasInternet, refreshUser]);

  useEffect(() => {
    setShowAnimation(isFromSuccessTransaction && !invoiceReady);
  }, [isFromSuccessTransaction, invoiceReady]);

  // Check invoice readiness when focused
  useFocusEffect(
    useCallback(() => {
      checkInvoiceReadiness();
    }, []),
  );

  // Initialize component data
  const initializeComponent = async () => {
    try {
      setLoading(true);

      setTimeout(() => {
        setInvoiceReady(true);
        setLoading(false);
      }, 1000);
    } catch (error) {
      console.error('Failed to initialize component:', error);
      setLoading(false);
    }
  };

  const checkInvoiceReadiness = () => {
    if (invoiceRef.current && cartData.length > 0) {
      setInvoiceReady(true);
    } else {
      setTimeout(checkInvoiceReadiness, 500);
    }
  };

  // Memoized so the voicePostAction auto-run effect below (which lists these
  // as dependencies) doesn't get a new function identity on every render —
  // an unmemoized handler here re-triggers the effect while the previous
  // call (esp. the native share sheet, which can stay open a while) is
  // still in flight, re-entering it before `hasExecutedAutoAction` is set
  // and causing a "Maximum update depth exceeded" render loop.
  const handlePrint = useCallback(async () => {
    if (!invoiceReady) {
      Alert.alert(t('global.warning'), t('invoice.invoiceNotReady'));
      return;
    }

    const invoiceData = {
      store: storeName || '',
      storeAddress,
      transactionId,
      date,
      cart: cartData,
      totalAmount,
      totalAmountWithOutTaxDiscount,
      paymentMethod: paymentMethod || 'Cash',
      changeAmount,
      tax: tax || 0,
      discount: discount || 0,
      paymentAmount:
        typeof paymentAmount === 'string'
          ? parseFloat(paymentAmount)
          : paymentAmount || 0,
      casier: fullname || '',
      customer: customer || '',
    };

    await printInvoice(invoiceData);
  }, [
    invoiceReady,
    storeName,
    storeAddress,
    transactionId,
    date,
    cartData,
    totalAmount,
    totalAmountWithOutTaxDiscount,
    paymentMethod,
    changeAmount,
    tax,
    discount,
    paymentAmount,
    fullname,
    customer,
    printInvoice,
    t,
  ]);

  const handleShareInvoice = useCallback(async () => {
    if (!invoiceReady) {
      Alert.alert(t('global.warning'), t('invoice.invoiceNotReady'));
      return;
    }

    try {
      await handleShare({ invoiceRef });
    } catch (error) {
      console.error('Share error:', error);
      Alert.alert(t('global.error'), t('invoice.failedToShareInvoice'));
    }
  }, [invoiceReady, t]);

  useEffect(() => {
    if (!invoiceReady || hasExecutedAutoAction || !voicePostAction) {
      return;
    }

    const runAutoAction = async () => {
      if (voicePostAction === 'print_receipt') {
        await handlePrint();
      } else if (voicePostAction === 'share_receipt') {
        await handleShareInvoice();
      }
      setHasExecutedAutoAction(true);
    };

    runAutoAction();
  }, [
    handlePrint,
    handleShareInvoice,
    hasExecutedAutoAction,
    invoiceReady,
    voicePostAction,
  ]);

  const handleNavigate = () => {
    if (isPrinting) {
      Alert.alert(
        t('invoice.printingInProgress'),
        t('invoice.waitForPrintingComplete'),
        [
          {
            text: t('global.wait'),
            style: 'cancel',
          },
          {
            text: t('global.forceExit'),
            onPress: () => navigation.canGoBack() && navigation.goBack(),
            style: 'destructive',
          },
        ],
      );
    } else {
      navigation.canGoBack() && navigation.goBack();
    }
  };

  const handleRefund = async (guid: string, reason: string) => {
    console.log('Initiating refund for GUID:', guid, 'with reason:', reason);
    if (!guid) {
      console.error('Refund attempted but transaction GUID is missing');
      Alert.alert(t('global.error'), t('historyTransaction.refundFailed'));
      return;
    }

    if (!hasInternet) {
      Alert.alert(t('global.error'), t('global.noConection'));
      return;
    }

    // setLoading(true);
    try {
      console.log('Refund request payload:', { transactionGuid: guid, reason });
      const res = await postReturnTransaction({
        transactionGuid: guid,
        reason,
      });

      queryClient.setQueriesData(
        { queryKey: dashboardKeys.all },
        (oldData: any) => {
          if (!oldData || typeof oldData !== 'object') {
            return oldData;
          }

          const transactionList = Array.isArray(oldData.transaction)
            ? oldData.transaction
            : [];

          const nextTransactionList = transactionList.filter(
            (trx: any) =>
              trx?.guid !== guid && trx?.transactionGuid !== guid,
          );

          if (nextTransactionList.length === transactionList.length) {
            return oldData;
          }

          const nextSubtotal = nextTransactionList.reduce(
            (total: number, trx: any) => total + (Number(trx?.subTotal) || 0),
            0,
          );

          return {
            ...oldData,
            transaction: nextTransactionList,
            salesAndIncome: {
              ...oldData.salesAndIncome,
              totalSales: nextTransactionList.length,
              subTotal: nextSubtotal,
            },
          };
        },
      );

      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: transactionKeys.all });

      console.log('Refund successful:', res);
      ToastAndroid.show(t('historyTransaction.refundSuccess'), ToastAndroid.SHORT);
      navigation.goBack();
    } catch (error: any) {
      console.error('Refund error:', error);
      const serverMessage =
        error?.response?.data?.message || error?.message || 'Unknown error';
      ToastAndroid.show(serverMessage || t('historyTransaction.refundFailed'), ToastAndroid.SHORT);
    } finally {
      setRefundModalOpen(false);
      // setLoading(false);
    }
  }

  // Loading state
  // if (loading) {
  //   return (
  //     <View style={styles.loadingContainer}>
  //       <ActivityIndicator size="large" color={Colors.primary} />
  //       <Text style={styles.loadingText}>{t('invoice.preparingInvoice')}</Text>
  //     </View>
  //   );
  // }

  return (
    <View style={styles.container}>
      {showAnimation && (
        <View style={styles.animationContainer}>
          <LottieView
            ref={animationRef}
            source={require('../../../assets/lottie/success.json')}
            autoPlay
            loop={false}
            style={styles.animation}
            onAnimationFinish={() => setShowAnimation(false)}
          />
          <Text style={styles.successText}>
            {t('detailOrder.paymentSuccess')}
          </Text>
        </View>
      )}
      {/* Invoice Container */}
      <View style={styles.invoiceContainer}>
        {/* Enhanced Invoice2 component */}
        <Invoice2
          t={t}
          tax={tax}
          discount={discount}
          fullName={fullname}
          totalAmountWithOutTaxDiscount={totalAmountWithOutTaxDiscount}
          ref={invoiceRef}
          storeAddress={storeAddress}
          cart={cartData}
          changeAmount={changeAmount}
          paymentAmount={paymentAmount}
          tabName={fullname}
          totalAmount={totalAmount}
          date={date}
          customer={customer}
          transactionId={transactionId}
          store={storeName}
          paymentMethod={paymentMethod}
          flag={flag}
        />
      </View>

      {/* Action Buttons */}
      <View style={styles.actionContainer}>
        <View style={styles.buttonRow}>
          {/* Share Button */}
          <TouchableOpacity
            onPress={handleShareInvoice}
            disabled={isPrinting || !invoiceReady}
            style={[
              styles.actionButton,
              {
                backgroundColor:
                  isPrinting || !invoiceReady ? '#ccc' : '#F5F9FE',
              },
            ]}
            activeOpacity={0.7}>
            <ShareIcon
              fill={isPrinting || !invoiceReady ? '#666' : Colors.primary}
            />
          </TouchableOpacity>

          {/* Print Button */}
          <TouchableOpacity
            onPress={handlePrint}
            disabled={isPrinting || !invoiceReady}
            style={[
              styles.actionButton,
              {
                backgroundColor:
                  isPrinting || !invoiceReady ? '#ccc' : '#F5F9FE',
              },
            ]}
            activeOpacity={0.7}>
            {isPrinting ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <PrintIcon fill={!invoiceReady ? '#666' : Colors.primary} />
            )}
          </TouchableOpacity>
          {
            !isOfflineMode && flag !== "cancel" && (
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: Colors.refundSecondary }]}
                onPress={() => {
                  if (!canReturnTransaction()) {
                    ToastAndroid.show(
                      'Kasir tidak dapat melakukan retur transaksi',
                      ToastAndroid.SHORT,
                    );
                    return;
                  }
                  setRefundModalOpen(true);
                }}>
                <RefundIcon width={24} height={24} fill="white" />
              </TouchableOpacity>
            )
          }

          {/* Back Button */}
          <Pressable
            onPress={handleNavigate}
            style={[
              styles.backButton,
              {
                backgroundColor: isPrinting ? '#ccc' : Colors.primary,
              },
            ]}
            android_ripple={{ color: 'rgba(255,255,255,0.2)' }}>
            <Text
              style={[
                styles.backButtonText,
                {
                  opacity: isPrinting ? 0.6 : 1,
                },
              ]}>
              {isFromSuccessTransaction ? t('historyTransaction.done') : t('global.back')}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Status Indicator */}
      {/* {!invoiceReady && (
        <View style={styles.statusIndicator}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.statusText}>Preparing invoice...</Text>
        </View>
      )} */}

      {/* Printer Status Indicator */}
      {/* {printerConfig && (
        <View style={styles.printerStatus}>
          <Text style={styles.printerStatusText}>
            Printer:{' '}
            {printerConfig.isConnected ? '🟢 Connected' : '🔴 Disconnected'}
          </Text>
        </View>
      )} */}
      <RefundModal
        modalOpen={refundModalOpen}
        setModalOpen={setRefundModalOpen}
        title={t('historyTransaction.refund')}
        handleAction={() => handleRefund(transactionGuid, refundReason)}
        reason={refundReason}
        setReason={setRefundReason}
        actionLabel={t('historyTransaction.refunding')}
      />
    </View>
  );
};

// Enhanced Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.tertiary,
  },
  animationContainer: {
    position: 'absolute',
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  animation: {
    width: 200,
    height: 200,
  },
  successText: {
    marginTop: 20,
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.green,
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.tertiary,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: Colors.secondary,
  },
  invoiceContainer: {
    flex: 1,
    width: Platform.select({
      ios: 384,
      android: 384,
    }),
    alignSelf: 'center',
  },
  actionContainer: {
    backgroundColor: 'white',
    paddingHorizontal: 18,
    paddingVertical: 10,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  actionButton: {
    width: 48,
    height: 42,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
    // elevation: 2,
    // shadowColor: '#000',
    // shadowOffset: {
    //   width: 0,
    //   height: 1,
    // },
    // shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  backButton: {
    paddingVertical: 12,
    borderRadius: 24,
    flex: 5,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  backButtonText: {
    color: 'white',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
  },
  statusIndicator: {
    position: 'absolute',
    top: 60,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    elevation: 3,
  },
  statusText: {
    marginLeft: 8,
    fontSize: 12,
    color: Colors.secondary,
  },
  printerStatus: {
    position: 'absolute',
    top: 100,
    right: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    elevation: 3,
  },
  printerStatusText: {
    fontSize: 11,
    color: Colors.secondary,
  },
  // Legacy styles for compatibility
  containerDash: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginBottom: 16,
  },
  roundEdge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F5F9FE',
    right: -30,
    position: 'absolute',
  },
  dashLine: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    height: 1,
    borderBottomWidth: 2,
    borderBottomColor: '#F5F5F5',
    borderStyle: 'dashed',
  },
});

export default DetailInvoice;
