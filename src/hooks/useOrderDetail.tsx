import {Alert, ToastAndroid, Platform} from 'react-native';
import React, {useEffect, useRef, useState} from 'react';
import {RouteProp, useNavigation, useRoute} from '@react-navigation/native';
import {RootStackParamList} from '../navigation/RootParamList';
import {Product} from '../types/ProductInterface';
import {StackNavigationProp} from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {setTransactionHasChanges} from '../redux/transactionSlice';
// import {
//   postTransaction,
//   postTransactionWithPayment,
// } from '../services/transaction/TransactionServices';
// import generateGuid from '../utils/generedGuid';
// import {postPayment} from '../services/Payment/PaymentService';
// import {useAuth} from '../contexts/AuthContext';
// import {addDataToStorage} from '../utils/saveToLocal';
// import PaymentMethodComponent from '../components/Payment/PaymentMethod';
import useFetchTransaction from '../services/transaction/useFetchTransaction';
// import useSettings from '../services/Settings/useSettings';
import {CartItem} from '../redux/cartSlice';
import {useReduxCart} from '../redux/useReduxCart';
import {useDispatch, useSelector} from 'react-redux';
import {RootState} from '../redux/store';
// import {
//   setTabs,
//   addTab as addTabAction,
//   removeTab as removeTabAction,
// } from '../redux/tabsSlice';
import {useOfflineMode} from '../contexts/OfflineMode';
import useCheckInternet from './useCheckInternet';
import {useTranslation} from 'react-i18next';
// import useOfflineAlert from './useOfflineAlert';
// import {
//   formatToIDRCurrency,
//   formatToUSDCurrency,
// } from '../utils/FormatinputNumber';
// import {formatDateTransaction} from '../utils/FormatDate';
import {useStoreId} from '../contexts/StoreIdContext';
import {useCustomerContext} from '../contexts/CustomerContext';
import {useCurrency} from '../contexts/CurrencyContext';
import {
  calculateAmounts,
  cleanCurrencyValue,
  formatCurrencyInput,
  getCustomers,
} from '../utils/transactionUtils';
import useTaxDiscountSelection from './useTaxDiscountSelection';
import {TransactionWithPayment} from '../types/TransactionWithPayment';
import usePaymentMethod from './usePaymentMethod';
import {useTransactionHandler} from './useTransactionHandler';

type OrderDetailRouteProp = RouteProp<RootStackParamList, 'OrderDetail'>;

export type SuccessTransactionNavigationProp = StackNavigationProp<
  RootStackParamList,
  'SuccessTransaction'
>;

export interface CartInterface {
  item: Product;
  quantity: number;
}

type VoicePostAction = 'print_receipt' | 'share_receipt';

