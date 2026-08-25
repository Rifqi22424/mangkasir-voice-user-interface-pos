import React, { useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { ActivityIndicator, Divider } from 'react-native-paper';
import { GlobalStyles } from '../../../../contants/GlobalStyles';
import Colors from '../../../../contants/Colors';
import { windowHeight, windowWidth } from '../../../../utils/dimensi';
import { formattedPrice } from '../../../../utils/NumberFormat';
import { useKeyboard } from '../../../../hooks/useKeyboard';

interface PaymentSectionProps {
  paymentAmount: string;
  changeAmount: number;
  loading: boolean;
  currency: string;
  selection?: { start: number; end?: number };
  handleChangeText: (text: string) => void;
  handleTransaction: () => void;
  totalAmount?: number;
  isFirstInput?: boolean;
  handleExactPayment: () => void;
  totalInputValue: string;
  isTotalInputFocused: boolean;
  handleTotalInputFocus: () => void;
  handleTotalInputChange: (text: string) => void;
  handleTotalInputBlur: () => void;
  handleTotalInputSubmit: () => void;
  t: (key: string) => string;
}

const PaymentSection: React.FC<PaymentSectionProps> = ({
  paymentAmount,
  changeAmount,
  loading,
  currency,
  selection,
  handleChangeText,
  handleTransaction,
  totalAmount,
  isFirstInput,
  handleExactPayment,
  totalInputValue,
  isTotalInputFocused,
  handleTotalInputFocus,
  handleTotalInputChange,
  handleTotalInputBlur,
  handleTotalInputSubmit,
  t,
}) => {
  const inputRef = useRef<any>(null);
  const isKeyboardVisible = useKeyboard();
  useEffect(() => {
    if (isFirstInput) {
      const id = setTimeout(() => {
        inputRef.current?.focus?.();
      }, 120);
      return () => clearTimeout(id);
    }
  }, [isFirstInput]);

  return (
    <View
      style={{
        // backgroundColor: 'yellow',
        // position: 'absolute',
        // bottom: 0,
        
        // bottom: 16,
        // width: '100%',
        // marginBottom: isKeyboardVisible ? 20 : 0
      }}>
      <View
        style={[
          styles.card,
          {
            marginHorizontal: windowWidth * 0.02,
            // paddingBottom: windowHeight * 0.02,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: Colors.borderColor2,
            gap: 16,
          },
        ]}>
        <View style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          // alignContent: 'center',
          alignItems: 'center'
          // marginBottom: 16,
        }}>
          <Text
            style={[
              GlobalStyles.h4,
              {
                color: Colors.black,
                fontWeight: '500',
              },
            ]}>
            {t('detailOrder.totalPayment')}{' '}
          </Text>
          <TextInput
            style={[styles.input, styles.totalInput]}
            keyboardType="numeric"
            value={
              isTotalInputFocused
                ? totalInputValue
                : formattedPrice(currency, totalAmount?.toString() || '0')
            }
            onFocus={handleTotalInputFocus}
            onChangeText={handleTotalInputChange}
            onBlur={handleTotalInputBlur}
            onSubmitEditing={handleTotalInputSubmit}
            returnKeyType="done"
          />
        </View>
        <View 
          style={{ 
            borderWidth:0.5,
            borderColor: Colors.borderColor2
           }}
        />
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
                  fontWeight: 500,
                },
              ]}>
              {t('detailOrder.pay')}
            </Text>
            <View>
              <View style={styles.inputWithButton}>
                <TextInput
                  style={[styles.inputInner]}
                  ref={inputRef}
                  placeholder={formattedPrice(
                    currency,
                    totalAmount?.toString() || '0',
                  )}
                  keyboardType="numeric"
                  value={paymentAmount}
                  selection={selection}
                  onChangeText={handleChangeText}
                  placeholderTextColor={Colors.borderColor2}
                />
                <TouchableOpacity
                  onPress={handleExactPayment}
                  style={styles.exactButton}
                >
                  <Text style={styles.exactButtonText}>Pas</Text>
                </TouchableOpacity>
              </View>
            </View>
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
                  fontWeight: 500,
                },
              ]}>
              {t('detailOrder.change')}
            </Text>
            <View>
              <TextInput
                style={styles.input}
                placeholder="0"
                value={formattedPrice(currency, changeAmount.toString())}
                editable={false}
              />
            </View>
          </View>
        </View>
        <TouchableOpacity
          style={{
            backgroundColor: Colors.primary,
            paddingHorizontal: 16,
            borderRadius: 100,
            justifyContent: 'center',
            alignItems: 'center',
            // marginTop: 16,
            paddingVertical: 16,
          }}
          disabled={loading}
          onPress={handleTransaction}>
          {loading ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={{ color: 'white', fontWeight: 'bold' }}>
              {t('detailOrder.finish')}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'white',
    paddingHorizontal: 16,
    borderRadius: 16,
    // marginBottom: 16,
    paddingVertical: 24,
  },
  input: {
    backgroundColor: '#F5F5F5',
    borderRadius: 100,
    paddingHorizontal: 16,
    width: '100%',
    color: Colors.black,
  },
  totalInput: {
    backgroundColor: Colors.white,
    borderColor: Colors.borderColor2,
    borderWidth: 1,
    fontWeight: 'bold',
    width: 'auto',
    // minWidth: 120,
    textAlign: 'right',
    paddingVertical: 6,
  },
  inputWithButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderColor: Colors.borderColor2,
    borderWidth: 1,
    borderRadius: 100,
    backgroundColor: Colors.white,
    paddingLeft: 10,
  },
  inputInner: {
    flex: 1,
    height: 40,
    color: Colors.black,
    paddingVertical: 0,
  },
  exactButton: {
    // backgroundColor: '#ECF3FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    marginRight: 4,
  },
  exactButtonText: {
    color: Colors.primary,
    textDecorationLine: 'underline',
    // fontSize: 11,
    fontWeight: '500',
  },
});

export default PaymentSection;
