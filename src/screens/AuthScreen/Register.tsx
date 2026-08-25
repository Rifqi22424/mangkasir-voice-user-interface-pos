import React, { useState } from 'react';
import {
  View,
  TextInput,
  Button,
  Text,
  StyleSheet,
  Alert,
  TouchableOpacity,
  StatusBar,
  ToastAndroid,
  ScrollView,
  Platform,
  ActivityIndicator,
  Linking,
  Animated,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../navigation/RootParamList';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Divider } from 'react-native-paper';
import GoogleIcon from '../../assets/svg/GoogleIcon';
import MkasirIcon from '../../assets/svg/MkasirIcon';
import EyeIcon from '../../assets/svg/EyeIcon';
import EyeHideIcon from '../../assets/svg/EyeHideIcon';
import CheckBox from '@react-native-community/checkbox';
import { Formik } from 'formik';
import * as Yup from 'yup';
import Colors from '../../contants/Colors';
import { windowWidth, useDimensions } from '../../utils/dimensi';
import Input from '../../components/element/Input/Input';
import { RegisterService } from '../../services/Auth/AuthService';
import { useTranslation } from 'react-i18next';
import DropDownPicker from 'react-native-dropdown-picker';
import { WEB_APP_URL } from '@env';
import { useGlobalStyles } from '../../contants/GlobalStyles';
import { useKeyboard } from '../../hooks/useKeyboard';

interface RegisterFormValues {
  fullName: string;
  email: string;
  password: string;
  retryPassword: string;
  storeName: string;
  storeAddress: string;
  referralCode: string;
}

const itemsCurrency = [
  // { label: 'USD', value: 'USD', icon: () => <Text>🇺🇸</Text> },
  { label: 'IDR', value: 'IDR', icon: () => <Text>🇮🇩</Text> },
];

type RegisterScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  'Register'
>;

const Register = () => {
  const { t } = useTranslation();
  const [currentStep, setCurrentStep] = useState(1);
  const [items, setItems] = useState(itemsCurrency);
  const [open, setOpen] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState('IDR');
  const navigation = useNavigation<RegisterScreenNavigationProp>();
  const [showPassword, setShowPassword] = useState(true);
  const [checked, setChecked] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [retryPassword, setRetryPassword] = useState('');
  const [role, setRole] = useState('Owner');
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [image, setImage] = useState('');
  const [error, setError] = useState<any>({
    fullName: '',
    email: '',
    password: '',
    retryPassword: '',
    storeName: '',
    storeAddress: '',
  });
  const { isTablet } = useDimensions();
  const GlobalStyles = useGlobalStyles();
  const { animatedHeight } = useKeyboard();

  const WEB_URL = WEB_APP_URL;

  const validationSchema = Yup.object().shape({
    fullName: Yup.string().required(t('validation.fullName.required')),
    email: Yup.string()
      .email(t('validation.email.notValid'))
      .required(t('validation.email.required')),
    storeName: Yup.string().required(t('validation.storeName.required')),
    storeAddress: Yup.string().required(t('validation.storeAddress.required')),
    password: Yup.string()
      .min(8, t('validation.password.min'))
      // .matches(
      //   /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
      //   t('validation.password.invalid'),
      // )
      .required(t('validation.password.required')),
    retryPassword: Yup.string()
      .oneOf(
        [Yup.ref('password'), undefined],
        t('validation.retryPassword.mismatch'),
      )
      .required(t('validation.retryPassword.required')),
  });

  const choseCurrency = (value: any) => {
    setSelectedCurrency(value);
  };

  const handleRegister = async (values: any, { setSubmitting }: any) => {
    const registerData = {
      fullName: values.fullName,
      email: values.email,
      storeName: values.storeName,
      storeAddress: values.storeAddress,
      address: values.storeAddress,
      password: values.password,
      retryPassword: values.retryPassword,
      role: 'Owner',
      currency: selectedCurrency,
      image: '',
      referralCode: values.referralCode || undefined,
    };

    try {
      await RegisterService(registerData);
      ToastAndroid.show(t('validation.successRegister'), ToastAndroid.SHORT);
      navigation.navigate('OTP', { email: values.email });
    } catch (error: any) {
      handleRegisterError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterError = (error: any) => {
    let errorMessage = t('global.generalError');
    try {
      const errorData = JSON.parse(error.message);
      if (errorData.message) {
        switch (errorData.message) {
          case 'Email already exists.':
            errorMessage = t('validation.emailAlreadyRegistered');
            break;
          default:
            errorMessage = t('global.generalError');
        }
      }
    } catch (parseError) {
      console.error('Error parsing error message:', parseError);
    }
    ToastAndroid.show(errorMessage, ToastAndroid.SHORT);
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'flex-end',
      paddingBottom: 0,
      backgroundColor: Colors.primary,
    },
    formRegister: {
      padding: isTablet ? 32 : 16,
      backgroundColor: '#fff',
      borderRadius: 16,
      marginTop: 20,
      marginBottom: isTablet ? 16 : 8,
      flexDirection: 'column',
      gap: 16,
      width: isTablet ? 377 : '100%',
      alignSelf: 'center',
      paddingVertical: isTablet ? 36 : 24,
    },
    googleButton: {
      backgroundColor: '#f5f5f5',
      height: 48,
      borderRadius: 100,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    button: {
      backgroundColor: Colors.primary,
      borderRadius: 100,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      paddingHorizontal: 10,
      paddingVertical: 12,
    },
    buttonText: {
      color: 'white',
      fontWeight: '700',
    },
  });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scrollContent, ]}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            GlobalStyles.container,
            {
              // justifyContent: 'flex-end',
              justifyContent: 'flex-end',
              alignItems: 'center',
              backgroundColor: Colors.primary,
              paddingHorizontal: isTablet ? 32 : 12,
            },
          ]}
        >
          <StatusBar
            backgroundColor={Colors.primary}
            barStyle={'dark-content'}
          />
          <View
            style={{
              justifyContent: 'center',
              alignItems: 'center',
              marginTop: isTablet ? 20 : 0,
            }}
          >
            <View style={{ marginBottom: 16 }}>
              <MkasirIcon />
            </View>
            <Text
              style={[GlobalStyles.h1, { color: 'white', marginBottom: 8, textAlign: 'center' }]}
            >
              {currentStep === 1
                ? t('register.fomoToUse')
                : 'Buat toko pertama anda'}
            </Text>
            <Text
              style={[
                GlobalStyles.h5,
                { color: 'white', fontWeight: '400', textAlign: 'center' },
              ]}
            >
              {currentStep === 1
                ? t('register.registerToUseMangkasir')
                : 'Lengkapi informasi di bawah ini untuk memulai'}
            </Text>
          </View>
          <View style={styles.formRegister}>
            {/* <TouchableOpacity style={styles.googleButton}>
              <GoogleIcon />
              <Text style={[GlobalStyles.h5]}>{t('login.loginWithGoogle')}</Text>
            </TouchableOpacity> */}
            {/* <View style={{position: 'relative', justifyContent: 'center'}}>
              <Divider style={{height: 1}} />
              <View style={{flexDirection: 'row', justifyContent: 'center'}}>
                <Text
                  style={[
                    GlobalStyles.h5,
                    {
                      position: 'absolute',
                      backgroundColor: '#fff',
                      paddingHorizontal: 12,
                      textAlign: 'center',
                      top: isTablet ? -8 : -10,
                    },
                  ]}>
                  {t('login.or')}
                </Text>
              </View>
            </View> */}
            <Formik
              initialValues={{
                fullName: '',
                email: '',
                storeName: '',
                storeAddress: '',
                password: '',
                retryPassword: '',
                referralCode: '',
              }}
              validationSchema={validationSchema}
              onSubmit={handleRegister}
            >
              {({
                handleChange,
                handleBlur,
                handleSubmit,
                setFieldValue,
                values,
                errors,
                touched,
                isSubmitting,
              }) => (
                <>
                  {currentStep === 1 && (
                    <>
                      <Input
                        placeholder={t('register.fullName')}
                        value={values.fullName}
                        onChangeText={(text) => {
                          handleChange('fullName')(text);
                          setFieldValue('storeName', `Toko ${text}`);
                        }}
                        onBlur={handleBlur('fullName')}
                        error={(touched.fullName && errors.fullName) || ''}
                      />
                      <Input
                        placeholder={t('register.email')}
                        value={values.email}
                        onChangeText={handleChange('email')}
                        onBlur={handleBlur('email')}
                        error={(touched.email && errors.email) || ''}
                      />
                      <Input
                        placeholder={t('register.password')}
                        value={values.password}
                        onChangeText={handleChange('password')}
                        onBlur={handleBlur('password')}
                        password
                        error={(touched.password && errors.password) || ''}
                      />
                      <Input
                        placeholder={t('register.retryPassword')}
                        value={values.retryPassword}
                        onChangeText={handleChange('retryPassword')}
                        onBlur={handleBlur('retryPassword')}
                        password
                        error={
                          (touched.retryPassword && errors.retryPassword) || ''
                        }
                      />

                      <TouchableOpacity
                        style={styles.button}
                        onPress={async () => {
                          const errors = await validationSchema
                            .validateAt('fullName', values)
                            .catch(e => e);
                          const errorsEmail = await validationSchema
                            .validateAt('email', values)
                            .catch(e => e);
                          const errorsPass = await validationSchema
                            .validateAt('password', values)
                            .catch(e => e);
                          const errorsRetry = await validationSchema
                            .validateAt('retryPassword', values)
                            .catch(e => e);

                          const hasErrors =
                            errors instanceof Yup.ValidationError ||
                            errorsEmail instanceof Yup.ValidationError ||
                            errorsPass instanceof Yup.ValidationError ||
                            errorsRetry instanceof Yup.ValidationError;

                          if (hasErrors) {
                            // Touch fields to show errors
                            handleBlur('fullName')({
                              target: { name: 'fullName' },
                            });
                            handleBlur('email')({ target: { name: 'email' } });
                            handleBlur('password')({
                              target: { name: 'password' },
                            });
                            handleBlur('retryPassword')({
                              target: { name: 'retryPassword' },
                            });

                            // We can use a Toast to generic message if wanted
                            ToastAndroid.show(
                              t('form.pleaseFillRequired'),
                              ToastAndroid.SHORT,
                            );
                          } else {
                            if (
                              !values.fullName ||
                              !values.email ||
                              !values.password ||
                              !values.retryPassword
                            ) {
                              handleBlur('fullName')({
                                target: { name: 'fullName' },
                              });
                              handleBlur('email')({
                                target: { name: 'email' },
                              });
                              handleBlur('password')({
                                target: { name: 'password' },
                              });
                              handleBlur('retryPassword')({
                                target: { name: 'retryPassword' },
                              });
                              return;
                            }
                            setCurrentStep(2);
                          }
                        }}
                      >
                        <Text style={styles.buttonText}>Daftar (1/2)</Text>
                      </TouchableOpacity>
                    </>
                  )}

                  {currentStep === 2 && (
                    <>
                      <Input
                        placeholder={t('register.storeName')}
                        value={values.storeName}
                        onChangeText={handleChange('storeName')}
                        onBlur={handleBlur('storeName')}
                        error={(touched.storeName && errors.storeName) || ''}
                      />
                      <Input
                        placeholder={t('register.storeAddress')}
                        value={values.storeAddress}
                        onChangeText={handleChange('storeAddress')}
                        onBlur={handleBlur('storeAddress')}
                        error={
                          (touched.storeAddress && errors.storeAddress) || ''
                        }
                      />
                      <Input
                        placeholder={t('form.codeReferal')}
                        value={values.referralCode}
                        onChangeText={handleChange('referralCode')}
                        onBlur={handleBlur('referralCode')}
                        error={
                          (touched.referralCode && errors.referralCode) || ''
                        }
                      />
                      <View
                        style={{
                          zIndex: open ? 10 : 1,
                        }}
                      >
                        <DropDownPicker
                          open={open}
                          value={selectedCurrency}
                          items={items}
                          setOpen={setOpen}
                          setValue={setSelectedCurrency}
                          onChangeValue={choseCurrency}
                          setItems={setItems}
                          placeholder="Select a currency"
                          placeholderStyle={{ color: Colors.borderColor2 }}
                          style={{
                            borderColor: Colors.borderColor2,
                            borderRadius: open ? 12 : 100,
                            paddingLeft: 16,
                          }}
                          dropDownContainerStyle={{
                            borderColor: Colors.borderColor2,
                            borderRadius: 12,
                            paddingLeft: 10,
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
                          listMode="SCROLLVIEW"
                        />
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <TouchableOpacity
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            flex: 1,
                          }}
                          onPress={() => setChecked(!checked)}
                        >
                          <CheckBox
                            value={checked}
                            onValueChange={setChecked}
                            onFillColor="#fff"
                            onTintColor="#fff"
                            onCheckColor="#fff"
                            tintColors={{
                              true: Colors.primary,
                              false: Colors.borderColor2,
                            }}
                          />
                          <Text
                            style={[
                              GlobalStyles.h5,
                              { color: 'black', fontWeight: '400' },
                            ]}
                          >
                            {t('register.agreeTerms')}{' '}
                            <Text style={{ color: Colors.primary }}>
                              {t('register.terms')}
                            </Text>{' '}
                            {t('register.and')}{' '}
                            <Text style={{ color: Colors.primary }}>
                              {t('register.conditions')}
                            </Text>
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ flexDirection: 'row', gap: 12 }}>
                        <TouchableOpacity
                          style={[
                            styles.button,
                            {
                              flex: 1,
                              backgroundColor: 'white',
                              borderWidth: 1,
                              borderColor: Colors.borderColor2,
                            },
                          ]}
                          onPress={() => setCurrentStep(1)}
                        >
                          <Text
                            style={[styles.buttonText, { color: Colors.black }]}
                          >
                            Kembali
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[
                            styles.button,
                            {
                              flex: 1,
                              backgroundColor: checked
                                ? Colors.primary
                                : Colors.borderColor2,
                            },
                          ]}
                          onPress={() => {
                            if (!checked) {
                              ToastAndroid.show(
                                'Tolong setujui Syarat & Ketentuan',
                                ToastAndroid.SHORT,
                              );
                              return;
                            }
                            handleSubmit();
                          }}
                          disabled={isSubmitting || !checked}
                        >
                          {isSubmitting ? (
                            <ActivityIndicator
                              size="small"
                              color={Colors.white}
                            />
                          ) : (
                            <Text style={styles.buttonText}>
                              {t('register.register')} (2/2)
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </>
              )}
            </Formik>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Text style={[GlobalStyles.h5]}>
                {t('register.haveAccount')}{' '}
              </Text>
              <TouchableOpacity onPress={() => navigation.replace('Login')}>
                <Text style={[GlobalStyles.h5, { color: '#0D5CD3' }]}>
                  {t('register.login')}
                </Text>
              </TouchableOpacity>
              {/* <TouchableOpacity
                onPress={() =>
                  navigation.navigate('OTP', {email: 'example@gmail.com'})
                }>
                <Text style={[GlobalStyles.h5, {color: '#0D5CD3'}]}>
                  OTP
                </Text>
              </TouchableOpacity> */}
            </View>
          </View>
        </View>
      </ScrollView>
      <Animated.View style={{ height: animatedHeight }} />
    </View>
  );
};
export default Register;