const useOrderDetail = () => {
  const {
    discountData,
    setSelectedDiscount,
    selectedDiscount,
    taxValue,
    taxName,
    discountName,
    discountValue,
  } = useTaxDiscountSelection();
  const route = useRoute<OrderDetailRouteProp>();
  const dispatch = useDispatch();
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(1);
  const {findPaymentMethod} = usePaymentMethod();
  const {id, cart, tabName} = route.params;
  const [rawPaymentAmount, setRawPaymentAmount] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [changeAmount, setChangeAmount] = useState(0);
  const [isFirstInput, setIsFirstInput] = useState(true);
  const [selection, setSelection] = useState<
    {start: number; end: number} | undefined
  >();
  const cartData = JSON.parse(cart) as CartItem[];
  const navigation = useNavigation<SuccessTransactionNavigationProp>();
  const [loading, setLoading] = useState(false);
  const [transactionDate, setTransactionDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const onDateChange = (date: Date) => {
    if (date) {
      setTransactionDate(date);
    }
  };
  const {storeId} = useStoreId();
  const [customers, setCustomers] = useState<any>([]);
  const {fetchTransaction, getTransactionsOffline} = useFetchTransaction();
  const {cart: carts, setCart} = useReduxCart();
  const tabs = useSelector((state: RootState) => state.tabs.tabs);
  const {isOfflineMode, setIsOfflineMode} = useOfflineMode();
  const {hasInternet} = useCheckInternet();
  const {t} = useTranslation();
  const {customers: listCustomer} = useCustomerContext();
  const {currency} = useCurrency();
  const filteredCartByTab = carts.filter(cartItem => cartItem.tabId === id);
  const postPaymentAutoActionRef = useRef<VoicePostAction | undefined>(
    undefined,
  );

  const {
    handleCompleteTransaction: submitTransaction,
    loading: transactionLoading,
  } = useTransactionHandler({
    fetchTransaction,
    getTransactionsOffline,
    onTransactionSuccess: successData => {
      navigation.replace('SuccessTransaction', {
        ...successData,
        voicePostAction: postPaymentAutoActionRef.current,
      });
      postPaymentAutoActionRef.current = undefined;
    },
  });

  const {discount, tax} = {
    discount: Math.abs(Number(discountValue) || 0),
    tax: Math.abs(Number(taxValue) || 0),
  };

  const [nominalDiscount, setNominalDiscount] = useState(0);
  const [totalInputValue, setTotalInputValue] = useState('');
  const [isTotalInputFocused, setIsTotalInputFocused] = useState(false);

  const {
    totalAmountWithOutTaxDiscount,
    taxAmount,
    discountAmount: calcDiscountAmount,
    totalAmount: calcTotalAmount,
  } = calculateAmounts(
    filteredCartByTab,
    tax,
    nominalDiscount > 0 ? 0 : discount,
  );

  const discountAmount =
    nominalDiscount > 0 ? nominalDiscount : calcDiscountAmount;
  const totalAmount =
    nominalDiscount > 0 ? calcTotalAmount - nominalDiscount : calcTotalAmount;

  useEffect(() => {
    const loadCustomers = async () => {
      const customersList = await getCustomers();
      setCustomers(customersList);
    };
    loadCustomers();
  }, []);

  const pay = cleanCurrencyValue(paymentAmount, currency);

  const handleChangeText = (value: string) => {
    const formattedValue = formatCurrencyInput(value, currency);
    setPaymentAmount(formattedValue);

    if (isFirstInput && value.length > 0) {
      setIsFirstInput(false);

      const decimalIndex = formattedValue.indexOf('.');
      if (decimalIndex > 0) {
        setSelection({start: decimalIndex, end: decimalIndex});
      }
    } else {
      setSelection(undefined);
    }
  };

  useEffect(() => {
    const payment = parseFloat(pay) || 0;
    const change = payment - totalAmount;
    setChangeAmount(Math.max(change, 0));
  }, [pay, totalAmount]);

  useEffect(() => {
    if (!paymentAmount) {
      setIsFirstInput(true);
      setSelection(undefined);
    }
  }, [paymentAmount]);

  const handleExactPayment = () => {
    const exact = formatCurrencyInput(
      String(Math.round(totalAmount) || 0),
      currency,
    );
    setPaymentAmount(exact);
    setIsFirstInput(false);
    setSelection(undefined);
  };

  const applyNominalDiscount = () => {
    const parsed = parseFloat(cleanCurrencyValue(totalInputValue, currency)) || 0;

    if (parsed > totalAmountWithOutTaxDiscount) {
      ToastAndroid.show(
        'Jumlah tidak boleh lebih besar dari total',
        ToastAndroid.SHORT,
      );
      setNominalDiscount(0);
      setTotalInputValue('');
      setIsTotalInputFocused(false);
      return;
    }

    if (parsed > 0) {
      setNominalDiscount(totalAmountWithOutTaxDiscount - parsed);
      handleDiscountReset();
    } else {
      setNominalDiscount(0);
    }

    setIsTotalInputFocused(false);
  };

  const handleTotalInputFocus = () => {
    setIsTotalInputFocused(true);
    setTotalInputValue(
      formatCurrencyInput(String(Math.round(totalAmount) || ''), currency),
    );
  };

  const handleTotalInputChange = (value: string) => {
    setTotalInputValue(formatCurrencyInput(value, currency));
  };

  const handleTotalInputBlur = () => {
    applyNominalDiscount();
  };

  const handleTotalInputSubmit = () => {
    applyNominalDiscount();
  };

  const handleTransaction = async (
    postPaymentAction?: VoicePostAction,
  ): Promise<void> => {
    const currentTab: any = tabs.find((tab: any) => tab.id === id);

    // console.log('Processing tab:', {
    //   currentTab,
    //   id,
    //   tabs,
    //   cartData: filteredCartByTab,
    // });

    if (!currentTab) {
      ToastAndroid.show('Tab tidak ditemukan', ToastAndroid.SHORT);
      return;
    }

    const customer =
      currentTab?.customer || {
        id: 1, 
        name: 'Walk-in Customer', 
      };

    if (!customer?.id) {
      ToastAndroid.show('Pilih customer terlebih dahulu', ToastAndroid.SHORT);
      return;
    }

    setLoading(true);
    postPaymentAutoActionRef.current = postPaymentAction;

    try {
      const normalizedCartData = filteredCartByTab.map(item => ({
        tabId: item.tabId,
        item: item.item,
        quantity: item.quantity,
      }));

      await submitTransaction({
        payAmount: pay,
        totalAmount,
        filteredCartByTab: normalizedCartData,
        tabId: id,
        tabName,
        customerId: customer.type === 'walkin' ? 0 : customer.id,
        customerName: customer.name,
        storeId: storeId || 0,
        taxAmount,
        discountAmount,
        tax,
        discount,
        totalAmountWithOutTaxDiscount,
        selectedPaymentMethod,
        hasInternet: hasInternet ?? false,
        transactionDate,
      });

      // console.log(
      //   'Transaction completed successfully for customer:',
      //   customer.name
      // );
    } catch (error : any) {
      console.error('Transaction failed:', error);
      postPaymentAutoActionRef.current = undefined;
      ToastAndroid.show(
        'Gagal memproses transaksi: ' + (error.message || 'Unknown error'),
        ToastAndroid.SHORT
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveItemFromCart = (index: number) => {
    const newCart = filteredCartByTab.filter((_, i) => i !== index);
    Alert.alert(t('global.deleteItem'), t('global.confirmDeleteItem'), [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'OK',
        onPress: async () => setCart(newCart),
      },
    ]);
  };

  const handleClearCart = async () => {
    if (id === undefined) {
      return;
    }

    const remainingCart = carts.filter(item => item.tabId !== id);
    setCart(remainingCart);

    try {
      await AsyncStorage.removeItem(`cart-${id}`);
      ToastAndroid.show('Keranjang berhasil dikosongkan', ToastAndroid.SHORT);
      navigation.goBack();
    } catch (error) {
      console.error('Failed to clear cart data', error);
    }
  };

  const [resetDiscountKey, setResetDiscountKey] = useState(0);

  const handleDiscountReset = () => {
    setSelectedDiscount(undefined);
    setResetDiscountKey(prev => prev + 1);
  };

  const handleResetNominalDiscount = () => {
    setNominalDiscount(0);
    setTotalInputValue('');
  };

  const handleSelectDiscount = (value: any) => {
    if (!value) {
      return;
    }
    setSelectedDiscount(value);
    setNominalDiscount(0);
    setTotalInputValue('');
    setIsTotalInputFocused(false);
  };

  return {
    paymentAmount,
    setPaymentAmount,
    changeAmount,
    handleTransaction,
    totalAmount,
    taxAmount,
    discountAmount,
    totalAmountWithOutTaxDiscount,
    cartData,
    loading: loading || transactionLoading,
    customers,
    tabName,
    discount,
    tax,
    handleRemoveItemFromCart,
    handleClearCart,
    carts,
    filteredCartByTab,
    setSelectedPaymentMethod,
    selectedPaymentMethod,
    t,
    handleChangeText,
    currency,
    discountData,
    setSelectedDiscount,
    selectedDiscount,
    nominalDiscount,
    totalInputValue,
    setTotalInputValue,
    setNominalDiscount,
    isTotalInputFocused,
    handleTotalInputFocus,
    handleTotalInputChange,
    handleTotalInputBlur,
    handleTotalInputSubmit,
    handleResetNominalDiscount,
    handleSelectDiscount,
    taxName,
    taxValue,
    discountName,
    discountValue,
    isFirstInput,
    selection,
    handleExactPayment,
    handleDiscountReset,
    resetDiscountKey,
    transactionDate,
    setTransactionDate,
    showDatePicker,
    setShowDatePicker,
    onDateChange,
  };
};

export default useOrderDetail;
