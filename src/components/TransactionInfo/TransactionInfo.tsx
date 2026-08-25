import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface TransactionInfoProps {
  firstText: any;
  secondText: any;
  secondaryStyle?: boolean;
  customStyle?: any;
  priceQty?: boolean;
  price?: string;
  qty?: string;
  unit?: string;
  customContainerMargin?: number;
}

const TransactionInfo: React.FC<TransactionInfoProps> = ({
  firstText,
  secondText,
  secondaryStyle,
  customStyle,
  priceQty = false,
  price,
  qty,
  unit,
  customContainerMargin
}) => {
  return (
    <View style={[styles.container, { marginBottom: customContainerMargin ?? 8 }]}>
      <View
        style={{
          flexDirection: 'column',
          flex: 1,
          // marginRight: 80,
        }}
      >
        <Text style={[styles.text, secondaryStyle && styles.secondaryText]}>
          {firstText}
        </Text>
        {priceQty && (
          <Text style={[styles.text, secondaryStyle && styles.secondaryText]}>
            {qty}
            {unit ? ` ${unit}` : ''} x {price}
          </Text>
        )}
      </View>
      <Text
        style={[
          styles.text,
          secondaryStyle && styles.secondaryText,
          customStyle,
        ]}
      >
        {secondText}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  text: {
    fontSize: 12,
    color: '#000',
    fontWeight: '500',
  },
  secondaryText: {
    fontSize: 12,
    color: '#000',
    fontWeight: '400',
  },
});

export default TransactionInfo;
