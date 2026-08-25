import React from 'react';
import {View, Text, TouchableOpacity, Animated, StyleSheet} from 'react-native';
import Colors from '../../contants/Colors';
import {GlobalStyles} from '../../contants/GlobalStyles';
import AddProduct from '../../screens/StackScreen/ProductAction/addProduct';
import EditProduct from '../../screens/StackScreen/ProductAction/editProduct';

interface ProductSlidePanelProps {
  showAddProduct: boolean;
  showEditProduct: boolean;
  slideAnim: Animated.Value;
  selectedProduct: any;
  onClose: () => void;
  setShowAddProduct: (show: boolean) => void;
}

export const ProductSlidePanel: React.FC<ProductSlidePanelProps> = ({
  showAddProduct,
  showEditProduct,
  slideAnim,
  selectedProduct,
  onClose,
  setShowAddProduct,
}) => {
  if (!showAddProduct && !showEditProduct) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{translateX: slideAnim}],
        },
      ]}>
      <View style={styles.header}>
        <Text style={[GlobalStyles.h3, styles.title]}>
          {showAddProduct ? 'Tambah Produk' : 'Ubah Produk'}
        </Text>
        <TouchableOpacity onPress={onClose}>
          <Text style={[GlobalStyles.h3, {color: Colors.red}]}>X</Text>
        </TouchableOpacity>
      </View>
      {showAddProduct && (
        <AddProduct setOpen={setShowAddProduct} open={showAddProduct} />
      )}
      {showEditProduct && (
        <EditProduct
          onClose={onClose}
          productItem={selectedProduct}
          key={selectedProduct?.guid}
        />
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: 10,
    paddingTop: 14,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 10,
  },
  title: {
    color: Colors.black,
  },
  closeButton: {
    color: Colors.black,
    opacity: 0.5,
  },
});
