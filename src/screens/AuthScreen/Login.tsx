import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  StatusBar,
  TextInput,
  ToastAndroid,
  ScrollView,
  Platform,
  Linking,
  Alert,
  Animated,
} from 'react-native';
import React, { useEffect, useState, useCallback } from 'react';
import { ActivityIndicator, Divider } from 'react-native-paper';
import { LogBox } from 'react-native';
import Colors from '../../contants/Colors';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useDimensions, windowHeight, windowWidth } from '../../utils/dimensi';
import GoogleIcon from '../../assets/svg/GoogleIcon';
import MkasirIcon from '../../assets/svg/MkasirIcon';
import EyeIcon from '../../assets/svg/EyeIcon';
import EyeHideIcon from '../../assets/svg/EyeHideIcon';
import CheckBox from '@react-native-community/checkbox';
import Input from '../../components/element/Input/Input';
import { useAuth } from '../../contexts/AuthContext';
import {
  LoginService,
  resendOtpService,
} from '../../services/Auth/AuthService';
import { Formik } from 'formik';
import * as Yup from 'yup';
import { useTranslation } from 'react-i18next';
import Database from '../../database/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../navigation/RootParamList';
import { navigationRef } from '../../navigation/RootNavigator';
import { useGlobalStyles } from '../../contants/GlobalStyles';
import { REACT_APP_BASE_URL } from '@env';
import KeyboardAvoiderView from '../../components/KeyboardAvoiderView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboard } from '../../hooks/useKeyboard';

interface LoginFormValues {
  email: string;
  password: string;
}

type LoginScreenNavigationProp = StackNavigationProp<
RootStackParamList,
'Login'
>;

