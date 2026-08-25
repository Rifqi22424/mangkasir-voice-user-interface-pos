import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ToastAndroid,
  ScrollView,
  Platform,
  ActivityIndicator,
  Alert,
  Animated,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Formik} from 'formik';
import * as Yup from 'yup';
import DropDownPicker from 'react-native-dropdown-picker';
import {GlobalStyles} from '../../contants/GlobalStyles';
import Colors from '../../contants/Colors';
import {useDimensions} from '../../utils/dimensi';
import Input from '../../components/element/Input/Input';
import {useAuth} from '../../contexts/AuthContext';
import {useTranslation} from 'react-i18next';
import MkasirIcon from '../../assets/svg/MkasirIcon';
import apiClient from '../../services/ApiClient/ApiClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboard } from '../../hooks/useKeyboard';

interface ProfileSetupFormValues {
  storeName: string;
  address: string;
  phone: string;
  currency: string;
}

const itemsCurrency = [
  {label: 'USD', value: 'USD', icon: () => <Text>🇺🇸</Text>},
  {label: 'IDR', value: 'IDR', icon: () => <Text>🇮🇩</Text>},
  {label: 'EUR', value: 'EUR', icon: () => <Text>🇪🇺</Text>},
  {label: 'GBP', value: 'GBP', icon: () => <Text>🇬🇧</Text>},
  {label: 'JPY', value: 'JPY', icon: () => <Text>🇯🇵</Text>},
  {label: 'AUD', value: 'AUD', icon: () => <Text>🇦🇺</Text>},
  {label: 'CAD', value: 'CAD', icon: () => <Text>🇨🇦</Text>},
  {label: 'SGD', value: 'SGD', icon: () => <Text>🇸🇬</Text>},
];

