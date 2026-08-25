import React, {useState, useCallback, useMemo, useEffect} from 'react';
import {View, ToastAndroid, StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {postProduct} from '../../services/Product/ProductService';
import {useSelector} from 'react-redux';
import {RootState} from '../../redux/store';
import {StackNavigationProp} from '@react-navigation/stack';
import {RootStackParamList} from '../../navigation/RootParamList';
import CategoryFilter from '../../components/ProductComponent/CategoryFilter';
import ProductList from '../../components/ProductComponent/ProductList';
import SearchBar from '../../components/ProductComponent/SeacrBar';
// import {GlobalStyles} from '../../contants/GlobalStyles';
import Colors from '../../contants/Colors';
import {Product} from '../../types/ProductInterface';
import {CategoryInterface} from '../../types/CategoryInterface';
import LoadingComponent from '../../components/ui/LoadingComponent';
import ButtonElement from '../../components/element/Button/Button';
import SyncIcon from '../../assets/svg/syncIcon';
import useFetchProducts from '../../services/Product/useFetchProduct';
import useCheckInternet from '../../hooks/useCheckInternet';
import {useOfflineMode} from '../../contexts/OfflineMode';
import CategoryServiceSql from '../../database/categoryService/CategoryServiceSql';
import {useTranslation} from 'react-i18next';
import productService from '../../database/productService/productService';
import {useStoreId} from '../../contexts/StoreIdContext';
import { useGlobalStyles } from '../../contants/GlobalStyles';

interface ProductLayoutProps {
  searchProduct: string;
  setSearchProduct: (searchProduct: string) => void;
  viewMode: 'list' | 'block';
  setViewMode: (viewMode: 'list' | 'block') => void;
  categories: CategoryInterface[];
  renderItem: ({item}: {item: any}) => React.ReactNode;
  handleScroll2: (event: any) => void;
  tabId?: any;
  orderPage?: boolean;
  products?: Product[];
  loading?: boolean;
  showScanIcon?: boolean
  showSyncButton?: boolean;
  extraData?: any;
}

const ProductLayout: React.FC<ProductLayoutProps> = ({
  searchProduct,
  setSearchProduct,
  viewMode,
  setViewMode,
  categories,
  renderItem,
  handleScroll2,
  tabId,
  orderPage = false,
  products: productsProps,
  loading,
  showScanIcon = false,
  showSyncButton = true,
  extraData,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const state = useSelector((r: RootState) => r.product);
  const {storeId} = useStoreId();
  const {hasInternet} = useCheckInternet();
  const {isOfflineMode} = useOfflineMode();
  const {fetchProducts, syncProducts, getProductByPendingSync, loadingSync} =
    useFetchProducts();
  const {t} = useTranslation();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();

  const filteredProducts = useMemo(() => {
    const data = productsProps ?? [];
    if (data.length === 0) {
      return [];
    }

    const hasCategoryFilter = selectedCategory !== null;
    const trimmedSearch = searchProduct?.trim() ?? '';
    const hasSearch = trimmedSearch.length > 0;

    if (!hasCategoryFilter && !hasSearch) {
      return data;
    }

    let result = data;

    if (hasCategoryFilter) {
      result = result.filter(product => {
        const categoryId = product.category?.id || product.product_category_id;
        const numericCategoryId = Number(categoryId);
        const numericSelectedCategory = Number(selectedCategory);

        return numericCategoryId === numericSelectedCategory;
      });
    }

    if (hasSearch) {
      const lowercaseSearch = trimmedSearch.toLowerCase();
      result = result.filter(
        product =>
          product.name?.toLowerCase()?.includes(lowercaseSearch) || false,
      );
    }

    return result;
  }, [productsProps, searchProduct, selectedCategory]);

  const productsToRender = filteredProducts;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchProducts();
    } catch (error) {
      console.error('Error refreshing products:', error);
      ToastAndroid.show('Failed to refresh products', ToastAndroid.SHORT);
    } finally {
      setRefreshing(false);
    }
  }, [fetchProducts]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const categoryOffline = await CategoryServiceSql.fetchAllCategories();
        if (categoryOffline.length === 0) {
          console.warn('No categories found in local storage.');
        }
      } catch (error) {
        console.error('Error fetching categories:', error);
      }
    };
    fetchCategories();
  }, []);

  const renderContent = () => {
    if (loading || loadingSync || state.isSyncing) {
      return (
        <View style={styles.loadingContainer}>
          <LoadingComponent />
        </View>
      );
    }

    return (
      <ProductList
        products={productsToRender}
        renderItem={renderItem}
        viewMode={viewMode}
        handleScroll={handleScroll2}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        isLoading={loading}
        emptyMessage={t('global.noProductFound')}
        extraData={extraData}
      />
    );
  };

  const handleScanBarcode = () => {
    if (orderPage) {
      navigation.navigate('ScanBarcode', {tabId});
    } else {
      navigation.navigate('ScanEditByBarcode');
    }
  };

  const handleSyncOfflineProducts = async () => {
    if (!hasInternet || isOfflineMode) {
      ToastAndroid.show(t('global.noConection'), ToastAndroid.SHORT);
      return;
    }
    try {
      await syncProducts();
    } catch (error) {
      console.error('Error syncing products:', error);
      ToastAndroid.show('Failed to sync products', ToastAndroid.SHORT);
    }
  };

  return (
    <View>
      {
        showSyncButton && (
        <View style={styles.syncButton}>
          <ButtonElement
            label={t('global.sync')}
            type="borderNone"
            icon={<SyncIcon color={Colors.primary} width={18} height={18} />}
            onPress={handleSyncOfflineProducts}
            customStyle={{paddingVertical: 0}}
          />
        </View>
        )
      }
      {/* <ButtonElement
        label={t('global.sync')}
        type="borderNone"
        icon={<SyncIcon color={Colors.primary} width={18} height={18} />}
        onPress={handleSyncOfflineProducts}
        customStyle={{paddingVertical: 0}}
      /> */}
      <SearchBar
        sreachProduct={searchProduct}
        setSreachProduct={setSearchProduct}
        viewMode={viewMode}
        setViewMode={setViewMode}
        navigateToScan={handleScanBarcode}
        showScan={showScanIcon}
      />
      <CategoryFilter
        categories={categories}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
      />
      {renderContent()}
    </View>
  );
};

export default React.memo(ProductLayout);

const styles = StyleSheet.create({
  syncButton: {
    // marginBottom: 10,
  },
  // syncButtonText: {
  //   color: Colors.primary,
  //   fontWeight: '400',
  // },
  loadingContainer: {
    marginTop: '50%',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
