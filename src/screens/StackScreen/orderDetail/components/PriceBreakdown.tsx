import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import Colors from '../../../../contants/Colors';
import {formattedPrice} from '../../../../utils/NumberFormat';
import InfoIcon from '../../../../assets/svg/InfoIcon';
import {useNavigation} from '@react-navigation/native';

interface PriceBreakdownProps {
  totalAmountWithOutTaxDiscount: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: string;
  nominalDiscount: number;
  handleResetNominalDiscount: () => void;
  taxName?: string;
  taxValue?: number | string;
  discountName?: string;
  discountValue?: number | string;
  t: (key: string) => string;
}

const PriceBreakdown: React.FC<PriceBreakdownProps> = ({
  totalAmountWithOutTaxDiscount,
  taxAmount,
  discountAmount,
  totalAmount,
  currency,
  nominalDiscount,
  handleResetNominalDiscount,
  taxName,
  taxValue,
  discountName,
  discountValue,
  t,
}) => {
  const navigation = useNavigation<any>();

  const getPercentValue = (name?: string, value?: Number | string) => {
    if (!name && !value) return '';

    return `${name} - ${value}%`;
  };
  
  return (
    <View
      style={{
        marginBottom: 16,
        marginTop: 8,
      }}>
      <View
        style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>
          {t('detailOrder.totalShopping')}
        </Text>
        <Text style={styles.summaryValue}>
          {formattedPrice(currency, totalAmountWithOutTaxDiscount)}
        </Text>
      </View>

      <View
        style={styles.summaryRow}>
        <View style={styles.summaryLabelRow}>
          <Text style={styles.summaryLabel}>
            {`${t('detailOrder.tax')} ${getPercentValue(taxName, taxValue)}`}
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Tax')}
            activeOpacity={0.7}
          >
            <InfoIcon width={16} height={16} />
          </TouchableOpacity>
        </View>
        <Text style={styles.summaryValue}>
          {formattedPrice(currency, taxAmount)}
        </Text>
      </View>

      <View
        style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>
          {`${t('detailOrder.discount')} ${
            nominalDiscount > 0 ? '' : getPercentValue(discountName, discountValue)
          }`}
        </Text>
        <View style={styles.summaryLabelRow}>
          {nominalDiscount > 0 && (
            <TouchableOpacity
              onPress={handleResetNominalDiscount}
              style={styles.resetNominalButton}
            >
              <Text style={styles.resetNominalButtonText}>×</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.summaryValue}>
            {formattedPrice(currency, discountAmount)}
          </Text>
        </View>
      </View>

      {/* <Divider style={{marginTop: 16}} />

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 16,
        }}>
        <Text style={[GlobalStyles.h4, styles.textPrice]}>Total</Text>
        <Text style={[GlobalStyles.h4, styles.textPrice]}>
          {formattedPrice(currency, totalAmount)}
        </Text>
      </View> */}
    </View>
  );
};

export default PriceBreakdown;

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
    lineHeight: 24,
  },
});
