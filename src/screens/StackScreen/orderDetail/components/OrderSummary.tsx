import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Divider } from 'react-native-paper';
import { GlobalStyles } from '../../../../contants/GlobalStyles';
import Colors from '../../../../contants/Colors';
import { formattedPrice } from '../../../../utils/NumberFormat';
import { useCurrency } from '../../../../contexts/CurrencyContext';

interface OrderSummaryProps {
  tabName: string;
  filteredCartByTab: any[];
  handleClearCart: () => void;
  t: (key: string) => string;
}

const OrderSummary: React.FC<OrderSummaryProps> = ({
  tabName,
  filteredCartByTab,
  handleClearCart,
  t,
}) => {
  const { currency } = useCurrency();

  return (
    <View style={{
      marginBottom: 8,
    }}>
      <View style={styles.headerRow}>
        <Text
          style={[
            GlobalStyles.h4,
            {
              color: Colors.black,
            },
          ]}
        >
          Transaksi {tabName}
        </Text>
        <TouchableOpacity onPress={handleClearCart} style={styles.redButton}>
          <Text style={styles.redButtonText}>Kosongkan</Text>
        </TouchableOpacity>
      </View>
      <View>
        {filteredCartByTab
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
    </View>
  );
};

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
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
  },
  itemQty: {
    // fontSize: 12,
    fontWeight: '500',
    backgroundColor: '#ECF3FE',
    paddingHorizontal: 8,
    borderRadius: 100,
    color: Colors.primary,
  },
  itemPrice: {
    color: Colors.black,
    fontSize: 14,
  },
  redButton: {
    // backgroundColor: Colors.redSecondary,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 100,
  },
  redButtonText: {
    color: Colors.red,
    textDecorationLine: 'underline',
    // fontSize: 11,
    fontWeight: '500',
  },
});

export default OrderSummary;