const Login = () => {
  const { animatedHeight } = useKeyboard();
  const { t } = useTranslation();
  const navigation = useNavigation<LoginScreenNavigationProp>();
  const [checked, setChecked] = useState(false);
  const { login, loginWithOAuth } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);
  const { isTablet } = useDimensions();
  const [resendVerifEmail, setResendVerifEmail] = useState(false);
  const GlobalStyles = useGlobalStyles();

  const OAUTH_BASE_URL = 'https://staging.oauth2.mangkasir.com';

  console.log('REACT_APP_BASE_URL:', REACT_APP_BASE_URL);

  const initializeApp = async () => {
    await Database.getInstance().initializeDatabase();
  };

  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);

      const deviceId = `${Platform.OS}_${Date.now()}`;

      const authUrl = `${OAUTH_BASE_URL}/oauth2/google?device_id=${deviceId}`;

      const supported = await Linking.canOpenURL(authUrl);
      if (!supported) {
        throw new Error(t('login.cannotOpenAuthUrl'));
      }

      await Linking.openURL(authUrl);

      ToastAndroid.show(t('login.completeAuthInBrowser'), ToastAndroid.LONG);
    } catch (error) {
      console.error('Google OAuth Error:', error);
      const errorMessage =
        error instanceof Error && error.message
          ? error.message
          : t('login.authErrorMessage');
      Alert.alert(t('login.authError'), errorMessage, [
        { text: t('global.ok') },
      ]);
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    const checkStoredAuth = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('access_token');
        const storedRefreshToken = await AsyncStorage.getItem('refresh_token');

        if (storedToken) {
          console.log('Found stored auth tokens, attempting auto-login');
          await initializeApp();

          await loginWithOAuth(storedToken, storedRefreshToken || '');

          navigation.reset({
            index: 0,
            routes: [{ name: 'ChooseStore' as never }],
          });
        }
      } catch (error) {
        console.error('Auto-login error:', error);
        // Clear invalid tokens
        await AsyncStorage.removeItem('access_token');
        await AsyncStorage.removeItem('refresh_token');
      }
    };

    checkStoredAuth();
  }, [loginWithOAuth, navigation]);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        if (googleLoading) {
          setGoogleLoading(false);
        }
      }, 10000);

      return () => clearTimeout(timer);
    }, [googleLoading]),
  );

  const handleLogin = async (
    values: LoginFormValues,
    { setSubmitting }: { setSubmitting: (isSubmitting: boolean) => void },
  ) => {
    const { email, password } = values;
    try {
      if (!email?.trim()) {
        ToastAndroid.show(t('validation.email.required'), ToastAndroid.SHORT);
        return;
      }
      if (!password?.trim()) {
        ToastAndroid.show(
          t('validation.password.required'),
          ToastAndroid.SHORT,
        );
        return;
      }
      if (password.length < 8) {
        ToastAndroid.show(
          t('validation.password.min'),
          ToastAndroid.SHORT,
        );
        return;
      }
      await initializeApp();
      const response = await LoginService({ email, password });
      const accessToken = response.data.accessToken;
      const refreshToken = response.data.refreshToken;
      const user = response.data.user;

      console.log('response login', response);

      // const isUserVerified =
      //   user?.verified === true || user?.userData?.verified === true;

      // if (!isUserVerified) {
      //   setResendVerifEmail(true);
      //   const verificationMessage = t('validation.emailNotVerified');
      //   if (Platform.OS === 'android') {
      //     ToastAndroid.show(verificationMessage, ToastAndroid.LONG);
      //   } else {
      //     Alert.alert(t('global.warning'), verificationMessage);
      //   }
      //   return;
      // }

      setResendVerifEmail(false);
      await login(accessToken, user, refreshToken);

      setTimeout(() => {
        if (navigationRef.isReady()) {
          navigationRef.resetRoot({
            index: 0,
            routes: [{ name: 'ChooseStore' as never }],
          });
        }
      }, 0);
    } catch (error: any) {
      handleLoginError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginError = (error: any) => {
    let errorMessage = t('validation.unknownError');

    console.log('Login error:', error);
    console.log('Error response data:', error?.response?.data);

    try {
      let errorData;

      if (error?.response?.data) {
        errorData =
          typeof error.response.data === 'string'
            ? JSON.parse(error.response.data)
            : error.response.data;
      } else if (error?.message) {
        try {
          errorData = JSON.parse(error.message);
        } catch (parseError) {
          errorData = { message: error.message };
        }
      }

      if (errorData?.message) {
        switch (errorData.message) {
          case 'Invalid credentials.':
            errorMessage = t('validation.emailOrPasswordInvalid');
            break;
          case 'Email not verified.':
            setResendVerifEmail(true);
            errorMessage = t('validation.emailNotVerified');
            break;
          case 'Validation error': {
            const firstError = Array.isArray(errorData?.errors)
              ? errorData.errors[0]
              : null;
            const specificMsg =
              typeof firstError === 'string'
                ? firstError
                : firstError?.message;
            if (specificMsg === 'Email not verified.') {
              setResendVerifEmail(true);
              errorMessage = t('validation.emailNotVerified');
            } else {
              errorMessage = t('validation.emailOrPasswordInvalid');
            }
            break;
          }
          default:
            errorMessage = errorData.message;
        }
      }
    } catch (e) {
      console.log('error parse login', e);
    }

    ToastAndroid.show(errorMessage, ToastAndroid.SHORT);
  };

  const GoogleLoginButton = () => (
    <TouchableOpacity
      style={{
        backgroundColor: googleLoading ? '#e0e0e0' : '#f5f5f5',
        borderRadius: 100,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
        opacity: googleLoading ? 0.7 : 1,
      }}
      onPress={handleGoogleLogin}
      disabled={googleLoading}
    >
      {googleLoading ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : (
        <GoogleIcon />
      )}
      <Text
        style={[GlobalStyles.h5, { color: googleLoading ? '#666' : 'black' }]}
      >
        {googleLoading ? t('login.authenticating') : t('login.loginWithGoogle')}
      </Text>
    </TouchableOpacity>
  );

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    formLogin: {
      paddingHorizontal: isTablet ? 32 : 16,
      backgroundColor: '#fff',
      borderRadius: 16,
      marginTop: 20,
      marginBottom: isTablet ? 16 : 8,
      flexDirection: 'column',
      justifyContent: 'center',
      alignSelf: 'center',
      gap: 16,
      width: isTablet ? 377 : '100%',
      paddingVertical: isTablet ? 36 : 24,
    },
    title: {
      fontSize: 24,
      fontWeight: '700',
      width: windowWidth * 0.42,
    },
    subTitle: {
      fontSize: 12,
      fontWeight: '500',
    },
    input: {
      fontSize: 12,
      backgroundColor: 'white',
      borderRadius: 100,
      borderColor: Colors.borderColor2,
      borderWidth: 1,
      paddingHorizontal: 16,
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
        <View
          style={[
            GlobalStyles.container,
            {
              // justifyContent: 'flex-end',
              backgroundColor: Colors.primary,
            },
          ]}
        >
      <ScrollView contentContainerStyle={{flexGrow: 1, justifyContent: 'flex-end'}} style={{flex: 1}} keyboardShouldPersistTaps={'always'}>
          <StatusBar
            backgroundColor={Colors.primary}
            barStyle={'dark-content'}
          />
          <View
            style={{
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <View
              style={{
                marginBottom: 16,
              }}
            >
              <MkasirIcon />
            </View>
            <Text
              style={[
                GlobalStyles.h1,
                {
                  color: 'white',
                  marginBottom: 8,
                },
              ]}
            >
              {t('login.WelcomeBack')}
            </Text>
            <Text
              style={[
                GlobalStyles.h5,
                {
                  color: 'white',
                  fontFamily: 'Inter-Regular',
                },
              ]}
            >
              {t('login.pleaseLogin')}
            </Text>
          </View>

          <View style={styles.formLogin}>
            {/* <GoogleLoginButton /> */}

            {/* <View
              style={{
                position: 'relative',
                justifyContent: 'center',
              }}>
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
                email: '',
                password: '',
              }}
              // validationSchema={loginValidationSchema}
              onSubmit={handleLogin}
            >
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
                  <View>
                    <Input
                      placeholder={t('login.email')}
                      value={values.email.trim()}
                      onChangeText={handleChange('email')}
                      type="email-address"
                      onBlur={handleBlur('email')}
                      customStyle={{ 
                        marginBottom: 16
                       }}
                      error={touched.email && errors.email ? errors.email : ''}
                    />
                    <Input
                      placeholder={t('login.password')}
                      value={values.password}
                      onChangeText={handleChange('password')}
                      onBlur={handleBlur('password')}
                      password
                      error={
                        touched.password && errors.password ? errors.password : ''
                      }
                    />
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: 8,
                      }}
                    >
                      {/* <TouchableOpacity
                        style={{ flexDirection: 'row', alignItems: 'center' }}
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
                            { color: 'black', fontFamily: 'Inter-Regular' },
                          ]}
                        >
                          {t('login.rememberMe')}
                        </Text>
                      </TouchableOpacity> */}
                      <View></View>

                      {resendVerifEmail ? (
                        <TouchableOpacity
                          onPress={() =>
                            navigation.navigate('OTP', {
                              email: values.email,
                            })
                          }
                        >
                          <Text
                            style={[
                              GlobalStyles.h5,
                              { color: Colors.primary, fontFamily: 'Inter-Regular' },
                            ]}
                          >
                            {t('login.resendVerification')}
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          onPress={() => navigation.navigate('ForgetPassword')}
                        >
                          <Text
                            style={[
                              GlobalStyles.h5,
                              { color: Colors.primary, fontFamily: 'Inter-Regular' },
                            ]}
                          >
                            {t('login.forgotPassword')}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.button}
                    onPress={() => handleSubmit()}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.buttonText}>{t('login.login')}</Text>
                    )}
                  </TouchableOpacity>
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
              <Text style={[GlobalStyles.h5]}>{t('login.noAccount')} </Text>
              <TouchableOpacity onPress={() => navigation.replace('Register')}>
                <Text style={[GlobalStyles.h5, { color: '#0D5CD3' }]}>
                  {t('login.register')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
                  </ScrollView>
          <Animated.View style={{ height: animatedHeight }} />
        </View>
    //   </ScrollView>
  );
};

export default Login;
