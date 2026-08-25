import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  ReactNode,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import useCheckInternet from '../hooks/useCheckInternet';
import { ToastAndroid, Platform, Alert } from 'react-native';
import Colors from '../contants/Colors';
import { useTranslation } from 'react-i18next';

interface OfflineModeContextType {
  isOfflineMode: boolean;
  setIsOfflineMode: (isOfflineMode: boolean) => void;
  toggleOfflineMode: () => void;
  isInitialized: boolean;
  loading?: boolean;
}

const OfflineModeContext = createContext<OfflineModeContextType | undefined>(undefined);

export const OfflineModeProvider = ({ children }: { children: ReactNode }) => {
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const { hasInternet } = useCheckInternet();
  const [loading, setLoading] = useState(false);
  const { t } = useTranslation();
  const previousConnectivityRef = useRef<boolean | null>(null);

  const showMessage = (message: string, long = false) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, long ? ToastAndroid.LONG : ToastAndroid.SHORT);
    } else {
      Alert.alert('', message);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const initializeOfflineMode = async () => {
      try {
        const storedMode = await AsyncStorage.getItem('offlineMode');
        const userPreferredOfflineMode = storedMode
          ? JSON.parse(storedMode)
          : false;

        if (isMounted) {
          setIsOfflineMode(userPreferredOfflineMode);
        }
      } catch (error) {
        console.error('Error initializing offline mode:', error);
        if (isMounted) {
          setIsOfflineMode(false);
        }
      } finally {
        if (isMounted) {
          setIsInitialized(true);
        }
      }
    };

    initializeOfflineMode();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isInitialized || hasInternet === null) {
      return;
    }

    const previous = previousConnectivityRef.current;
    previousConnectivityRef.current = hasInternet;

    if (previous === hasInternet) {
      return;
    }

    if (hasInternet === false) {
      (async () => {
        try {
          if (!isOfflineMode) {
            await AsyncStorage.setItem('offlineMode', JSON.stringify(true));
            setIsOfflineMode(true);
          }
        } catch (e) {
          console.error('Error persisting offline mode on connectivity loss:', e);
        } finally {
          showMessage(t('offlineMode.connectionLostSwitchedOffline'), true);
        }
      })();
      return;
    }

    if (isOfflineMode) {
      (async () => {
        try {
          await AsyncStorage.setItem('offlineMode', JSON.stringify(false));
          setIsOfflineMode(false);
        } catch (e) {
          console.error('Error persisting online mode on connectivity restore:', e);
        } finally {
          showMessage(t('offlineMode.switchedToOnline'));
        }
      })();
      return;
    }

    showMessage(t('offlineMode.connectedToInternet'));
  }, [hasInternet, isInitialized, isOfflineMode, t]);

  const toggleOfflineMode = async () => {
    try {
      setLoading(true);

      if (isOfflineMode && hasInternet === false) {
        showMessage(t('offlineMode.noConnectionCannotSwitch'), true);
        return;
      }

      const newMode = !isOfflineMode;
      try {
        await AsyncStorage.setItem('offlineMode', JSON.stringify(newMode));
      } catch (e) {
        console.error('Error saving offline mode:', e);
      }

      setIsOfflineMode(newMode);
      showMessage(
        newMode ? t('offlineMode.switchedToOffline') : t('offlineMode.switchedToOnline'),
      );
    } catch (e) {
      console.error('Error toggling offline mode:', e);
      showMessage(t('offlineMode.errorTogglingMode'), true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <OfflineModeContext.Provider
      value={{
        isOfflineMode,
        setIsOfflineMode,
        toggleOfflineMode,
        isInitialized,
        loading,
      }}>
      {children}
    </OfflineModeContext.Provider>
  );
};

export const useOfflineMode = () => {
  const context = useContext(OfflineModeContext);
  if (context === undefined) {
    throw new Error('useOfflineMode must be used within an OfflineModeProvider');
  }
  return context;
};

// Hook to check if the app is ready (offline mode initialized)
export const useAppReady = () => {
  const { isInitialized } = useOfflineMode();
  return isInitialized;
};
