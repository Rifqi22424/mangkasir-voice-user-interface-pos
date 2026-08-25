import {createContext, ReactNode, useContext, useMemo, useState} from 'react';

interface CurrencyContextType {
  currency: string;
  setCurrency: (currency: string) => void;
}

const CurrencyContext = createContext<CurrencyContextType>({
  currency: 'IDR',
  setCurrency: () => {},
});

export const CurrencyProvider = ({children}: {children: ReactNode}) => {
  const [currency, setCurrency] = useState('');

  const value = useMemo(() => ({currency, setCurrency}), [currency]);

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};
