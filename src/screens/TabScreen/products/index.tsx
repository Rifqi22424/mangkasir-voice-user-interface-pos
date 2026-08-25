import React, { useEffect, useRef, useState } from 'react';
import { View, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ProductItem from '../../../components/ProductComponent/ProductItem';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import ProductLayout from '../../../layouts/ProductLayout/ProductLayout';
import Colors from '../../../contants/Colors';
import { GlobalStyles, useGlobalStyles } from '../../../contants/GlobalStyles';
import ButtonIcon from '../../../components/element/Button/ButtonIcon';
import Plus from '../../../assets/svg/Plus';
import {
  CompositeNavigationProp,
  useNavigation,
} from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSelector } from 'react-redux';
import { RootState } from '../../../redux/store';
import { useDimensions } from '../../../utils/dimensi';
import { useTranslation } from 'react-i18next';
import {
  HomeTabParamList,
  RootStackParamList,
} from '../../../navigation/RootParamList';
import { useProductOperations } from '../../../hooks/useProductOperations';
import { useSlidePanelAnimation } from '../../../hooks/useSlidePanelAnimation';
import { ProductSlidePanel } from '../../../components/Product/ProductSlidePanel';
import { productStyles as styles } from './Products.styles';
import { usePermissionCheck } from '../../../hooks/usePermissionCheck';
import { useOfflineMode } from '../../../contexts/OfflineMode';

type ProductScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<HomeTabParamList, 'Product'>,
  StackNavigationProp<RootStackParamList>
>;

const ProductScreen = () => {
  const viewModeStorageKey = 'product_view_mode';
  const [sreachProduct, setSreachProduct] = useState<string>('');
  const navigation = useNavigation<ProductScreenNavigationProp>();
  const [viewMode, setViewMode] = useState<'list' | 'block'>('block');
  const scrollY2 = useRef(0);
  const categoriesState = useSelector((s: RootState) => s.category);
  const categories = categoriesState.categories;
  const { isTablet } = useDimensions();
  const loading = useSelector((s: RootState) => s.product.loading);
  const { t } = useTranslation();
  const { canManageProduct, canManageCategory } = usePermissionCheck();
  const { isOfflineMode } = useOfflineMode();
  const GlobalStyles = useGlobalStyles();

  const {
    memoizedProducts,
    selectedProduct,
    showAddProduct,
    setShowAddProduct,
    showEditProduct,
    setShowEditProduct,
    handleEditProduct,
    handleAddProduct,
    resetProductState,
  } = useProductOperations(t);

  const { slideAnim, animateSlide, closeSlidePanel } = useSlidePanelAnimation(
    showAddProduct,
    showEditProduct,
  );

  const handleScroll2 = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const currentScrollY = event.nativeEvent.contentOffset.y;
    const isScrollingUp = currentScrollY < scrollY2.current;
    scrollY2.current = currentScrollY;
  };

  useEffect(() => {
    let mounted = true;
    const loadViewMode = async () => {
      try {
        const stored = await AsyncStorage.getItem(viewModeStorageKey);
        if (mounted && (stored === 'list' || stored === 'block')) {
          setViewMode(stored);
        }
      } catch (error) {
        console.warn('Failed to load view mode preference', error);
      }
    };
    loadViewMode();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const saveViewMode = async () => {
      try {
        await AsyncStorage.setItem(viewModeStorageKey, viewMode);
      } catch (error) {
        console.warn('Failed to save view mode preference', error);
      }
    };
    saveViewMode();
  }, [viewMode]);

  const onEditProduct = (product: any) => {
    handleEditProduct(product, isTablet, animateSlide);
  };

  const onAddProduct = () => {
    handleAddProduct(isTablet, navigation, animateSlide);
  };

  const onClosePanel = () => {
    closeSlidePanel(resetProductState);
  };

  const renderItem = ({ item }: { item: any }) => (
    <ProductItem
      product={item}
      viewMode={viewMode}
      onEditPress={() => onEditProduct(item)}
      showEditProduct={showEditProduct && selectedProduct?.guid === item.guid}
      canEdit={canManageProduct()}
    />
  );

  return (
    <>
      <View style={GlobalStyles.container}>
        <HeaderScreen
          title={t('menu.products')}
          menuOptions={
            canManageCategory() && !isOfflineMode
              ? [{ label: t('categoryManagement.popupTitle'), route: 'ManageCategory' }]
              : []
          }
        />
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            gap: 10,
          }}
        >
          <View style={styles.container}>
            <ProductLayout
              products={memoizedProducts}
              searchProduct={sreachProduct}
              setSearchProduct={setSreachProduct}
              viewMode={viewMode}
              setViewMode={setViewMode}
              categories={categories}
              renderItem={renderItem}
              handleScroll2={handleScroll2}
              loading={loading}
              showSyncButton={false}
            />
            {/* Hanya tampilkan tombol Add jika user punya permission manage_product */}
            {canManageProduct() && !isOfflineMode && !showAddProduct && (
              <View style={styles.addButtonContainer}>
                <ButtonIcon
                  customStyle={styles.addButton}
                  handleButton={onAddProduct}
                  content={<Plus stroke="white" width={14} height={14} />}
                  label={t('form.addProduct')}
                />
              </View>
            )}
          </View>
          {isTablet && (
            <ProductSlidePanel
              showAddProduct={showAddProduct}
              showEditProduct={showEditProduct}
              slideAnim={slideAnim}
              selectedProduct={selectedProduct}
              onClose={onClosePanel}
              setShowAddProduct={setShowAddProduct}
            />
          )}
        </View>
      </View>
    </>
  );
};

export default ProductScreen;
