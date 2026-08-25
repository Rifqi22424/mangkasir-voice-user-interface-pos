import React, {useEffect, useState} from 'react';
import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import {useAuth} from '../contexts/AuthContext';
import AuthNavigator from './AuthNavigator';
import AppNavigator from './AppNavigator';
import SplashScreen from '../screens/StackScreen/SplashScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RootStackParamList } from './RootParamList';
import VoiceTestingScreen from '../screens/VoiceTestingScreen';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const RootNavigator = () => {
  const [loading, setLoading] = useState(true);
  const {user, setUser} = useAuth();

  useEffect(() => {
    const initialize = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user');
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }

        await new Promise((resolve : any) => setTimeout(resolve, 2000));
      } catch (error) {
        console.error('Initialization error:', error);
      } finally {
        setLoading(false);
      }
    };

    initialize();
  }, [setUser]);

  // if (loading) {
  //   return <SplashScreen />;
  // }
  

  return (
    <NavigationContainer ref={navigationRef}>
      {user ? <AppNavigator /> : <AuthNavigator />}
      {/* <VoiceTestingScreen/> */}
    </NavigationContainer>
  );
};

export default RootNavigator;
