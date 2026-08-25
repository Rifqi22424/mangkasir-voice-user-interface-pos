import {
  View,
  Text,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
  ScrollView,
  ToastAndroid,
  Animated,
} from 'react-native';
import React, {useState} from 'react';
import {GlobalStyles} from '../../contants/GlobalStyles';
import Colors from '../../contants/Colors';
import {useDimensions, windowWidth} from '../../utils/dimensi';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {RootStackParamList} from '../../navigation/RootParamList';
import Input from '../../components/element/Input/Input';
import {useTranslation} from 'react-i18next';
import {axiosInstanceWithoutToken} from '../../api/AxiosIntance';
import { useKeyboard } from '../../hooks/useKeyboard';

const ForgetPassword = () => {
  const {isTablet} = useDimensions();
  const {t} = useTranslation();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList, 'ForgetPassword'>>();
  const [email, setEmail] = useState('');
  const { animatedHeight } = useKeyboard();

  const handleSubmit = async () => {
    if (!email) {
      ToastAndroid.show(t('validation.email.required'), ToastAndroid.SHORT);
      return;
    }
    try {
      const response = await axiosInstanceWithoutToken.post(
        '/service/v1/auth/forgot-password',
        {
          email: email,
        },
      );
      console.log(response);
      setEmail("")
      navigation.navigate('Login');
      ToastAndroid.show(t('resetPassword.emailSent'), ToastAndroid.SHORT)
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{flexGrow: 1}}>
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
                width: "100%",
                justifyContent: 'space-between',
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
                    width: windowWidth * 0.32,
                    height: windowWidth * 0.08,
                  }}>
                  <Image
                    style={{
                      marginTop: 16,
                      width: isTablet ? 377 : '100%',
                      height: isTablet ? '50%' : '100%',
                      objectFit: 'contain',
                    }}
                    source={require('../../assets/images/MangKasirLogo.png')}
                  />
                </View>
              </View>
              <View
                style={{
                  justifyContent: 'center',
                  alignItems: 'center',
                }}>
                <Image
                  source={require('../../assets/images/ForgetPassworImg.png')}
                />
              </View>
              <View style={styles.formLogin}>
                <View
                  style={{
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}>
                  <Text style={[GlobalStyles.h3, {marginBottom: 4}]}>
                    {t('resetPassword.enterRegisteredEmail')}
                  </Text>
                  <Text
                    style={[
                      GlobalStyles.h5,
                      {
                        fontWeight: '400',
                        textAlign: 'center',
                        // paddingHorizontal: 40,
                      },
                    ]}>
                    {t('resetPassword.descForgotPassword')}
                  </Text>
                </View>
                <Input
                  placeholder={t('login.email')}
                  value={email}
                  onChangeText={setEmail}
                  type="email-address"
                  // onBlur={handleBlur('email')}
                  // error={touched.email && errors.email ? errors.email : ''}
                />
                <TouchableOpacity
                  style={styles.button}
                  // onPress={() =>
                  // router.push({
                  //   pathname: "(tabs)/home",
                  // })
                  // }
                  onPress={handleSubmit}>
                  <Text style={styles.buttonText}>
                    {t('resetPassword.resetPasswordButton')}
                  </Text>
                </TouchableOpacity>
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
    width: '100%'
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
    // height: 40,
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
export default ForgetPassword;