const OAuthProfileSetup = () => {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const {setUser} = useAuth();
  const {isTablet} = useDimensions();

  const [items, setItems] = useState(itemsCurrency);
  const [open, setOpen] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState('');

  const validationSchema = Yup.object().shape({
    storeName: Yup.string()
      .required(t('validation.storeName.required'))
      .min(2, t('validation.storeName.minLength', {count: 2})),
    address: Yup.string()
      .required(t('validation.address.required'))
      .min(10, t('validation.address.minLength', {count: 10})),
    phone: Yup.string()
      .required(t('validation.phone.required'))
      .matches(/^[0-9]+$/, t('validation.phone.onlyNumbers'))
      .min(10, t('validation.phone.minDigits', {count: 10}))
      .max(15, t('validation.phone.maxDigits', {count: 15})),
  });
  const { animatedHeight } = useKeyboard();

  const createStore = async (storeData: {
    name: string;
    address: string;
    phone: string;
    currency: string;
  }) => {
    try {
      const response = await apiClient.post('/service/v1/stores', {
        name: storeData.name,
        address: storeData.address,
        phone: storeData.phone,
        image: '', // Default empty image
        active: true, // Default active
        currency: storeData.currency, // Add currency to store data
      });

      return response.data;
    } catch (error: any) {
      console.error('Create store error:', error);
      throw new Error(
        error.response?.data?.message ||
          'Failed to create store. Please try again.',
      );
    }
  };

  const fetchUserProfile = async () => {
    try {
      const response = await apiClient.get('/auth/profile'); // Adjust endpoint as needed
      return response.data.user;
    } catch (error: any) {
      console.error('Fetch profile error:', error);
      throw new Error('Failed to fetch user profile');
    }
  };

  const handleProfileSetup = async (
    values: ProfileSetupFormValues,
    {setSubmitting}: any,
  ) => {
    try {
      if (!selectedCurrency) {
        ToastAndroid.show(
          t('oauthProfileSetup.selectCurrency'),
          ToastAndroid.SHORT,
        );
        setSubmitting(false);
        return;
      }

      // ✅ Create store using the provided API
      const storeData = {
        name: values.storeName,
        address: values.address,
        phone: values.phone,
        currency: selectedCurrency,
      };

      console.log('Creating store with data:', storeData);

      const storeResponse = await createStore(storeData);
      console.log('Store created successfully:', storeResponse);

      // ✅ Fetch updated user profile with the new store
      const updatedUser = await fetchUserProfile();
      console.log('Updated user profile:', updatedUser);

      // ✅ Update user context with complete profile
      setUser(updatedUser);

      // ✅ Update AsyncStorage flags
      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      await AsyncStorage.setItem('isOAuthUser', 'false');
      await AsyncStorage.setItem('hasCompleteProfile', 'true');

      ToastAndroid.show(
        t('oauthProfileSetup.successMessage'),
        ToastAndroid.SHORT,
      );

      // ✅ Navigate to store selection
      navigation.reset({
        index: 0,
        routes: [{name: 'ChoseStore' as never}],
      });
    } catch (error: any) {
      console.error('Profile setup error:', error);

      Alert.alert(t('oauthProfileSetup.failedTitle'), error.message || t('oauthProfileSetup.failedMessage'), [
        {
          text: t('global.ok'),
          style: 'default',
        },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: Colors.primary,
    },
    formContainer: {
      padding: isTablet ? 32 : 16,
      backgroundColor: '#fff',
      borderRadius: 16,
      marginTop: 20,
      marginBottom: isTablet ? 20 : 8,
      flexDirection: 'column',
      gap: 16,
      width: isTablet ? 400 : '100%',
      alignSelf: 'center',
    },
    button: {
      backgroundColor: Colors.primary,
      borderRadius: 100,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      paddingHorizontal: 10,
      paddingVertical: 12,
      marginTop: 8,
    },
    buttonText: {
      color: 'white',
      fontWeight: '700',
      fontSize: 16,
    },
    headerContainer: {
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: isTablet ? 40 : 20,
      paddingHorizontal: 20,
    },
    title: {
      color: 'white',
      marginBottom: 8,
      textAlign: 'center',
    },
    subtitle: {
      color: 'white',
      fontWeight: '400',
      textAlign: 'center',
      lineHeight: 20,
    },
  });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{flexGrow: 1}}>
        <SafeAreaView style={[GlobalStyles.container, styles.container]}>
          <StatusBar
            backgroundColor={Colors.primary}
            barStyle={'dark-content'}
          />

          <View style={styles.headerContainer}>
            <View style={{marginBottom: 16}}>
              <MkasirIcon />
            </View>
            <Text style={[GlobalStyles.h1, styles.title]}>
              {t('oauthSetup.title') || 'Complete Your Store Setup'}
            </Text>
            <Text style={[GlobalStyles.h5, styles.subtitle]}>
              {t('oauthSetup.subtitle') ||
                'Please provide your store information to get started with Mkasir'}
            </Text>
          </View>

          <View style={styles.formContainer}>
            <Formik
              initialValues={{
                storeName: '',
                address: '',
                phone: '',
                currency: '',
              }}
              validationSchema={validationSchema}
              onSubmit={handleProfileSetup}>
              {({
                handleChange,
                handleBlur,
                handleSubmit,
                values,
                errors,
                touched,
                isSubmitting,
              }) => (
                <>
                  <Input
                    placeholder={t('register.storeName') || 'Store Name'}
                    value={values.storeName}
                    onChangeText={handleChange('storeName')}
                    onBlur={handleBlur('storeName')}
                    error={(touched.storeName && errors.storeName) || ''}
                  />

                  <Input
                    placeholder={t('register.address') || 'Store Address'}
                    value={values.address}
                    onChangeText={handleChange('address')}
                    onBlur={handleBlur('address')}
                    error={(touched.address && errors.address) || ''}
                    // multiline={true}
                    // numberOfLines={3}
                  />

                  <Input
                    placeholder={t('register.phone') || 'Phone Number'}
                    value={values.phone}
                    onChangeText={handleChange('phone')}
                    onBlur={handleBlur('phone')}
                    type="phone-pad"
                    error={(touched.phone && errors.phone) || ''}
                  />

                  <View style={{zIndex: 1000}}>
                    <DropDownPicker
                      open={open}
                      value={selectedCurrency}
                      items={items}
                      setOpen={setOpen}
                      setValue={setSelectedCurrency}
                      setItems={setItems}
                      placeholder={
                        t('register.selectCurrency') || 'Select Currency'
                      }
                      placeholderStyle={{color: Colors.borderColor2}}
                      style={{
                        borderColor: '#E5E5E5',
                        borderRadius: 16,
                        paddingLeft: 16,
                        minHeight: 50,
                      }}
                      dropDownContainerStyle={{
                        borderColor: '#E5E5E5',
                        borderRadius: 12,
                        paddingLeft: 10,
                        maxHeight: 200,
                      }}
                      labelStyle={{
                        fontSize: 16,
                        color: Colors.black,
                      }}
                      iconContainerStyle={{
                        marginRight: 10,
                      }}
                      listItemContainerStyle={{
                        paddingVertical: 8,
                      }}
                      searchable={true}
                      searchPlaceholder="Search currency..."
                    />
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.button,
                      {
                        opacity: isSubmitting ? 0.7 : 1,
                        backgroundColor: isSubmitting ? '#ccc' : Colors.primary,
                      },
                    ]}
                    onPress={() => handleSubmit()}
                    disabled={isSubmitting}>
                    {isSubmitting ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                        }}>
                        <ActivityIndicator size="small" color="#fff" />
                        <Text style={styles.buttonText}>Setting up...</Text>
                      </View>
                    ) : (
                      <Text style={styles.buttonText}>
                        {t('oauthSetup.completeSetup') || 'Complete Setup'}
                      </Text>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </Formik>
          </View>
        </SafeAreaView>
      </ScrollView>
      <Animated.View style={{ height: animatedHeight }} />
    </View>
  );
};

export default OAuthProfileSetup;
