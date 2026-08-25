import React, {createContext, useState, useContext, useEffect} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface StoreIdContextProps {
  storeId: number | null;
  setStoreId: (id: number) => Promise<void>;
  fetchStoredStoreId: () => Promise<void>;
  clearStoreId: () => Promise<void>;
}

const StoreIdContext = createContext<StoreIdContextProps | undefined>(
  undefined,
);

export const StoreIdProvider = ({children}: {children: React.ReactNode}) => {
  const [storeId, setStoreIdState] = useState<number | null>(null);

  const setStoreId = async (id: number) => {
    try {
      await AsyncStorage.setItem('store_id', id.toString());
      setStoreIdState(id);
    } catch (error) {
      console.error('Error saving store ID to AsyncStorage:', error);
    }
  };

  const fetchStoredStoreId = async () => {
    try {
      const storedId = await AsyncStorage.getItem('store_id');
      if (storedId) {
        setStoreIdState(parseInt(storedId, 10));
      }
    } catch (error) {
      console.error('Error fetching store ID from AsyncStorage:', error);
    }
  };

  const clearStoreId = async () => {
    try {
      await AsyncStorage.removeItem('store_id');
      setStoreIdState(null);
    } catch (error) {
      console.error('Error clearing store ID from AsyncStorage:', error);
    }
  };

  useEffect(() => {
    fetchStoredStoreId();
  }, []);

  return (
    <StoreIdContext.Provider
      value={{storeId, setStoreId, fetchStoredStoreId, clearStoreId}}
    >
      {children}
    </StoreIdContext.Provider>
  );
};

export const useStoreId = () => {
  const context = useContext(StoreIdContext);
  if (!context) {
    throw new Error('useStoreId must be used within a StoreIdProvider');
  }
  return context;
};
