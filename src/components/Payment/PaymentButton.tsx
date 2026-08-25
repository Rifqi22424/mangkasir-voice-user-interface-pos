import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import {windowHeight, windowWidth} from '../../utils/dimensi';
import {GlobalStyles} from '../../contants/GlobalStyles';
import Colors from '../../contants/Colors';
import {FormatUSD} from '../../utils/NumberFormat';
import {useTranslation} from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
interface PaymentSectionProps {
  paymentAmount: string;
  setPaymentAmount: (amount: string) => void;
  changeAmount: number;
  loading: boolean;
  handleCompleteTransaction: () => void;
}

const PaymentSection: React.FC<PaymentSectionProps> = ({
  paymentAmount,
  setPaymentAmount,
  changeAmount,
  loading,
  handleCompleteTransaction,
}) => {
  const {t} = useTranslation();
  return (
    <View
      style={{
        backgroundColor: 'transparent',
        // position: 'absolute',
        // bottom: -10,
        width: '100%',
      }}>
      <View style={[styles.card]}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
          }}>
          <View
            style={{
              width: '48%',
            }}>
            <Text
              style={[
                GlobalStyles.h4,
                {
                  marginBottom: 8,
                  color: Colors.black,
                  fontWeight: '500',
                },
              ]}>
              Bayar
            </Text>
            <SafeAreaView>
              <TextInput
                style={styles.input}
                placeholder="Masukan Nominal"
                keyboardType="numeric"
                value={paymentAmount}
                onChangeText={setPaymentAmount}
                placeholderTextColor={Colors.borderColor2}
              />
            </SafeAreaView>
          </View>
          <View
            style={{
              width: '48%',
            }}>
            <Text
              style={[
                GlobalStyles.h4,
                {
                  marginBottom: 8,
                  color: Colors.black,
                  fontWeight: '500',
                },
              ]}>
              {t('global.back')}
            </Text>
            <SafeAreaView>
              <TextInput
                style={styles.input}
                placeholder="0"
                value={FormatUSD(changeAmount.toString())}
                editable={false}
              />
            </SafeAreaView>
          </View>
        </View>
        <TouchableOpacity
          style={{
            backgroundColor: Colors.primary,
            paddingHorizontal: 16,
            borderRadius: 100,
            justifyContent: 'center',
            alignItems: 'center',
            marginTop: 10,
            height: windowHeight * 0.07,
          }}
          disabled={loading}
          onPress={handleCompleteTransaction}>
          {loading ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={{color: 'white', fontWeight: 'bold'}}>Selesaikan</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    // borderRadius: 10,
    padding: 16,
    // shadowColor: '#000',
    // shadowOffset: {width: 0, height: 2},
    // shadowOpacity: 0.1,
    // shadowRadius: 8,
    // elevation: 5,
  },
  input: {
    height: 40,
    borderColor: Colors.borderColor2,
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 10,
    backgroundColor: '#F5F5F5',
  },
});

export default PaymentSection;
