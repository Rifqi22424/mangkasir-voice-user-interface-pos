import {
  View,
  Text,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ScrollView,
  ToastAndroid,
  TextInput,
  Alert,
  ActivityIndicator,
  Animated,
} from 'react-native';
import React, {useEffect, useRef, useState} from 'react';
import {GlobalStyles} from '../../contants/GlobalStyles';
import Colors from '../../contants/Colors';
import {useDimensions, windowWidth} from '../../utils/dimensi';
import {useTranslation} from 'react-i18next';
import MkasirIcon from '../../assets/svg/MkasirIcon';
import {StackNavigationProp} from '@react-navigation/stack';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {RootStackParamList} from '../../navigation/RootParamList';
import {
  resendOtpService,
  verifyOtpService,
} from '../../services/Auth/AuthService';
import { useAuth } from '../../contexts/AuthContext';
import { navigationRef } from '../../navigation/RootNavigator';
import { useKeyboard } from '../../hooks/useKeyboard';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_IN_SECONDS = 30;

const OTPScreen = () => {
  const {isTablet} = useDimensions();
  const {t} = useTranslation();
  const navigation =
    useNavigation<StackNavigationProp<RootStackParamList, 'OTP'>>();
  const route = useRoute<RouteProp<RootStackParamList, 'OTP'>>();

  const [email, setEmail] = useState(route.params?.email || 'example@gmail.com');
  const [otpCode, setOtpCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(RESEND_COOLDOWN_IN_SECONDS);
  const inputRef = useRef<TextInput | null>(null);
  const { login } = useAuth();
  const { animatedHeight } = useKeyboard();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (route.params?.email) {
      setEmail(route.params.email);
    }
  }, [route.params?.email]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (resendCooldown > 0) {
      timer = setTimeout(
        () => setResendCooldown(prev => Math.max(prev - 1, 0)),
        1000,
      );
    }
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [resendCooldown]);

  const showMessage = (message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
      Alert.alert('', message);
    }
  };

  const getErrorMessage = (error: unknown, fallback: string) => {
    const extractFromString = (value?: string) => {
      if (!value) {
        return undefined;
      }
      const trimmed = value.trim();
      if (!trimmed) {
        return undefined;
      }
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed.message === 'string') {
          const parsedMessage = parsed.message.trim();
          if (parsedMessage) {
            return parsedMessage;
          }
        }
      } catch {
        // Ignore JSON parse errors and fall back to the original message
      }
      return trimmed;
    };

    if (error instanceof Error) {
      return extractFromString(error.message) || fallback;
    }

    if (typeof error === 'string') {
      return extractFromString(error) || fallback;
    }

    return fallback;
  };

  const handleSubmit = async () => {
    if (otpCode.length < OTP_LENGTH) {
      showMessage(t('validation.otpIncomplete'));
      return;
    }
    try {
      setVerifying(true);
      const response = await verifyOtpService({email, otpCode: otpCode});
      const accessToken = response.data.accessToken;
      const refreshToken = response.data.refreshToken;
      const user = response.data;

      await login(accessToken, user, refreshToken);



      showMessage(t('otp.verifySuccess'));
      // navigation.navigate('Login');
      setTimeout(() => {
        if (navigationRef.isReady()) {
          navigationRef.resetRoot({
            index: 0,
            routes: [{ name: 'ChooseStore' as never }],
          });
        }
      }, 0);
    } catch (error) {
      console.log(error);
      const message = getErrorMessage(error, t('otp.verifyFailed'));
      showMessage(message);
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resendLoading) {
      return;
    }
    try {
      setResendLoading(true);
      await resendOtpService({email});
      showMessage(t('otp.resendSuccess'));
      setResendCooldown(RESEND_COOLDOWN_IN_SECONDS);
      setOtpCode('');
      inputRef.current?.focus();
    } catch (error) {
      const message = getErrorMessage(error, t('otp.resendFailed'));
      showMessage(message);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{flexGrow: 1}} keyboardShouldPersistTaps={'always'}>
        <View
          style={[
            GlobalStyles.container,
            {
              justifyContent: 'center',
              backgroundColor: Colors.primary,
              width: '100%',
            },
          ]}>
          <StatusBar
            backgroundColor={Colors.primary}
            barStyle={'dark-content'}
          />
          <View
            style={{
              flex: 1,
              alignItems: 'center',
              flexDirection: 'column',
            }}>
            <View
              style={{
                flex: 1,
                flexDirection: 'column',
                maxWidth: isTablet ? 377 : windowWidth,
                width: '100%',
                justifyContent: 'flex-end',
                alignItems: 'center',
              }}>
              <View
                style={{
                  justifyContent: 'center',
                  alignItems: 'center',
                }}>
                <View
                  style={{
                    marginBottom: 16,
                  }}>
                  <MkasirIcon />
                </View>
                <Text
                  style={[
                    GlobalStyles.h1,
                    {
                      color: 'white',
                      marginBottom: 8,
                    },
                  ]}>
                  {t('otp.title')}
                </Text>
                <Text
                  style={[
                    GlobalStyles.h5,
                    {
                      color: 'white',
                      fontWeight: '400',
                      textAlign: 'center',
                    },
                  ]}>
                  {t('otp.subtitle', {email})}
                </Text>
              </View>
              <View style={styles.formLogin}>
                <TextInput
                  ref={inputRef}
                  style={styles.otpInput}
                  value={otpCode}
                  maxLength={OTP_LENGTH}
                  onChangeText={text => setOtpCode(text.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  placeholder="------"
                  placeholderTextColor={Colors.borderColor2}
                  returnKeyType="done"
                  // onSubmitEditing={handleSubmit}
                />

                <TouchableOpacity
                  style={[
                    styles.button,
                    verifying && {opacity: 0.8},
                  ]}
                  onPress={handleSubmit}
                  disabled={verifying}>
                  {verifying ? (
                    <ActivityIndicator color={Colors.white} />
                  ) : (
                    <Text style={styles.buttonText}>{t('otp.submit')}</Text>
                  )}
                </TouchableOpacity>
                <View style={styles.resendWrapper}>
                  <Text style={styles.resendText}>{t('otp.resendQuestion')}</Text>
                  <TouchableOpacity
                    onPress={handleResend}
                    disabled={resendLoading || resendCooldown > 0}>
                    <Text
                      style={[
                        styles.resendAction,
                        (resendLoading || resendCooldown > 0) && {opacity: 0.5},
                      ]}>
                      {resendCooldown > 0
                        ? t('otp.resendCountdown', {seconds: resendCooldown})
                        : t('otp.resend')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
      <Animated.View style={{ height: animatedHeight }} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  formLogin: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    marginTop: 20,
    marginBottom: 8,
    flexDirection: 'column',
    gap: 16,
    width: '100%',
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
  otpInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 28,
    color: Colors.primary,
    fontWeight: '600',
    letterSpacing: 8,
    borderWidth: 1,
    borderColor: Colors.borderColor2,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: Colors.white,
  },
  resendWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resendText: {
    color: Colors.black,
  },
  resendAction: {
    color: Colors.primary,
    fontWeight: '500',
    marginLeft: 6,
  },
});

export default OTPScreen;
