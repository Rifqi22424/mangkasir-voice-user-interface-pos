import React, { useEffect, useState } from 'react';
import {
  createStackNavigator,
  TransitionPresets,
} from '@react-navigation/stack';
import { RootStackParamList } from './RootParamList';
import Login from '../screens/AuthScreen/Login';
import Register from '../screens/AuthScreen/Register';
import { OnboardingScreen } from '../screens/AuthScreen/OnBoarding/OnBoarding';
import ForgetPassword from '../screens/AuthScreen/ForgetPassword';
import ChoseLang from '../screens/AuthScreen/choseLang';
import { SafeAreaView } from 'react-native-safe-area-context';
import Colors from '../contants/Colors';
import OTPScreen from '../screens/AuthScreen/OTPScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Stack = createStackNavigator<RootStackParamList>();
const FIRST_OPEN_FLAG_KEY = 'has_opened_app_once';

const AuthNavigator = () => {
  const [isCheckingFirstOpen, setIsCheckingFirstOpen] = useState(true);
  const [isFirstOpen, setIsFirstOpen] = useState(false);

  useEffect(() => {
    const checkFirstOpen = async () => {
      try {
        const hasOpened = await AsyncStorage.getItem(FIRST_OPEN_FLAG_KEY);

        if (!hasOpened) {
          setIsFirstOpen(true);
          await AsyncStorage.setItem(FIRST_OPEN_FLAG_KEY, 'true');
        } else {
          setIsFirstOpen(false);
        }
      } catch (error) {
        setIsFirstOpen(false);
      } finally {
        setIsCheckingFirstOpen(false);
      }
    };

    checkFirstOpen();
  }, []);

  if (isCheckingFirstOpen) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: Colors.primary }} />
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.primary }}>
      <Stack.Navigator
        initialRouteName={isFirstOpen ? 'Onboarding' : 'Login'}
        screenOptions={{
          headerShown: false,
          ...TransitionPresets.SlideFromRightIOS,
        }}
      >
        {isFirstOpen && (
          <>
            <Stack.Screen name="ChoseLang" component={ChoseLang} />
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          </>
        )}
        <Stack.Screen name="Login" component={Login} />
        <Stack.Screen name="Register" component={Register} />
        <Stack.Screen name="ForgetPassword" component={ForgetPassword} />
        <Stack.Screen name="OTP" component={OTPScreen} />
        {/* <Stack.Screen name="ChoseStore" component={ChoseStore} /> */}
      </Stack.Navigator>
    </SafeAreaView>
  );
};

export default AuthNavigator;
