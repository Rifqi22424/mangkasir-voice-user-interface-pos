import {
  View,
  Text,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Image,
  ToastAndroid,
} from 'react-native';
import React, {useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {RootStackParamList} from '../../../navigation/RootParamList';
import CheckBox from '@react-native-community/checkbox';
import {Divider} from 'react-native-paper';
import {GlobalStyles} from '../../../contants/GlobalStyles';
import Colors from '../../../contants/Colors';
import {windowWidth} from '../../../utils/dimensi';
import {axiosInstanceWithoutToken} from '../../../api/AxiosIntance';
import {useTranslation} from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

const ResendVerifEmail = () => {
  const [showPassword, setShowPassword] = useState(true);
  const [email, setEmail] = useState('');
  const navigation = useNavigation<StackNavigationProp<RootStackParamList, 'ResendVerifEmail'>>();
  const {t} = useTranslation();

  const handleResendVerifEmail = async () => {
    try {
      const res = await axiosInstanceWithoutToken.post(
        '/service/v1/auth/resend-verification',
        {
          email: email,
        },
      );
      console.log(res);
      setEmail('');
      navigation.navigate('Login');
      ToastAndroid.show(
        t('resendVerification.success'),
        ToastAndroid.SHORT,
      );
    } catch (error: any) {
      if (error?.response?.status === 404) {
        ToastAndroid.show(
          t('resendVerification.emailNotFound'),
          ToastAndroid.SHORT,
        );
      }
      if (error?.response?.status === 400) {
        ToastAndroid.show(
          t('resendVerification.emailInvalid'),
          ToastAndroid.SHORT,
        );
      }
      console.log('Error:', error);
    }
  };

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
          gap: 100,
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
            source={require('../../../assets/images/ForgetPassworImg.png')}
          />
        </View>
        <View style={styles.formLogin}>
          <View
            style={{
              justifyContent: 'center',
              alignItems: 'center',
            }}>
            <Text style={[GlobalStyles.h3, {marginBottom: 4}]}>
              {t('resendVerification.title')}
            </Text>
            <Text
              style={[
                GlobalStyles.h5,
                {fontWeight: '400', textAlign: 'center', paddingHorizontal: 16},
              ]}>
              {t('resendVerification.description')}
            </Text>
          </View>
          <TextInput
            onChangeText={text => setEmail(text)}
            style={styles.input}
            placeholder={t('login.email')}
            keyboardType="email-address"
            placeholderTextColor={Colors.borderColor2}
          />
          <TouchableOpacity
            style={styles.button}
            onPress={() => handleResendVerifEmail()}>
            <Text style={styles.buttonText}>
              {t('resendVerification.sendCodeButton')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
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
    color: Colors.black,
    borderRadius: 100,
    borderColor: Colors.borderColor2,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  button: {
    backgroundColor: Colors.primary,
    height: 50,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: 10,
  },
  buttonText: {
    color: 'white',
    fontWeight: '700',
  },
});
export default ResendVerifEmail;
