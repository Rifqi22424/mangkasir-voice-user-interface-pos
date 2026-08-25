import {View, InteractionManager} from 'react-native';
import React, {useEffect, useState, useCallback, useMemo} from 'react';
import {RouteProp, useRoute} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {RootStackParamList} from '../../../navigation/RootParamList';
import {CartInterface} from '../orderDetail';
import Colors from '../../../contants/Colors';
import {useAuth} from '../../../contexts/AuthContext';
import {useTranslation} from 'react-i18next';
import {useStoreId} from '../../../contexts/StoreIdContext';
import {useDimensions} from '../../../utils/dimensi';
import useCheckInternet from '../../../hooks/useCheckInternet';
import {useInvalidateTransactions} from '../../../hooks/useTransactionQueries';
import {useDashboard} from '../../../hooks/useDashboard';
import {useOfflineMode} from '../../../contexts/OfflineMode';
import DetailInvoiceTablet from '../../TabScreen/historyTransaction/detailInvoiceTablet';

type SuccessTransactionRouteProps = RouteProp<
  RootStackParamList,
  'SuccessTransaction'
>;

type SuccessTransactionNavigationProp = StackNavigationProp<
  RootStackParamList,
  'SuccessTransaction'
>;

const SuccessTransaction = ({
  navigation,
}: {
  navigation: SuccessTransactionNavigationProp;
}) => {
  const route = useRoute<SuccessTransactionRouteProps>();
  const {
    id,
    cart,
    tabName,
    totalAmount,
    totalAmountWithOutTaxDiscount,
    paymentAmount,
    customer,
    paymentMethod,
    changeAmount,
    date,
    transactionId,
    tax,
    discount,
    cartItems,
    storeId: routeStoreId,
    storeName: routeStoreName,
    storeAddress: routeStoreAddress,
    voicePostAction,
  } = route.params;

  const transactionGuid = route.params.transactionGuid ?? transactionId;

  const {t} = useTranslation();

  const cartData: CartInterface[] = React.useMemo(() => {
    if (cartItems && Array.isArray(cartItems) && cartItems.length > 0) {
      return cartItems;
    }
    if (Array.isArray(cart) && cart.length > 0) {
      return cart;
    }
    if (typeof cart === 'string') {
      try {
        const parsedCart = JSON.parse(cart);
        if (Array.isArray(parsedCart) && parsedCart.length > 0) {
          return parsedCart;
        }
      } catch {
        // Invalid cart JSON
      }
    }
    return [];
  }, [cart, cartItems]);

  const {user, refreshUser} = useAuth();
  const {storeId: selectedStoreId} = useStoreId();
  const {isTablet} = useDimensions();
  const {hasInternet} = useCheckInternet();
  const {isOfflineMode} = useOfflineMode();

  const effectiveStoreId = routeStoreId ?? selectedStoreId;

  const {invalidateAll} = useInvalidateTransactions();
  const {invalidateDashboard} = useDashboard({
    storeId: effectiveStoreId,
    isOfflineMode,
    hasInternet,
  });

  const normalizedTax = React.useMemo(() => {
    if (tax === null || tax === undefined || isNaN(Number(tax))) {
      return 0;
    }
    return Number(tax);
  }, [tax]);

  const normalizedDiscount = React.useMemo(() => {
    if (discount === null || discount === undefined || isNaN(Number(discount))) {
      return 0;
    }
    return Number(discount);
  }, [discount]);

  const defaultStoreAddress = t('detailOrder.defaultStoreAddress', {
    defaultValue: 'Alamat toko belum diatur',
  });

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

  const fullname = user?.userData.fullName || 'Kasir';

  const transactionData = useMemo(
    () => ({
      id,
      cart: cartData,
      tabName,
      totalAmount,
      totalAmountWithOutTaxDiscount,
      paymentAmount,
      paymentMethod,
      changeAmount,
      date,
      customer,
      transactionId,
      transactionGuid,
      tax: normalizedTax,
      discount: normalizedDiscount,
      storeId: effectiveStoreId,
      storeName,
      storeAddress,
      cashierName: fullname,
      isFromOffline: false,
    }),
    [
      id, cartData, tabName, totalAmount, totalAmountWithOutTaxDiscount, customer,
      paymentAmount, paymentMethod, changeAmount, date, transactionId,
      transactionGuid, normalizedTax, normalizedDiscount, effectiveStoreId,
      storeName, storeAddress, fullname,
    ],
  );

  const [openDetailModal, setOpenDetailModal] = useState(false);

  // On mount: navigate to DetailInvoice (phone) or open modal (tablet)
  useEffect(() => {
    if (isTablet) {
      setOpenDetailModal(true);
    } else {
      navigation.replace('DetailInvoice', {
        ...transactionData,
        cart: transactionData.cart,
        transactionGuid,
        storeId: transactionData.storeId ?? undefined,
        isFromSuccessTransaction: true,
        voicePostAction,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const refreshData = async () => {
      try {
        await invalidateAll();
        invalidateDashboard();
      } catch (error) {
        if (__DEV__) {
          console.error('Error invalidating cache after transaction:', error);
        }
      }
    };
    InteractionManager.runAfterInteractions(() => {
      refreshData();
    });
  }, [invalidateAll, invalidateDashboard]);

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
    InteractionManager.runAfterInteractions(() => {
      syncUserProfile();
    });
  }, [hasInternet, refreshUser]);

  const navigateToOrders = useCallback(() => {
    navigation.navigate('Main', {
      screen: 'HomeTab',
      params: {
        screen: 'Orders',
        params: {
          SuccessIdTab: String(id),
        },
      },
    });
  }, [id, navigation]);

  return (
    <View style={{flex: 1, backgroundColor: Colors.tertiary}}>
      {isTablet && (
        <DetailInvoiceTablet
          openModal={openDetailModal}
          setModalOpen={setOpenDetailModal}
          user={user}
          storeId={effectiveStoreId}
          transactionData={transactionData}
          paramHandleBack={navigateToOrders}
          autoAction={voicePostAction}
        />
      )}
    </View>
  );
};

export default SuccessTransaction;
