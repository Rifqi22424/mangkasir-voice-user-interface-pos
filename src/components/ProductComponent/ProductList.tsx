import React, {useMemo} from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Text,
  RefreshControl,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Product} from '../../types/ProductInterface';
import {useDimensions} from '../../utils/dimensi';

interface ProductListProps {
  renderItem: any;
  viewMode: 'list' | 'block';
  handleScroll: (event: any) => void;
  refreshing: boolean;
  onRefresh: () => void;
  loadMoreProducts?: () => void;
  isLoadingMore?: boolean;
  products?: Product[];
  isLoading?: boolean;
  emptyMessage?: string;
  extraData?: any;
  // hasMoreProduct?: boolean;
}

const ProductList: React.FC<ProductListProps> = ({
  renderItem,
  viewMode,
  handleScroll,
  refreshing,
  onRefresh,
  loadMoreProducts,
  isLoadingMore,
  products,
  isLoading,
  emptyMessage,
  extraData,
  // hasMoreProduct,
}) => {
  // const [storeId, setStoreId] = useState<number | ''>('');
  // getStoreId(setStoreId);
  // const {isTablet} = useDimensions();
  // const {hasMoreProduct} = useViewMore();
  // console.log('hasMoreProduct', hasMoreProduct);
  const renderFooter = () => {
    if (isLoadingMore) {
      return (
        <View style={styles.loadingMore}>
          <ActivityIndicator size="large" />
        </View>
      );
    }
    // if (hasMoreProduct) {
    //   return (
    //     <View style={styles.footer}>
    //       <Button title="View More" onPress={loadMoreProducts} />
    //     </View>
    //   );
    // }
    // return null;
    return <View style={{height: 40}}></View>;
  };

  const {isTablet} = useDimensions();
  const insets = useSafeAreaInsets();
  const productData = products ?? [];
  const isEmpty = productData.length === 0;

  const numColumns = useMemo(() => {
    if (viewMode === 'block') {
      return isTablet ? 3 : 2;
    }
    return 1;
  }, [viewMode, isTablet]);

  // const filterListProductByStore = products?.filter(
  //   (item: Product) => item.storeId === storeId,
  // );

  const renderEmptyComponent = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyText}>
        {emptyMessage ?? 'No products available'}
      </Text>
    </View>
  );

  const contentContainerStyle = useMemo(
    () =>
      isEmpty
        ? styles.emptyContentContainer
        : {
            paddingBottom: isTablet ? 100 + insets.bottom : 120 + insets.bottom,
          },
    [isEmpty, isTablet, insets.bottom],
  );

  return (
    <FlatList
      data={productData}
      key={`${viewMode}-${numColumns}`}
      renderItem={renderItem}
      // style={styles.list}
      keyExtractor={(item, index) =>
        (item?.guid ?? item?.id ?? index).toString()
      }
      columnWrapperStyle={
        viewMode === 'block' && numColumns > 1 ? styles.columnWrapper : null
      }
      numColumns={numColumns}
      onScroll={handleScroll}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      contentContainerStyle={contentContainerStyle}
      keyboardShouldPersistTaps="always"
      ListEmptyComponent={renderEmptyComponent}
      ListFooterComponent={renderFooter}
      // onEndReached={loadMoreProducts}
      // onEndReachedThreshold={0}
      initialNumToRender={20}
      windowSize={5}
      maxToRenderPerBatch={10}
      removeClippedSubviews={true}
      extraData={extraData ?? productData}
    />
  );
};

const styles = StyleSheet.create({
  list: {
    // flex: 1,
    width: '100%',
    marginBottom: 28,
  },
  columnWrapper: {
    justifyContent: 'flex-start',
    gap: 12,
  },
  loadingMore: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  footer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyText: {
    fontSize: 16,
    color: 'gray',
  },
  emptyContentContainer: {
    flexGrow: 1,
  },
});

export default React.memo(ProductList);
