import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  Pressable,
  Platform,
  ScrollView,
  Animated,
} from 'react-native';
import {useGlobalStyles} from '../../../contants/GlobalStyles';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import Colors from '../../../contants/Colors';
import TransactionIcon from '../../../assets/svg/Transaction';
import DeleteIcon from '../../../assets/svg/Delete';
import Input from '../../../components/element/Input/Input';
import ButtonElement from '../../../components/element/Button/Button';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RingkasanPenjualanIcon from '../../../assets/svg/RingkasanPenjualanIcon';
import useSettings from '../../../services/Settings/useSettings';
import {useDispatch} from 'react-redux';
import {AppDispatch} from '../../../redux/store';
import {useStoreId} from '../../../contexts/StoreIdContext';
import {useTranslation} from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboard } from '../../../hooks/useKeyboard';

type DiscountType = {
  name: string;
  percentage: number;
};

const Discount = () => {
  const [tax, setTax] = useState<DiscountType[]>([]);
  const {t} = useTranslation();
  const {
    discountValues,
    handleAddMetaTax,
    handleDeleteMetaTax,
    setTaxInput,
    taxInput,
  } = useSettings();
  const dispatch = useDispatch<AppDispatch>();
  const {storeId} = useStoreId();
  const GlobalStyles = useGlobalStyles();
  const { animatedHeight } = useKeyboard();
  
  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={GlobalStyles.container}>
        <HeaderScreen title={t('global.discount')} arrowgoBack />
        <ScrollView
          contentContainerStyle={{flexGrow: 1}}
          showsVerticalScrollIndicator={false}>
          <View style={{flex: 1, gap: 8}}>
            <View
              style={{
                backgroundColor: 'white',
                borderRadius: 16,
                padding: 10,
                gap: 8,
              }}>
              <Text
                style={[GlobalStyles.h4, {paddingLeft: 16, marginBottom: 8}]}>
                {t('discount.discountType')}
              </Text>
              {discountValues?.map((item, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    borderColor: Colors.borderColor2,
                    borderWidth: 1,
                    borderRadius: 16,
                  }}>
                  <Text
                    style={[
                      GlobalStyles.h5,
                      {
                        color: Colors.black,
                        fontWeight: '400',
                        flex: 1,
                        marginRight: 16,
                      },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail">
                    {item.meta_name}
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      minWidth: 80,
                      justifyContent: 'space-between',
                    }}>
                    <Text
                      style={[
                        GlobalStyles.h5,
                        {
                          color: Colors.black,
                          fontWeight: '400',
                          marginRight: 12,
                          minWidth: 40,
                          textAlign: 'right',
                        },
                      ]}>
                      {item.meta_value}%
                    </Text>
                    <Pressable
                      onPress={() => {
                        handleDeleteMetaTax(item.id as number);
                      }}>
                      <DeleteIcon />
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
            <View
              style={{
                backgroundColor: 'white',
                borderRadius: 16,
                padding: 10,
                flex: 1,
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}>
              <View>
                <Text
                  style={[GlobalStyles.h4, {paddingLeft: 16, marginBottom: 8}]}>
                  {t('discount.addDiscountType')}
                </Text>
                <Text
                  style={[
                    GlobalStyles.h5,
                    {
                      paddingLeft: 16,
                      marginBottom: 8,
                      fontWeight: '400',
                      color: Colors.subText,
                    },
                  ]}>
                  {t('discount.discountDescription')}
                </Text>
                <View style={{marginTop: 16, gap: 8}}>
                  <Input
                    placeholder={t('discount.discountName')}
                    value={taxInput.name}
                    onChangeText={name => setTaxInput({...taxInput, name})}
                  />
                  <Input
                    placeholder="Presentase"
                    type="numeric"
                    value={taxInput.percentage}
                    onChangeText={percentage =>
                      setTaxInput({...taxInput, percentage})
                    }
                  />
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
        <View
          style={{
            backgroundColor: 'white',
            paddingHorizontal: 10,
          }}>
          <ButtonElement
            label={t('global.add')}
            type="primary"
            onPress={() => handleAddMetaTax('discount')}
          />
          {/* <ButtonElement label="Simpan" onPress={() => saveTax()} /> */}
        </View>
        <Animated.View style={{ height: animatedHeight }} />
      </SafeAreaView>
    </View>
  );
};

export default Discount;
