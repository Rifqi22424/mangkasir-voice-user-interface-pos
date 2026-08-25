import React, {
  createContext,
  useState,
  useEffect,
  useContext,
  useMemo,
  useCallback,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../services/ApiClient/ApiClient';
import { CommonActions, useNavigation } from '@react-navigation/native';
import { User } from '../types/AuthInterfcae';
import { getMe, revokeToken } from '../services/Auth/AuthService';
import Database from '../database/database';
import { useStoreId } from './StoreIdContext';

interface AuthContextType {
  user: User | null;
  refreshToken: string | null;
  login: (token: string, user: User, refreshToken: string) => Promise<void>;
  loginWithOAuth: (token: string, refreshToken: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const FIRST_OPEN_FLAG_KEY = 'has_opened_app_once';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const { clearStoreId } = useStoreId();

  const login = async (
    token: string,
    user: User | null,
    refreshToken: string,
  ) => {
    await AsyncStorage.setItem('token', token);
    await AsyncStorage.setItem('refreshToken', refreshToken);

    if (user) {
      await AsyncStorage.setItem('user', JSON.stringify(user));
    }

    setUser(user);
    setRefreshToken(refreshToken);
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  };

  const loginWithOAuth = async (token: string, refreshToken: string) => {
    await AsyncStorage.setItem('token', token);
    await AsyncStorage.setItem('refreshToken', refreshToken);
    setUser(null);
    setRefreshToken(refreshToken);
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  };

  const logout = async () => {
    try {
      const activeRefreshToken =
        refreshToken ?? (await AsyncStorage.getItem('refreshToken'));

      if (activeRefreshToken) {
        try {
          await revokeToken(activeRefreshToken);
        } catch (revokeError) {
          console.warn(
            '⚠️ Failed to revoke token, but continuing with logout:',
            revokeError,
          );
        }
      }

      const allKeys = await AsyncStorage.getAllKeys();
      const keysToRemove = allKeys.filter(
        key => key !== 'user_onboarding_seen',
      );

      if (keysToRemove.length > 0) {
        await AsyncStorage.multiRemove(keysToRemove);
      }

      await clearStoreId();

      // await AsyncStorage.clear();
      await AsyncStorage.setItem(FIRST_OPEN_FLAG_KEY, 'true');

      const db = Database.getInstance();
      await db.clearDatabase();

      setUser(null);
      setRefreshToken(null);

    } catch (error) {
      setUser(null);
      setRefreshToken(null);

      await clearStoreId();

      try {
        await AsyncStorage.multiRemove(['token', 'refreshToken', 'user']);
      } catch (storageError) {
        console.error('❌ Failed to clear storage:', storageError);
      }
    }
  };

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const latestUser = await getMe();
      if (latestUser) {
        await AsyncStorage.setItem('user', JSON.stringify(latestUser));
        setUser(latestUser);
        return latestUser;
      }
      return null;
    } catch (error) {
      console.error('Failed to refresh user profile', error);
      return null;
    }
  }, [setUser]);

  useEffect(() => {
    const loadAuthData = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user');
        const storedToken = await AsyncStorage.getItem('token');
        const storedRefreshToken = await AsyncStorage.getItem('refreshToken');
        if (storedUser && storedToken) {
          setUser(JSON.parse(storedUser));
          apiClient.defaults.headers.common['Authorization'] =
            `Bearer ${storedToken}`;
        }
        if (storedRefreshToken) {
          setRefreshToken(storedRefreshToken);
        }
      } catch (error) {
        console.error('Failed to load auth data', error);
      }
    };

    loadAuthData();
  }, []);

  const value = useMemo(
    () => ({
      user,
      login,
      loginWithOAuth,
      logout,
      setUser,
      refreshToken,
      refreshUser,
    }),
    [user, refreshToken, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const useLogout = () => {
  const { logout } = useAuth();
  const { clearStoreId } = useStoreId();
  const navigation = useNavigation();
  const handleLogout = async () => {
    await clearStoreId();
    await logout();
    await Database.getInstance().clearDatabase();
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'Login' }],
      }),
    );
  };

  return handleLogout;
};
