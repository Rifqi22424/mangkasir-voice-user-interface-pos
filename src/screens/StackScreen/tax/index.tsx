import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  Pressable,
  Platform,
  ScrollView,
  ToastAndroid,
  Alert,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets, useSafeAreaFrame  } from 'react-native-safe-area-context';
import {GlobalStyles} from '../../../contants/GlobalStyles';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import Colors from '../../../contants/Colors';
import TransactionIcon from '../../../assets/svg/Transaction';
import DeleteIcon from '../../../assets/svg/Delete';
import Input from '../../../components/element/Input/Input';
import ButtonElement from '../../../components/element/Button/Button';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  deleteMetaSettings,
  getMetaSettings,
  postMetaSettings,
} from '../../../services/Settings/SettingsService';
import useSettings from '../../../services/Settings/useSettings';
import {setMeta} from '../../../redux/metaSlice';
import {AppDispatch} from '../../../redux/store';
import {useDispatch} from 'react-redux';
import {useStoreId} from '../../../contexts/StoreIdContext';
import {useTranslation} from 'react-i18next';
import { useKeyboard } from '../../../hooks/useKeyboard';

type TaxType = {
  name: string;
  percentage: number;
};

const Tax = () => {
  const [tax, setTax] = useState<TaxType[]>([]);
  const {t} = useTranslation();
  const { animatedHeight } = useKeyboard();
  const {
    taxValues,
    handleAddMetaTax,
    handleDeleteMetaTax,
    setTaxInput,
    taxInput,
    taxState,
  } = useSettings();
  const dispatch = useDispatch<AppDispatch>();
  const {storeId} = useStoreId();
  const isKeyboardVisible  = useKeyboard();

  useEffect(() => {
    setTaxInput(prev => ({...prev, name: "PPN"}));
  }, [])

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={GlobalStyles.container}>
        <HeaderScreen title={t('global.tax')} arrowgoBack />
        <ScrollView
          contentContainerStyle={{flexGrow: 1}}
          showsVerticalScrollIndicator={false}>
          <View style={{flex: 1, gap: 8}}>
            {/* <View
              style={{backgroundColor: 'white', borderRadius: 16, padding: 10}}>
              <Text
                style={[GlobalStyles.h4, {paddingLeft: 16, marginBottom: 8}]}>
                {t('tax.taxCalculation')}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 16,
                  borderColor: Colors.borderColor2,
                  borderWidth: 1,
                  borderRadius: 16,
                }}>
                <View
                  style={{flexDirection: 'row', alignItems: 'center', gap: 16}}>
                  <TransactionIcon fill={Colors.green} width={32} height={32} />
                  <View>
                    <Text style={[GlobalStyles.h4, {fontWeight: '500'}]}>
                      Harga Retail Termasuk Pajak
                    </Text>
                    <Text
                      style={{
                        fontSize: 10,
                        color: Colors.subText,
                        marginVertical: 4,
                      }}>
                      Pajak = (Tarif Pajak x Harga Retail) / (1 + Tarif Pajak)
                    </Text>
                    <Text style={{fontSize: 10, color: Colors.subText}}>
                      Misal: Pajak 20% untuk item $10.00 menjadi $1,67
                    </Text>
                  </View>
                </View>
                <View
                  style={{
                    width: 0,
                    height: 0,
                    backgroundColor: 'transparent',
                    borderStyle: 'solid',
                    borderLeftWidth: 7,
                    borderRightWidth: 7,
                    borderTopWidth: 8,
                    borderLeftColor: 'transparent',
                    borderRightColor: 'transparent',
                    borderTopColor: '#D1D1D1',
                  }}
                />
              </View>
            </View> */}
            {!!taxValues?.length && <View
              style={{
                backgroundColor: 'white',
                borderRadius: 16,
                padding: 10,
                gap: 8,
              }}>
               <Text
                style={[GlobalStyles.h4, {paddingLeft: 16, marginBottom: 8}]}>
                {t('tax.taxRate')}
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
                  {t('tax.taxDescription')}
                </Text>
              {taxValues?.map((item, index) => (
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
            </View>}
            {!taxValues?.length && <View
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
                  {t('tax.addTaxType')}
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
                  {t('tax.taxDescription')}
                </Text>
                <View style={{marginTop: 16, gap: 8, flexDirection: 'row'}}>
                  <View style={{flex: 1}}>
                    <Input
                      placeholder={t('tax.taxName')}
                      hint='Contoh: PPN'
                      value={taxInput.name}
                      onChangeText={text =>
                        setTaxInput(prev => ({...prev, name: text}))
                      }
                    />
                  </View>
                  <View style={{flex: 1}}>
                    <Input
                      placeholder="Persentase %"
                      hint='Contoh: 11'
                      type="numeric"
                      value={taxInput.percentage}
                      onChangeText={text =>
                        setTaxInput(prev => ({...prev, percentage: text}))
                      }
                    />
                  </View>
                </View>
              </View>
            </View>}
          </View>
        </ScrollView>
        {!taxValues?.length && <View
          style={{
            backgroundColor: 'white',
            paddingHorizontal: 10,
            // paddingBottom: isKeyboardVisible ? 20 : 0,
          }}>
          <ButtonElement
            label={t('global.add')}
            type="primary"
            onPress={() => handleAddMetaTax('tax')}
          />
          {/* <ButtonElement label="Simpan" onPress={() => saveTax()} /> */}
        </View>}
        <Animated.View style={{ height: animatedHeight }} />
      </SafeAreaView>
    </View>
  );
};

export default Tax;
