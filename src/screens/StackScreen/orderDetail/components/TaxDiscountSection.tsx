import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useColorScheme,
} from 'react-native';
// import Select from '../../../../../components/element/Select';
import { Text } from 'react-native';
import Colors from '../../../../contants/Colors';
import Select from '../../../../components/element/Select';
import { t } from 'i18next';

interface TaxDiscountSectionProps {
  selectedDiscount?: string;
  discountData?: any[];
  setSelectedDiscount: (value: any) => void;
  handleDiscountReset: () => void;
  resetDiscountKey: number;
  setDiscountModalVisible: (value: boolean) => void;
}

const TaxDiscountSection: React.FC<TaxDiscountSectionProps> = ({
  selectedDiscount,
  discountData,
  setSelectedDiscount,
  handleDiscountReset,
  resetDiscountKey,
  setDiscountModalVisible,
}) => {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  const pickerBgColor = isDarkMode ? '#2C2C2E' : '#F5F5F5';

  return (
    <View>
      <View style={styles.selectContainer}>
        <View style={styles.selectWrapper}>
          {selectedDiscount && (
            <TouchableOpacity
              onPress={handleDiscountReset}
              style={styles.resetButton}
            >
              <Text style={styles.resetButtonText}>×</Text>
            </TouchableOpacity>
          )}
          <Select
            selectedValue={selectedDiscount || ''}
            onValueChange={(val: any) => {
              if (val) setSelectedDiscount(val);
            }}
            items={
              discountData?.map(item => ({ id: item.key, name: item.value })) ||
              []
            }
            // customStyle={[
            //   styles.pickerContainer,
            //   {
            //     // backgroundColor: pickerBgColor,
            //     borderColor: Colors.borderColor,
            //   },
            // ]}
            label={t('orders.discount')}
            floatingLabel
          />
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setDiscountModalVisible(true)}
        >
          <Text style={styles.addButtonText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  selectContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectWrapper: {
    flex: 1,
  },
  pickerContainer: {
    borderRadius: 12,
    // overflow: 'hidden',
    // borderWidth: 1,
    paddingLeft: Platform.OS === 'ios' ? 0 : 0,
  },
  picker: {
    height: Platform.OS === 'ios' ? 150 : 50,
  },
  resetButton: {
    position: 'absolute',
    right: 40,
    top: Platform.OS === 'ios' ? 10 : 10,
    zIndex: 1,
    // backgroundColor: '#ff4444',
    borderRadius: 100,
    width: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  resetButtonText: {
    color: 'red',
    fontSize: 20,
    fontFamily: 'Inter-Regular',
    bottom: 5,
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  addButtonText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
});

export default TaxDiscountSection;
