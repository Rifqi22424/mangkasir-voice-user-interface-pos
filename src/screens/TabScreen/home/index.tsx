import React, {
  useCallback,
  useEffect,
  useState,
  useMemo,
  useRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  FlatList,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Colors from '../../../contants/Colors';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import { useGlobalStyles } from '../../../contants/GlobalStyles';
import { TransactionInterface } from '../../../types/TransactionInterface';
import TransactionItem from '../../../components/TransactionInfo/TransactionItem';
import { useDimensions } from '../../../utils/dimensi';
import { useAuth } from '../../../contexts/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { formattedPrice } from '../../../utils/NumberFormat';
import CardDashboard from '../../../components/Card/CardDashboard';
import SalesIcon from '../../../assets/svg/SalesIcon';
import TransactionIcon from '../../../assets/svg/Transaction';
import ProductIcon from '../../../assets/svg/Product';
import { useSelector } from 'react-redux';
import { RootState } from '../../../redux/store';
import DetailInvoiceTablet from '../historyTransaction/detailInvoiceTablet';
import useFetchProducts from '../../../services/Product/useFetchProduct';
import { useOfflineMode } from '../../../contexts/OfflineMode';
import { useTranslation } from 'react-i18next';
import { useStoreId } from '../../../contexts/StoreIdContext';
import useCheckInternet from '../../../hooks/useCheckInternet';
import { useCurrency } from '../../../contexts/CurrencyContext';
import ArrowLink from '../../../assets/svg/ArrowLinkIcon';
import { RootStackParamList } from '../../../navigation/RootParamList';
import LoadingComponent from '../../../components/ui/LoadingComponent';
import { useDashboard } from '../../../hooks/useDashboard';
import { useTransactionDetail } from '../../../hooks/useTransactionDetail';
import { usePermissionCheck } from '../../../hooks/usePermissionCheck';
import ButtonElement from '../../../components/element/Button/Button';
import ModalComponent from '../../../components/Modal/ModalComponent';
import { useDashboardFilter } from '../../../hooks/useDashboardFilter';
import CeklisIcon from '../../../assets/svg/ceklis';
import UserOnboarding from './userOnboarding';

type HomeNavigationProp = StackNavigationProp<
  RootStackParamList,
  'SuccessTransaction'
>;

const USER_ONBOARDING_SEEN_KEY = 'user_onboarding_seen';

const Home = () => {
  const { storeId } = useStoreId();
  const { isTablet } = useDimensions();
  const { currency } = useCurrency();
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [openModalDetail, setOpenModalDetail] = useState(false);
  const [transactionDataSingle, setTransactionDataSingle] = useState<any>(null);
  const navigation = useNavigation<HomeNavigationProp>();
  const stateProduct = useSelector((s: RootState) => s.product);
  const { user, refreshUser } = useAuth();
  const { fetchProducts } = useFetchProducts();
  const { t } = useTranslation();
  const GlobalStyles = useGlobalStyles();
  const { hasInternet } = useCheckInternet();
  const { isOfflineMode } = useOfflineMode();
  const { canReadReport, canReadTransaction, isOwner } = usePermissionCheck();
  const [openModalFilterDate, setOpenModalFilterDate] = useState(false);
  const {
    filterType,
    setFilterType,
    startDate,
    endDate,
    comparisonStartDate,
    comparisonEndDate,
    filterOptions,
    filterLabel,
    comparisonLabel,
  } = useDashboardFilter();
  const {
    loading,
    dashboardData: queryDashboardData,
    refetch: refetchDashboard,
    getTransactionsOffline,
    calculateSubtotal,
    salesPercentageChange,
    subTotalPercentageChange,
    comparisonSales,
    comparisonSubTotal,
  } = useDashboard({
    storeId,
    isOfflineMode,
    hasInternet,
    startDate,
    endDate,
    comparisonStartDate,
    comparisonEndDate,
  });

  const [openUserOnboarding, setOpenUserOnboarding] = useState(false);

  const [transactionsOffline, setTransactionsOffline] = useState<
    TransactionInterface[]
  >([]);

  // useEffect(() => {
  //   const fetchTransactions = async () => {
  //     const data = await getTransactionsOffline();
  //     setTransactionsOffline(data);
  //   };
  //   fetchTransactions();
  // }, [getTransactionsOffline]);

  const safeNumber = (value: number | null | undefined) =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0;

  const salesAndIncome = queryDashboardData?.salesAndIncome;

  const totalSalesValue = safeNumber(salesAndIncome?.totalSales);
  const subTotalValue = safeNumber(salesAndIncome?.subTotal);
  const totalSalesPrevMonthValue = safeNumber(comparisonSales);
  const subTotalPrevMonthValue = safeNumber(comparisonSubTotal);
  const salesPercentageChangeValue = safeNumber(salesPercentageChange);
  const subTotalPercentageChangeValue = safeNumber(subTotalPercentageChange);

  const getLastMonthDate = () => {
    return filterLabel;
  };

  const totalTransaction = useMemo(
    () => (isOfflineMode ? transactionsOffline.length : totalSalesValue),
    [isOfflineMode, transactionsOffline.length, totalSalesValue],
  );

  const totalTransactionPrevMonth = useMemo(
    () => (isOfflineMode ? 0 : totalSalesPrevMonthValue),
    [isOfflineMode, totalSalesPrevMonthValue],
  );

  const subtotalTransactions = useMemo(
    () =>
      isOfflineMode ? calculateSubtotal(transactionsOffline) : subTotalValue,
    [isOfflineMode, transactionsOffline, subTotalValue, calculateSubtotal],
  );

  const subtotalTransactionsPrevMonth = useMemo(
    () => (isOfflineMode ? 0 : subTotalPrevMonthValue),
    [isOfflineMode, subTotalPrevMonthValue],
  );

  const isFetchingRef = useRef(false);

  const onRefresh = useCallback(async () => {
    if (hasInternet === null || isFetchingRef.current) return;

    setRefreshing(true);
    isFetchingRef.current = true;
    try {
      if (!isOfflineMode && hasInternet) {
        try {
          await refreshUser();
        } catch (error) {
          console.error('Failed to refresh user:', error);
        }
      }

      const offlineData = await getTransactionsOffline();
      setTransactionsOffline(offlineData);

      await refetchDashboard();

      await fetchProducts();
    } catch (error) {
      console.error('Error during refresh:', error);
    } finally {
      setRefreshing(false);
      isFetchingRef.current = false;
    }
  }, [
    hasInternet,
    isOfflineMode,
    refreshUser,
    refetchDashboard,
    fetchProducts,
    getTransactionsOffline,
  ]);

  // Fetch offline transactions on mount
  useEffect(() => {
    const fetchTransactions = async () => {
      const data = await getTransactionsOffline();
      setTransactionsOffline(data);
    };
    fetchTransactions();
    // refetchDashboard();
  }, [getTransactionsOffline]);

  // useEffect(() => {
  //   refetchDashboard();
  // }, [isOfflineMode, storeId])

  // Re-fetch data when screen comes into focus (e.g., after sync from history screen)
  // Disabled - react-query automatically handles refetching based on staleTime
  // useFocusEffect(
  //   useCallback(() => {
  //     if (storeId) {
  //       refetchDashboard();
  //     }
  //   }, [storeId, refetchDashboard])
  // );

  const transactions = useMemo(
    () =>
      isOfflineMode
        ? transactionsOffline
        : queryDashboardData?.transaction || [],
    [isOfflineMode, transactionsOffline, queryDashboardData?.transaction],
  );

  const { buildTransactionDetail } = useTransactionDetail({
    currentTransactions: transactions,
    onlineTransactions: isOfflineMode ? [] : transactions,
    transactionsOffline: isOfflineMode ? transactionsOffline : [],
    transactionsFilter: [],
    filteredTransactions: [],
    user,
    storeId,
  });

  const handleSingleTransaction = useCallback(
    async (guid: string) => {
      const detailParams = await buildTransactionDetail(guid);
      console.log('detailParams', detailParams);

      if (detailParams) {
        setTransactionDataSingle(detailParams);

        if (isTablet) {
          setOpenModalDetail(true);
        } else {
          navigation.navigate('DetailInvoice', detailParams);
        }
      }
    },
    [buildTransactionDetail, isTablet, navigation],
  );

  const renderTransactionItem = useCallback(
    ({ item }: { item: TransactionInterface }) => (
      <TouchableOpacity onPress={() => handleSingleTransaction(item.guid)}>
        <TransactionItem
          transaction={item}
          currency={currency}
          formattedPrice={formattedPrice}
        />
      </TouchableOpacity>
    ),
    [handleSingleTransaction, currency],
  );

  const handleResetOnboardingForDev = useCallback(async () => {
    try {
      if(isTablet) {
        console.log("not show onboarding because it's tablet");
      } else {
        await AsyncStorage.removeItem(USER_ONBOARDING_SEEN_KEY);
        setOpenUserOnboarding(true);
      }
    } catch (error) {
      console.error('Error resetting onboarding status:', error);
    }
  }, []);

  useEffect(() => {
    // let isMounted = true;

    const checkAndOpenOnboarding = async () => {
      try {
        const hasSeenOnboarding = await AsyncStorage.getItem(
          USER_ONBOARDING_SEEN_KEY,
        );

        // if (!isMounted) {
        //   return;
        // }

        if (hasSeenOnboarding === 'true') {
          setOpenUserOnboarding(false);
          return;
        }

        setOpenUserOnboarding(true);
        // await AsyncStorage.setItem(USER_ONBOARDING_SEEN_KEY, 'true');
        
        // try {
        // } catch (writeError) {
        //   console.error('Error persisting onboarding status:', writeError);
        // }
      } catch (error) {
        console.error('Error checking onboarding status:', error);
        setOpenUserOnboarding(true);
      }
    };

    !isTablet && checkAndOpenOnboarding();
    // return () => {
    //   isMounted = false;
    // };
  }, []);


  const handleCloseOnboarding = useCallback(async () => {
    try {
      await AsyncStorage.setItem(USER_ONBOARDING_SEEN_KEY, 'true');
    } catch (error) {
      console.error('Error saving onboarding status:', error);
    } finally {
      setOpenUserOnboarding(false);
    }
  }, []);

  return (
    <>
      <View style={GlobalStyles.container}>
        <HeaderScreen title={t('menu.home')} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <View style={styles.content}>
            <View
              style={{
                flex: 1,
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 10,
              }}
            >
              <View
                style={{
                  flex: 1,
                  padding: 10,
                  paddingTop: 16,
                  backgroundColor: 'white',
                  borderRadius: 16,
                }}
              >
                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={[
                      GlobalStyles.h3,
                      { fontWeight: '700', marginBottom: 12 },
                    ]}
                  >
                    {t('home.dashboardSummary')}
                  </Text>
                  <ButtonElement
                    label={filterLabel} // active when filterDate is not empty
                    type="outline"
                    onPress={() => setOpenModalFilterDate(true)}
                  />
                </View>
                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 5,
                    backgroundColor: 'white',
                    borderRadius: 16,
                    // borderWidth: 1,
                    // borderColor: Colors.borderColor2,
                  }}
                >
                  <CardDashboard
                    secondary
                    date={comparisonLabel}
                    total={totalTransaction + ' ' + t('menu.transactions')}
                    icon={<SalesIcon width={20} />}
                    title={t('home.totalTransactions')}
                    persentage={
                      canReadReport() ? salesPercentageChangeValue : undefined
                    }
                    comparisonPrice={
                      canReadReport()
                        ? totalTransactionPrevMonth +
                          ' ' +
                          t('menu.transactions')
                        : undefined
                    }
                  />
                  <View
                    style={{ width: StyleSheet.hairlineWidth, backgroundColor: Colors.borderColor2 }}
                  />
                  {/* Hanya tampilkan Total Income jika punya akses read_report */}
                  {canReadReport() ? (
                    <CardDashboard
                      secondary
                      date={comparisonLabel}
                      total={formattedPrice(currency, subtotalTransactions)}
                      icon={
                        <TransactionIcon fill={Colors.primary} width={20} />
                      }
                      title={t('home.totalIncome')}
                      persentage={subTotalPercentageChangeValue}
                      comparisonPrice={formattedPrice(
                        currency,
                        subtotalTransactionsPrevMonth,
                      )}
                    />
                  ) : (
                    <CardDashboard
                      secondary
                      date={comparisonLabel}
                      total="***"
                      icon={
                        <TransactionIcon fill={Colors.primary} width={20} />
                      }
                      title={t('home.totalIncome')}
                      hideComparison
                    />
                  )}
                </View>
              </View>

              <View
                style={{
                  backgroundColor: 'white',
                  paddingHorizontal: 4,
                  borderRadius: 16,
                }}
              >
              <View style={styles.productRow}>
                <View style={styles.productRowLeft}>
                  <View style={styles.productIconWrapper}>
                    <ProductIcon fill={Colors.primary} width={20} />
                  </View>
                  <Text style={[GlobalStyles.h3, styles.productCount]}>
                    {stateProduct.products.length + ' ' + t('menu.products')}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.productRowRight}
                  onPress={() =>
                    navigation.navigate('Main', {
                      screen: 'HomeTab',
                      params: { screen: 'Product' },
                    })
                  }
                >
                  <Text style={[GlobalStyles.h4, { color: Colors.black, fontWeight: 'normal' }]}>
                    {t('home.showAll')}
                  </Text>
                  <ArrowLink />
                </TouchableOpacity>
              </View>
              </View>
            </View>
            <View style={[styles.containerSection]}>
              {/* <TouchableOpacity
                onPress={() => {
                  navigation.navigate('OAuthProfileSetup');
                }}>
                <Text>OAuth setup profile</Text>
              </TouchableOpacity> */}

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                }}
              >
                <Text
                  style={[
                    GlobalStyles.h3,
                    styles.historyTitle,
                    { marginBottom: 0 },
                  ]}
                >
                  {t('home.historyTransaction')}
                </Text>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}
                  onPress={() =>
                    navigation.navigate('HistoryTransaction' as any)
                  }
                >
                  <Text
                    style={[
                      GlobalStyles.h4,
                      {
                        color: Colors.black,
                        fontWeight: 'normal',
                      },
                    ]}
                  >
                    {t('home.showAll')}
                  </Text>
                  <ArrowLink />
                </TouchableOpacity>
              </View>
              <View style={{ minHeight: 300 }}>
                {loading ? (
                  <LoadingComponent />
                ) : transactions.length === 0 ? (
                  <NoTransactions />
                ) : (
                  <FlatList
                    data={transactions}
                    keyExtractor={item => item.guid}
                    renderItem={renderTransactionItem}
                    showsVerticalScrollIndicator={false}
                    initialNumToRender={10}
                    maxToRenderPerBatch={10}
                    windowSize={5}
                    removeClippedSubviews={true}
                  />
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
      <DetailInvoiceTablet
        openModal={openModalDetail}
        setModalOpen={setOpenModalDetail}
        user={user}
        storeId={transactionDataSingle?.storeId ?? storeId}
        transactionData={transactionDataSingle}
      />
      <ModalComponent
        modalOpen={openModalFilterDate}
        setModalOpen={setOpenModalFilterDate}
        title={t('modalFilter.FilterDate')}
      >
        <View style={{ gap: 6 }}>
          {filterOptions.map((item, index) => {
            const isActive = filterType === item.value;
            return (
              <TouchableOpacity
                key={index}
                onPress={() => {
                  setFilterType(item.value);
                  setOpenModalFilterDate(false);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  backgroundColor: isActive ? Colors.primary : '#F5F5F5',
                }}
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    borderWidth: isActive ? 0 : 1.5,
                    borderColor: '#D0D0D0',
                    backgroundColor: isActive ? Colors.white : 'transparent',
                    justifyContent: 'center',
                    alignItems: 'center',
                    marginRight: 12,
                  }}
                >
                  {isActive && (
                    <CeklisIcon color={Colors.primary} width={14} height={14} />
                  )}
                </View>
                <Text
                  style={[
                    GlobalStyles.h4,
                    {
                      fontWeight: isActive ? '600' : '400',
                      color: isActive ? Colors.white : Colors.black,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ModalComponent>
      {/* {__DEV__  && !isTablet && (
        <TouchableOpacity
          onPress={handleResetOnboardingForDev}
          style={styles.devResetButton}
        >
          <Text style={styles.devResetButtonText}>Reset onboarding (DEV)</Text>
        </TouchableOpacity>
      )} */}
      {!isTablet && (
        <UserOnboarding 
          modalOpen={openUserOnboarding}
          setModalOpen={handleCloseOnboarding}
        />
      )}
    </>
  );
};

const NoTransactions = () => {
  const { t } = useTranslation();
  const GlobalStyles = useGlobalStyles();

  return (
    <View style={styles.noTransactionContainer}>
      <Text style={[GlobalStyles.h4, styles.noTransactionText]}>
        {t('home.noTransaction')}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
  containerSection: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 10,
    marginBottom: 10,
    height: '100%',
  },
  historyTitle: {
    marginBottom: 16,
    fontWeight: '600',
  },
  noTransactionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  noTransactionText: {
    fontWeight: '400',
    textAlign: 'center',
    color: Colors.secondary,
  },
  devResetButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: '#111827',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    zIndex: 10,
  },
  devResetButtonText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 14,
  },
  productRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  productIconWrapper: {
    width: 32,
    height: 32,
    backgroundColor: Colors.buttonSecondary,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productCount: {
    fontWeight: '700',
    color: Colors.black,
  },
  productRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

export default Home;
