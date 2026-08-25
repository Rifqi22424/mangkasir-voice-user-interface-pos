import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  StyleSheet,
  ToastAndroid,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Pressable,
  Keyboard,
} from 'react-native';
import { Divider } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PaymentMethodComponent from '../../components/Payment/PaymentMethodComponent';
import Colors from '../../contants/Colors';
import ButtonQty from '../../components/element/Button/ButtonQty';
import TransactionInfo from '../../components/TransactionInfo/TransactionInfo';
import { formattedPrice } from '../../utils/NumberFormat';
import { useReduxCart } from '../../redux/useReduxCart';
import generateGuid from '../../utils/generedGuid';
import { useAuth } from '../../contexts/AuthContext';
import useFetchTransaction from '../../services/transaction/useFetchTransaction';
import ShareIcon from '../../assets/svg/Share';
import usePaymentMethod from '../../hooks/usePaymentMethod';
import PrintIcon from '../../assets/svg/Print';
import { Invoice2 } from '../Invoice/invoiceStruk';
import { useTranslation } from 'react-i18next';
import useCheckInternet from '../../hooks/useCheckInternet';
import { useStoreId } from '../../contexts/StoreIdContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import {
  calculateAmounts,
  cleanCurrencyValue,
  formatCurrencyInput,
  getNumericValue,
} from '../../utils/transactionUtils';
import { handleShare } from '../../utils/handleShare';
import { useTransactionHandler } from '../../hooks/useTransactionHandler';
import useTaxDiscountSelection from '../../hooks/useTaxDiscountSelection';
import { useGlobalStyles } from '../../contants/GlobalStyles';
import TaxDiscountSection from '../../screens/StackScreen/orderDetail/components/TaxDiscountSection';
import TaxDiscountModal from '../../components/Modal/TaxDiscountModal';
import LottieView from 'lottie-react-native';
import DetailInvoiceTablet from '../../screens/TabScreen/historyTransaction/detailInvoiceTablet';
import InfoIcon from '../../assets/svg/InfoIcon';
import { useNavigation } from '@react-navigation/native';
import DatePickerInput from '../../components/element/DatePickerInput/DatePickerInput';
import type { ParsedVoiceCommand } from '../../utils/parseIntent';
import { executePaymentVoiceCommands } from '../../utils/voiceDevPaymentExecutor';
import { type StageMode } from '../../utils/voiceInteraction';
import { useVoiceConfirmation } from '../../hooks/useVoiceConfirmation';

interface TabletOrderProps {
  tabName: string;
  filteredCart: any[];
  getTotalPrice: () => number;
  tabs: any[];
  removeTab: (tabId: number) => void;
  voiceEnabled?: boolean;
  voiceActiveModule?: string;
  voiceCommands?: ParsedVoiceCommand[];
  voiceInteractionTick?: number;
  voiceTranscript?: string;
  voiceTranscriptVersion?: number;
  voiceStageTarget?: string | null;
  onVoiceStageHandled?: () => void;
  onStageChange?: (stage: StageMode) => void;
}

interface PerTabState {
  selectedPaymentMethod: number;
  selectedDiscount: string | undefined;
  nominalDiscount: number;
  resetDiscountKey: number;
  totalInputValue: string;
  transactionDate: Date;
}

const defaultTabState = (): PerTabState => ({
  selectedPaymentMethod: 1,
  selectedDiscount: undefined,
  nominalDiscount: 0,
  resetDiscountKey: 0,
  totalInputValue: '',
  transactionDate: new Date(),
});

