import {
  View,
  Text,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  Image,
  ToastAndroid,
  ActivityIndicator,
} from 'react-native';
import React, {useState, useEffect} from 'react';
import {GlobalStyles} from '../../../contants/GlobalStyles';
import Colors from '../../../contants/Colors';
import {windowWidth, isLandscape, useDimensions} from '../../../utils/dimensi';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import Select from '../../../components/element/Select';
import {useAuth} from '../../../contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useStoreId} from '../../../contexts/StoreIdContext';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../../contexts/CurrencyContext';
import {SafeAreaView} from 'react-native-safe-area-context';
import {RootStackParamList} from '../../../navigation/RootParamList';
import Database from '../../../database/database';

const ChoseStore = () => {
  const {user} = useAuth();
  const {currency, setCurrency} = useCurrency();
  const {isTablet} = useDimensions();
  const store = user?.stores;
  const firstStoreId = store?.[0]?.id ?? 0;
  const {storeId, setStoreId} = useStoreId();
  const [selectedStoreId, setSelectedStoreId] = useState<number>(
    storeId ?? firstStoreId,
  );
  console.log("selectedStoreId ", selectedStoreId);
  console.log("storeId ", storeId);
  console.log("firstStoreId ", firstStoreId);
  const [isNavigating, setIsNavigating] = useState(false);
  const {t} = useTranslation();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList, 'ChooseStore'>>();

  const saveStoreid = async () => {
    try {
      await AsyncStorage.setItem('store_id', selectedStoreId.toString());
    } catch (error) {
      console.error('Error save store id', error);
    }
  };

  useEffect(() => {
    saveStoreid();
  }, [selectedStoreId]);

  useEffect(() => {
    if (storeId && storeId > 0) {
      setSelectedStoreId(storeId);
      // return;
    } else if (store?.[0]?.id) {
      setSelectedStoreId(store[0].id);
    }
  }, [storeId, store]);

  const handleStoreSelection = async () => {
    console.log("selectedStoreId ", selectedStoreId);
    if (!selectedStoreId || selectedStoreId <= 0) {
      console.warn('No store selected.');
      ToastAndroid.show(
        t('choseStore.selectStoreFirst'),
        ToastAndroid.SHORT,
      );
      return;
    }
      try {
        setIsNavigating(true);
        const db = Database.getInstance();
        await db.clearDatabase();
        await setStoreId(selectedStoreId);
        const selectedStore = store?.find(item => item.id === selectedStoreId);
        // console.log('selectedStore', selectedStore);
        if (selectedStore) {
          setCurrency(selectedStore.currency);
        }
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main' as never }],
        });
      } catch (error) {
        console.error('Error during store selection:', error);
        ToastAndroid.show(
          t('choseStore.selectionFailed'),
          ToastAndroid.SHORT,
        );
      } finally {
        setIsNavigating(false);
      }
    
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    formContet: {
      padding: isTablet ? 24 : 16,
      backgroundColor: '#fff',
      borderRadius: 16,
      marginTop: 20,
      marginBottom: 8,
      flexDirection: 'column',
      gap: 16,
      width: isTablet ? 377 : '100%',
      alignSelf: 'center',
    },
    button: {
      backgroundColor: Colors.primary,
      height: isTablet ? 40 : 50,
      borderRadius: 100,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      paddingHorizontal: 10,
    },
    buttonText: {
      color: 'white',
      fontWeight: '700',
      fontSize: isTablet ? 14 : 16,
    },
  });

  return (
    <SafeAreaView
      style={[
        GlobalStyles.container,
        {
          justifyContent: 'flex-end',
          backgroundColor: Colors.primary,
        },
      ]}>
      <StatusBar backgroundColor={Colors.primary} barStyle={'dark-content'} />
      <View
        style={{
          flexDirection: 'column',
          gap: isTablet ? 30 : 100,
        }}>
        <View
          style={{
            justifyContent: 'center',
            alignItems: 'center',
          }}>
          <View
            style={{
              width: isTablet ? windowWidth * 0.18 : windowWidth * 0.32,
              height: isTablet ? windowWidth * 0.04 : windowWidth * 0.08,
            }}>
            <Image
              style={{
                width: '100%',
                height: '100%',
              }}
              source={require('../../../assets/images/MangKasirLogo.png')}
            />
          </View>
        </View>
        <View
          style={{
            justifyContent: 'center',
            alignItems: 'center',
          }}>
          <Image
            style={{
              width: isTablet ? windowWidth * 0.25 : windowWidth * 0.88,
              height: isTablet ? windowWidth * 0.25 : windowWidth * 0.88,
              objectFit: 'contain',
            }}
            source={require('../../../assets/images/Market.png')}
          />
        </View>
        <View style={styles.formContet}>
          <View style={{gap: 4}}>
            <Select
              label={t('global.choseStore')}
              selectedValue={selectedStoreId}
              onValueChange={(value: number) => setSelectedStoreId(value)}
              items={
                store?.map((item: any) => ({
                  id: item.id,
                  name: item.name,
                })) || []
              }
              customStyle={{
                // backgroundColor: '#FFFFFF',
                borderRadius: 100,
                height: isTablet ? 40 : 50,
                // borderColor: Colors.borderColor2,
                // borderWidth: 1,
                // paddingLeft: 10,
              }}
              // floatingLabel
            />
          </View>
          <TouchableOpacity
            style={styles.button}
            onPress={handleStoreSelection}
            disabled={isNavigating || !selectedStoreId}>
            {isNavigating ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.buttonText}>{t('global.choseStore')}</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default ChoseStore;