const TabletOrder: React.FC<TabletOrderProps> = ({
  tabName,
  filteredCart,
  getTotalPrice,
  tabs,
  removeTab,
  voiceEnabled = false,
  voiceActiveModule,
  voiceCommands = [],
  voiceInteractionTick = 0,
  voiceTranscript = '',
  voiceTranscriptVersion = 0,
  voiceStageTarget = null,
  onVoiceStageHandled,
  onStageChange,
}) => {
  const { currency } = useCurrency();
  const { storeId } = useStoreId();
  const { hasInternet } = useCheckInternet();
  const { cart, setCart } = useReduxCart();
  const { user } = useAuth();
  const { fetchTransaction, getTransactionsOffline } = useFetchTransaction();
  const { findPaymentMethod } = usePaymentMethod();
  const { t } = useTranslation();
  const GlobalStyles = useGlobalStyles();
  const navigation = useNavigation<any>();

  // Payment state
  const [paymentAmount, setPaymentAmount] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<number>(1);
  const [changeAmount, setChangeAmount] = useState(0);
  const [isFirstInput, setIsFirstInput] = useState(true);
  const [selection, setSelection] = useState<
    { start: number; end: number } | undefined
  >();

  // Transaction state
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [transactionGuid, setTransactionGuid] = useState(generateGuid());
  const [successData, setSuccessData] = useState<any>(null);
  const [detailInvoiceData, setDetailInvoiceData] = useState<any>(null);
  const [discountModalVisible, setDiscountModalVisible] = useState(false);
  const [showAnimation, setShowAnimation] = useState(false);
  const animationRef = useRef<LottieView | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isPayInputFocused, setIsPayInputFocused] = useState(false);

  const invoiceRef = useRef(null);
  const tabStateMap = useRef<Map<number, PerTabState>>(new Map());
  const prevTabIdRef = useRef<number | undefined>(undefined);
  const tabStateToSaveRef = useRef<PerTabState>(defaultTabState());
  const tabId = tabs.find((tab: any) => tab.name === tabName)?.id;
  const filteredCartByTab = cart.filter(cartItem => cartItem.tabId === tabId);

  // Tax and discount selection (matching useOrderDetail)
  const {
    discountData,
    setSelectedDiscount,
    selectedDiscount,
    taxValue,
    taxName,
    discountName,
    discountValue,
  } = useTaxDiscountSelection();

  // console.log("discountData ", discountData);

  const [resetDiscountKey, setResetDiscountKey] = useState(0);
  const [nominalDiscount, setNominalDiscount] = useState(0);
  const [totalInputValue, setTotalInputValue] = useState('');
  const [isTotalInputFocused, setIsTotalInputFocused] = useState(false);
  const [transactionDate, setTransactionDate] = useState<Date>(new Date());

  console.log("transactionDate l1", transactionDate.getDate().toString());

  const onDateChange = (date: Date) => {
    if (date) {
      setTransactionDate(date);
    }
  };

  // Keep save-ref in sync with current per-tab state (runs every render)
  tabStateToSaveRef.current = {
    selectedPaymentMethod,
    selectedDiscount,
    nominalDiscount,
    resetDiscountKey,
    totalInputValue,
    transactionDate,
  };

  // Save/restore per-tab state when the active tab changes
  useEffect(() => {
    const prevTabId = prevTabIdRef.current;

    if (prevTabId === undefined) {
      // Initial mount — just record current tabId
      prevTabIdRef.current = tabId;
      return;
    }

    if (prevTabId !== tabId) {
      // Save departing tab's state
      tabStateMap.current.set(prevTabId, { ...tabStateToSaveRef.current });

      // Load arriving tab's state (or defaults)
      const saved = tabId !== undefined ? tabStateMap.current.get(tabId) : undefined;
      const state = saved ?? defaultTabState();

      setSelectedPaymentMethod(state.selectedPaymentMethod);
      setSelectedDiscount(state.selectedDiscount as undefined);
      setNominalDiscount(state.nominalDiscount);
      setResetDiscountKey(state.resetDiscountKey);
      setTotalInputValue(state.totalInputValue);
      setTransactionDate(state.transactionDate);

      prevTabIdRef.current = tabId;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId]);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', e => {
      setKeyboardHeight(e.endCoordinates.height);
    });

    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Sync voice stage with modal open/close state
  useEffect(() => {
    if (onStageChange) {
      onStageChange(modalOpen ? 'post_payment' : 'main');
    }
  }, [modalOpen, onStageChange]);

  const handleDiscountReset = () => {
    setSelectedDiscount(undefined);
    setResetDiscountKey(prev => prev + 1);
  };

  // Clear nominal discount when a percentage discount is selected
  useEffect(() => {
    if (selectedDiscount !== undefined) {
      setNominalDiscount(0);
      setTotalInputValue('');
    }
  }, [selectedDiscount]);

  // Calculate amounts (matching useOrderDetail)
  // When nominal discount is active, pass discountValue=0 so tax is on full subtotal
  const {
    totalAmountWithOutTaxDiscount,
    taxAmount,
    discountAmount: calcDiscountAmount,
    totalAmount: calcTotalAmount,
  } = calculateAmounts(
    filteredCartByTab,
    Number(taxValue),
    nominalDiscount > 0 ? 0 : Number(discountValue),
  );

  const discountAmount = nominalDiscount > 0 ? nominalDiscount : calcDiscountAmount;
  const totalAmount = nominalDiscount > 0 ? calcTotalAmount - nominalDiscount : calcTotalAmount;

  // const detailTransactionData = {
  //   cart: successData?.cartItems || filteredCart,
  //   cartItems: successData?.cartItems || filteredCart,
  //   totalAmount: totalAmount.toString(),
  //   tax: taxAmount || 0,
  //   discount: discountAmount || 0,
  //   changeAmount: changeAmount.toString() || '0',
  //   paymentAmount: getNumericValue(paymentAmount, currency).toString() || '0',
  //   transactionId: successData?.transactionId,
  //   date: new Date().toISOString(),
  //   paymentMethod: findPaymentMethod(selectedPaymentMethod) || 'Cash',
  //   cashierName: user?.userData?.fullName || 'Kasir',
  //   totalAmountWithOutTaxDiscount: `${totalAmountWithOutTaxDiscount}`,
  //   flag: successData?.cartItems || 'completed',
  //   storeId: storeId,
  // };

  // Store info (simplified)
  const defaultStoreAddress = t('detailOrder.defaultStoreAddress', {
    defaultValue: 'Alamat toko belum diatur',
  });

  const storeAddress = useMemo(() => {
    const stores = user?.stores || [];
    const matchedStore = stores.find(store => store.id === storeId);
    const addressCandidates = [
      successData?.storeAddress,
      matchedStore?.address,
      user?.userData?.address,
    ];

    for (const candidate of addressCandidates) {
      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate;
      }
    }

    return defaultStoreAddress;
  }, [user, storeId, defaultStoreAddress, successData?.storeAddress]);

  const storeName = useMemo(() => {
    if (successData?.storeName && successData.storeName.trim().length > 0) {
      return successData.storeName.trim();
    }
    const stores = user?.stores || [];
    return stores.find(store => store.id === storeId)?.name || 'MKASIR STORE';
  }, [successData?.storeName, user, storeId]);

  // Transaction handler (matching useOrderDetail pattern)
  const {
    handleCompleteTransaction: processTransaction,
    loading: transactionLoading,
  } = useTransactionHandler({
    fetchTransaction: () => {
      fetchTransaction();
    },
    getTransactionsOffline: () => {
      getTransactionsOffline();
    },
    onTransactionSuccess: (data: any) => {
      console.log('🎉 Transaction completed successfully:', data);

      // Handle cart items properly
      let cartItems;
      if (Array.isArray(data.cartItems)) {
        cartItems = data.cartItems;
      } else if (data.cart) {
        cartItems = JSON.parse(data.cart);
      } else {
        cartItems = filteredCartByTab;
      }

      const normalizedCart = Array.isArray(cartItems) ? cartItems : [];

      setSuccessData({
        ...data,
        cart: normalizedCart,
        cartItems: normalizedCart,
      });

      setDetailInvoiceData({
        ...data,
        cart: normalizedCart,
        cartItems: normalizedCart,
        cashierName: user?.userData?.fullName || 'Kasir',
      });

      setShowAnimation(true);
      setModalOpen(true);
    },
  });

  const handleChangeText = (value: string) => {
    const formattedValue = formatCurrencyInput(value, currency);
    setPaymentAmount(formattedValue);

    // For USD currency and first input only
    if (isFirstInput && value.length > 0) {
      setIsFirstInput(false);

      // Set cursor position right before decimal point
      const decimalIndex = formattedValue.indexOf('.');
      if (decimalIndex > 0) {
        setSelection({ start: decimalIndex, end: decimalIndex });
      }
    } else {
      // Clear selection control after first input
      setSelection(undefined);
    }
  };

  // Reset when clearing input (matching useOrderDetail)
  useEffect(() => {
    if (!paymentAmount) {
      setIsFirstInput(true);
      setSelection(undefined);
    }
  }, [paymentAmount]);

  const pay = cleanCurrencyValue(paymentAmount, currency);

  // Calculate change amount (matching useOrderDetail)
  useEffect(() => {
    const payment = parseFloat(pay) || 0;
    const change = payment - totalAmount;
    setChangeAmount(Math.max(change, 0));
  }, [pay, totalAmount]);

  // Function to remove item from cart by index (matching orderDetail pattern)
  const handleRemoveItemFromCart = useCallback(
    (index: number) => {
      setCart(prevCart => {
        const otherTabsCart = prevCart.filter(item => item.tabId !== tabId);
        const currentTabCart = [...filteredCartByTab];
        currentTabCart.splice(index, 1);
        return [...otherTabsCart, ...currentTabCart];
      });
    },
    [setCart, tabId, filteredCartByTab],
  );

  const updateQuantity = useCallback(
    (tabId: number, itemGuid: string, newQuantity: number) => {
      setCart(prevCart =>
        prevCart.reduce(
          (acc, cartItem) => {
            if (cartItem.tabId === tabId && cartItem.item.guid === itemGuid) {
              if (newQuantity > 0) {
                acc.push({ ...cartItem, quantity: newQuantity });
              }
            } else {
              acc.push(cartItem);
            }
            return acc;
          },
          [] as typeof prevCart,
        ),
      );
    },
    [setCart],
  );

  const getItemQuantity = (tabId: number, itemGuid: string): number => {
    const cartItem = cart.find(
      item => item.tabId === tabId && item.item.guid === itemGuid,
    );
    return cartItem?.quantity || 0;
  };

  // Function to update quantity for specific item
  const handleQuantityChange = (
    tabId: number,
    itemGuid: string,
    newQuantity: number,
  ) => {
    updateQuantity(tabId, itemGuid, newQuantity);
  };

  // Transaction completion (matching useOrderDetail pattern)
  const handleCompleteTransaction = async () => {
    const currentTab = tabs.find((tab: any) => tab.id === tabId);
    const customer = currentTab?.customer;

    if (!customer?.id) {
      ToastAndroid.show('Customer data required', ToastAndroid.SHORT);
      return;
    }

    setLoading(true);

    try {
      await processTransaction({
        payAmount: pay,
        totalAmount: Math.round(totalAmount),
        filteredCartByTab,
        tabId,
        tabName,
        customerId: customer.id,
        customerName: customer.name || 'Default',
        storeId: storeId ?? 0,
        taxAmount: taxAmount,
        discountAmount: discountAmount,
        tax: taxAmount,
        discount: discountAmount,
        totalAmountWithOutTaxDiscount: totalAmountWithOutTaxDiscount,
        selectedPaymentMethod,
        hasInternet: hasInternet ?? false,
        transactionDate,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBack = async () => {
    try {
      setCart(prevCart =>
        prevCart.filter(cartItem => cartItem.tabId !== tabId),
      );

      await AsyncStorage.removeItem(`cart-${tabId}`);

      setPaymentAmount('');
      setChangeAmount(0);
      setSuccessData(null);
      setSelectedDiscount(undefined);
      setNominalDiscount(0);
      setTotalInputValue('');

      setSelectedPaymentMethod(1);

      setTransactionGuid(generateGuid());

      setModalOpen(false);
      setShowAnimation(false);

      removeTab(tabId);

      console.log(`✅ Order data reset completed for tab ${tabId}`);
    } catch (error) {
      console.error('❌ Error resetting order data:', error);
      setModalOpen(false);
      removeTab(tabId);
    }
  };

  const applyNominalDiscount = () => {
    const parsed = parseFloat(cleanCurrencyValue(totalInputValue, currency)) || 0;
    // Always compute against the undiscounted base (calcTotalAmount already has %
    // discount subtracted when one is selected, so we add calcDiscountAmount back).
    // const baseTotal = calcTotalAmount + calcDiscountAmount;
    console.log("totalAmountWithOutTaxDiscount ", totalAmountWithOutTaxDiscount);
    console.log("discountAmount ", discountAmount);
    console.log("parsed ", parsed);
    console.log("discount ", totalAmountWithOutTaxDiscount - parsed);
    if (parsed > 0) {
      setNominalDiscount(totalAmountWithOutTaxDiscount - parsed);
      handleDiscountReset();
    } else {
      setNominalDiscount(0);
    }
    setIsTotalInputFocused(false);
  };

  const getPercentValue = (name?: string, value?: Number | string) => {
    if (!name && !value) return '';

    return `${name} - ${value}%`;
  };

  const numericPay = Number(pay) || 0;

  // console.log("numericPay ", numericPay);
  // console.log("totalAmount ", totalAmount);
  // console.log("totalAmount ", Number(formattedPrice(currency, totalAmount || 0)));
  // console.log("totalAmount ", Number(formattedPrice(currency, totalAmount || 0))

  const isDisabled =
    loading ||
    transactionLoading ||
    numericPay <= 0 ||
    Math.round(numericPay) < Math.round(totalAmount);

  const handleClearCart = useCallback(async () => {
    if (tabId === undefined) {
      return;
    }

    setCart(prevCart => prevCart.filter(item => item.tabId !== tabId));

    try {
      await AsyncStorage.removeItem(`cart-${tabId}`);
      ToastAndroid.show('Keranjang berhasil dikosongkan', ToastAndroid.SHORT);
    } catch (error) {
      console.error('Failed to clear cart data', error);
    }
  }, [setCart, tabId]);

  // clear_cart is destructive — confirm with "iya"/"ga" before applying it.
  const { requestConfirmation: requestClearCartConfirmation } = useVoiceConfirmation<void>({
    transcript: voiceTranscript,
    transcriptVersion: voiceTranscriptVersion,
    onConfirm: () => {
      handleClearCart();
    },
    onCancel: () => {
      ToastAndroid.show('Kosongkan keranjang dibatalkan', ToastAndroid.SHORT);
    },
  });

  const requestClearCart = useCallback(() => {
    ToastAndroid.show('Konfirmasi kosongkan keranjang? Bilang "iya" atau "ga"', ToastAndroid.LONG);
    requestClearCartConfirmation('clear_cart', undefined);
  }, [requestClearCartConfirmation]);

  const paymentProcessedTickRef = useRef(0);

  // Reset processed tick when voice is disabled so the executor can run
  // again when voice is re-enabled (interactionTick resets to 0 in the hook).
  useEffect(() => {
    if (!voiceEnabled) {
      paymentProcessedTickRef.current = 0;
    }
  }, [voiceEnabled]);

  useEffect(() => {
    if (!voiceEnabled) return;
    if (voiceActiveModule !== 'payment_method') return;
    if (voiceCommands.length === 0) return;
    if (voiceInteractionTick <= paymentProcessedTickRef.current) return;
    paymentProcessedTickRef.current = voiceInteractionTick;
    console.log("voiceCommands ", voiceCommands);

    executePaymentVoiceCommands(voiceCommands, {
      setSelectedPaymentMethod,
      setSelectedDiscount: value => setSelectedDiscount(value as any),
      setNominalDiscount,
      setTotalInputValue,
      setPaymentAmount,
      setTransactionDate,
      handleDiscountReset,
      handleClearCart: requestClearCart,
      formatCurrencyInput: value => formatCurrencyInput(value, currency),
      totalAmountWithOutTaxDiscount,
      totalAmount,
      discountData,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceInteractionTick]);

  useEffect(() => {
    if (!voiceEnabled || !voiceStageTarget) return;

    if (voiceStageTarget === 'post_payment') {
      if (filteredCart.length > 0 && !isDisabled) {
        handleCompleteTransaction();
      }
    } else if (voiceStageTarget === 'main' && modalOpen) {
      handleBack();
    }

    onVoiceStageHandled?.();
  }, [
    voiceStageTarget,
    voiceEnabled,
    modalOpen,
    filteredCart.length,
    isDisabled,
  ]);

  return (
    <>
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.scrollView}
        >
          {filteredCart.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Silahkan pilih produk terlebih dahulu</Text>
            </View>
          ) : (
          <View style={styles.content}>
            <DatePickerInput
              label={t('detailOrder.date')}
              value={transactionDate}
              onChange={onDateChange}
              maximumDate={new Date()}
            />
            <TaxDiscountSection
              selectedDiscount={selectedDiscount}
              discountData={discountData}
              setSelectedDiscount={setSelectedDiscount}
              handleDiscountReset={handleDiscountReset}
              resetDiscountKey={resetDiscountKey}
              setDiscountModalVisible={setDiscountModalVisible}
            />
            <View
              style={{
                paddingBottom: 8,
              }}
            >
              <PaymentMethodComponent
                selectPayment={selectedPaymentMethod}
                setSelectPayment={setSelectedPaymentMethod}
              />
            </View>
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between'
            }}>
              <Text>Transaksi {tabName}</Text>
               <TouchableOpacity onPress={handleClearCart} 
              //  style={styles.redButton}
               >
                    <Text style={[GlobalStyles.h5, styles.redButtonText]}>Kosongkan</Text>
                  </TouchableOpacity>
            </View>
            <View>
              {filteredCart
              .filter((item: any) => item.quantity > 0)
              .map((item: any, index: number) => (
                <View key={index} style={styles.orderItem}>
                  <Text style={styles.itemName}>{item.item.name}</Text>
                  <View style={styles.itemDetails}>
                    <Text style={styles.itemQty}>{item.quantity} X</Text>
                    <Text style={styles.itemPrice}>
                      {formattedPrice(
                        currency,
                        item.item.price * item.quantity,
                      )}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
            <Divider />
            <View>
              <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('detailOrder.totalShopping')}</Text>
              <Text style={styles.summaryValue}>{formattedPrice(currency, getTotalPrice() || 0)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <View style={styles.summaryLabelRow}>
                <Text style={styles.summaryLabel}>{`${t('detailOrder.tax')} ${getPercentValue(taxName, taxValue)}`}</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Tax')} activeOpacity={0.7}>
                  <InfoIcon width={16} height={16} />
                </TouchableOpacity>
              </View>
              <Text style={styles.summaryValue}>{formattedPrice(currency, taxAmount || 0)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                {`${t('detailOrder.discount')} ${nominalDiscount > 0 ? '' : getPercentValue(discountName, discountValue)}`}
              </Text>
              <View style={styles.summaryLabelRow}>
                {nominalDiscount > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setNominalDiscount(0);
                      setTotalInputValue('');
                    }}
                    style={styles.resetNominalButton}
                  >
                    <Text style={styles.resetNominalButtonText}>×</Text>
                  </TouchableOpacity>
                )}
                <Text style={styles.summaryValue}>{formattedPrice(currency, discountAmount || 0)}</Text>
              </View>
            </View>
            </View>
            {/* <Divider />
            <TransactionInfo
              firstText={t('detailOrder.totalPayment')}
              secondText={formattedPrice(currency, totalAmount || 0)}
              secondaryStyle
              customStyle={{ fontWeight: 'bold' }}
            /> */}
          </View>
          )}
        </ScrollView>
        {filteredCart.length > 0 && (
          <View
            style={[
              styles.paymentSection,
              { bottom: isPayInputFocused ? keyboardHeight : 0 },
            ]}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                // marginBottom: 8,
              }}
            >
              <Text
                style={[
                  GlobalStyles.h4,
                  {
                    color: Colors.black,
                    fontWeight: '500',
                  },
                ]}
              >
                {t('detailOrder.totalPayment')}{' '}
              </Text>
              <TextInput
                style={[styles.input, {backgroundColor: Colors.white}]}
                keyboardType="numeric"
                value={
                  isTotalInputFocused
                    ? totalInputValue
                    : formattedPrice(currency, totalAmount?.toString() || '0')
                }
                onFocus={() => {
                  setIsTotalInputFocused(true);
                  setTotalInputValue(formatCurrencyInput(String(Math.round(totalAmount) || ''), currency));
                  setIsPayInputFocused(true);
                }}
                onChangeText={value => setTotalInputValue(formatCurrencyInput(value, currency))}
                onBlur={() => {
                  applyNominalDiscount();
                  setIsPayInputFocused(false);
                }}
                onSubmitEditing={() => {
                  applyNominalDiscount();
                  setIsPayInputFocused(false);
                }}
                // onSubmitEditing={applyNominalDiscount}
                returnKeyType="done"
              />
            </View>
            <Divider style={{marginVertical: 8}}/>
            <View style={styles.paymentInputs}>
              <View style={styles.inputContainer}>
                <Text style={[GlobalStyles.h4, styles.inputLabel]}>
                  {t('detailOrder.pay')}
                </Text>
                <View style={styles.inputWithButton}>
                  <TextInput
                    style={[styles.inputInner]}
                    placeholder={formattedPrice(
                      currency,
                      totalAmount?.toString() || 0,
                    )}
                    keyboardType="numeric"
                    selection={selection}
                    value={paymentAmount}
                    onChangeText={handleChangeText}
                    placeholderTextColor={Colors.borderColor2}
                    onFocus={() => {
                      setIsPayInputFocused(true);
                    }}
                    onBlur={() => {
                      setIsPayInputFocused(false);
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => {
                      const exact = formatCurrencyInput(String(Math.round(totalAmount)), currency);
                      setPaymentAmount(exact);
                      setIsFirstInput(false);
                      setSelection(undefined);
                    }}
                    style={styles.exactButton}
                  >
                    <Text style={styles.exactButtonText}>Pas</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{t('detailOrder.change')}</Text>
                <TextInput
                  style={styles.changeInput}
                  placeholder="0"
                  placeholderTextColor={Colors.black}
                  value={formattedPrice(currency, changeAmount.toString())}
                  editable={false}
                />
              </View>
            </View>
            <TouchableOpacity
              style={[
                styles.completeButton,
                isDisabled && styles.completeButtonDisabled,
              ]}
              disabled={isDisabled}
              onPress={handleCompleteTransaction}
            >
              {loading || transactionLoading ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Text style={styles.completeButtonText}>
                  {t('detailOrder.finish')}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

      <TaxDiscountModal
        visible={discountModalVisible}
        onClose={() => setDiscountModalVisible(false)}
        type="discount"
        onSuccess={createdDiscount => {
          setSelectedDiscount(createdDiscount.id.toString());
          setDiscountModalVisible(false);
        }}
      />

      {/* <Modal animationType="fade" visible={modalOpen} transparent>
        <View style={styles.modalOverlay}> */}
      {/* <View style={styles.modalContent}>
            {showAnimation && (
              <View style={styles.animationContainer}>
                <LottieView
                  ref={animationRef}
                  source={require('../../assets/lottie/success.json')}
                  autoPlay
                  loop={false}
                  style={styles.animation}
                  onAnimationFinish={() => setShowAnimation(false)}
                />
                <Text style={styles.successText}>
                  {t('detailOrder.paymentSuccess')}
                </Text>
              </View>
            )} */}
      {/* <Invoice2
              paymentMethod={findPaymentMethod(selectedPaymentMethod) || 'Cash'}
              store={storeName}
              storeAddress={storeAddress}
              t={t}
              ref={invoiceRef}
              // cart={filteredCart}
              cart={successData?.cartItems || filteredCart}
              changeAmount={changeAmount.toString()}
              paymentAmount={getNumericValue(paymentAmount, currency)}
              totalAmount={totalAmount.toString()}
              date={new Date().toISOString()}
              fullName={user?.userData?.fullName || 'MKASIR STORE'}
              discount={discountAmount || 0}
              tax={taxAmount || 0}
              tabName={tabName}
              transactionId={successData?.transactionId || transactionGuid}
              totalAmountWithOutTaxDiscount={`${totalAmountWithOutTaxDiscount}`}
            /> */}
      <DetailInvoiceTablet
        openModal={modalOpen}
        isFromScreen="successTransactionScreen"
        setModalOpen={setModalOpen}
        storeId={storeId}
        user={user}
        transactionData={detailInvoiceData}
        paramHandleBack={handleBack}
        voiceEnabled={voiceEnabled}
        voiceCommands={voiceCommands}
        voiceInteractionTick={voiceInteractionTick}
        voiceTranscript={voiceTranscript}
        voiceTranscriptVersion={voiceTranscriptVersion}
        voiceActiveModule={voiceActiveModule}
      />
      {/* <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => handleShare({ invoiceRef })}
                style={styles.actionButton}
              >
                <ShareIcon fill={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionButton}>
                <PrintIcon fill={Colors.primary} />
              </TouchableOpacity>
              <Pressable onPress={handleBack} style={styles.mainButton}>
                <Text style={styles.mainButtonText}>
                  {t('detailOrder.mainPage')}
                </Text>
              </Pressable>
            </View>
          </View> */}
      {/* </View>
      </Modal> */}
    </>
  );
};

const styles = StyleSheet.create({
  // Styles remain the same
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    borderRadius: 10,
    paddingTop: 10,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
  },
  content: {
    flexDirection: 'column',
    flex: 1,
    gap: 8,
    paddingBottom: 10,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: Colors.secondary,
    fontSize: 14,
  },
  selectStyle: {
    backgroundColor: '#F5F5F5',
    borderRadius: 16,
    height: 52,
    borderColor: 'transparent',
  },
  orderHeader: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 6,
  },
  orderHeaderText: {
    color: Colors.black,
    fontWeight: '400',
  },
  orderItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  itemName: {
    flex: 1,
    color: Colors.black,
  },
  itemDetails: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    // gap: 8,
  },
  itemPrice: {
    color: Colors.black,
    // paddingVertical: 4,
    // paddingHorizontal: 8,
    fontSize: 14,
  },
  itemQty: {
    fontSize: 12,
    fontWeight: '500',
    backgroundColor: '#ECF3FE',
    paddingHorizontal: 8,
    // paddingVertical: 4,
    borderRadius: 100,
    color: Colors.primary,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    // alignContent: 'center',
    gap: 2,
  },
  summaryLabel: {
    color: Colors.black,
    fontSize: 14,
  },
  summaryValue: {
    color: Colors.black,
    fontSize: 14,
  },
  resetNominalButton: {
    borderRadius: 100,
    width: 28,
    height: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resetNominalButtonText: {
    color: 'red',
    fontSize: 20,
    fontFamily: 'Inter-Regular',
    lineHeight: 24,
  },
  paymentSection: {
    backgroundColor: 'white',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  paymentInputs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  inputContainer: {
    width: '48%',
  },
  inputLabel: {
    marginBottom: 8,
    color: Colors.black,
    fontWeight: '500',
  },
  exactButton: {
    // backgroundColor: '#ECF3FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    marginRight: 4,
  },
  exactButtonText: {
    color: Colors.primary,
    textDecorationLine: 'underline',
    fontSize: 11,
    fontWeight: '500',
  },
  redButton: {
    backgroundColor: Colors.redSecondary,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 100,
  },
  redButtonText: {
    color: Colors.red,
    // fontSize: 11,
    textDecorationLine: 'underline',
    fontWeight: '500',
  },
  inputWithButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderColor: Colors.borderColor2,
    borderWidth: 1,
    borderRadius: 100,
    backgroundColor: Colors.white,
    paddingLeft: 10,
  },
  inputInner: {
    flex: 1,
    height: 40,
    color: Colors.black,
    paddingVertical: 0,
  },
  input: {
    height: 40,
    borderColor: Colors.borderColor2,
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 10,
    color: Colors.black,
    backgroundColor: '#F5F5F5',
  },
  changeInput: {
    height: 40,
    borderRadius: 100,
    paddingHorizontal: 10,
    backgroundColor: '#F5F5F5',
    color: Colors.black,
  },
  completeButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    borderRadius: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    paddingVertical: 14,
  },
  completeButtonDisabled: {
    backgroundColor: Colors.secondary,
    opacity: 0.6,
  },
  completeButtonText: {
    color: 'white',
    fontWeight: '400',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    width: 377,
    alignSelf: 'flex-end',
    backgroundColor: Colors.tertiary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'white',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginBottom: 60,
  },
  actionButton: {
    width: 48,
    height: 48,
    borderRadius: 100,
    backgroundColor: '#F5F9FE',
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
  },
  mainButton: {
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 100,
    flex: 5,
  },
  mainButtonText: {
    color: 'white',
    textAlign: 'center',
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
    color: Colors.primary,
    textAlign: 'center',
  },
});

export default TabletOrder;
