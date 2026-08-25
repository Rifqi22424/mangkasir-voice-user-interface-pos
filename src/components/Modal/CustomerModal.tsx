import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import ModalComponent from './ModalComponent';
import Input from '../element/Input/Input';
import ButtonElement from '../element/Button/Button';
import {ScrollView, TextInput} from 'react-native-gesture-handler';
import {useCustomerContext} from '../../contexts/CustomerContext';
import {CustomerInterface} from '../../services/customerService/CustomerService';
import Colors from '../../contants/Colors';

interface CustomerModalProps {
  modalOpen: boolean;
  setModalOpen: (open: boolean) => void;
  tabName?: string;
  setTabName: any;
  handleAction?: () => void;
  actionLabel: string;
  title: string;
  onSelectExisting?: (customer: CustomerInterface) => void;
  onWalkIn?: () => void;
  setTabPhone?: (v: string) => void;
  setTabAddress?: (v: string) => void;
  initialMode?: 'walkin' | 'new' | 'existing';
}

const CustomerModal: React.FC<CustomerModalProps> = ({
  modalOpen,
  setModalOpen,
  tabName,
  setTabName,
  handleAction,
  actionLabel,
  title,
  onSelectExisting,
  onWalkIn,
  setTabPhone,
  setTabAddress,
  initialMode,
}) => {
  const {t} = useTranslation();
  const inputRef = useRef<TextInput>(null);
  const searchRef = useRef<TextInput>(null);
  const {customers} = useCustomerContext();
  const [mode, setMode] = useState<'walkin' | 'new' | 'existing'>(
    initialMode ?? 'new',
  );
  const [search, setSearch] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const tabsAvailable = [!!onWalkIn, !!handleAction, !!onSelectExisting].filter(
    Boolean,
  ).length;
  const hasExtras = tabsAvailable > 1;

  useEffect(() => {
    if (modalOpen) {
      setMode(initialMode ?? 'new');
      return;
    }
    setMode(initialMode ?? 'new');
    setSearch('');
    setPhone('');
    setAddress('');
    setTabPhone?.('');
    setTabAddress?.('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, initialMode]);

  useEffect(() => {
    if (modalOpen && mode === 'new') {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
    if (modalOpen && mode === 'existing') {
      const timer = setTimeout(() => {
        searchRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [modalOpen, mode]);

  const filteredCustomers = useMemo(() => {
    // Exclude system-created customers (default placeholders)
    const visible = (customers || []).filter(
      (c: any) => c.createdBy !== 'system',
    );
    if (!search.trim()) return visible;
    return visible.filter((c: any) =>
      c.name?.toLowerCase().includes(search.toLowerCase()),
    );
  }, [customers, search]);

  const handlePhoneChange = useCallback(
    (v: string) => {
      setPhone(v);
      setTabPhone?.(v);
    },
    [setTabPhone],
  );

  const handleAddressChange = useCallback(
    (v: string) => {
      setAddress(v);
      setTabAddress?.(v);
    },
    [setTabAddress],
  );

  const handleSelectExisting = useCallback(
    (customer: CustomerInterface) => {
      onSelectExisting?.(customer);
    },
    [onSelectExisting],
  );

  return (
    <ModalComponent
      customstyle={{bottom: 0}}
      title={title}
      setModalOpen={setModalOpen}
      modalOpen={modalOpen}>
      {hasExtras && (
        <View style={styles.tabRow}>
          {!!onWalkIn && (
            <TouchableOpacity
              style={[styles.tabBtn, mode === 'walkin' && styles.tabBtnActive]}
              onPress={() => setMode('walkin')}
              activeOpacity={0.8}>
              <Text
                style={[
                  styles.tabText,
                  mode === 'walkin' && styles.tabTextActive,
                ]}>
                {t('orders.walkIn')}
              </Text>
            </TouchableOpacity>
          )}
          {!!handleAction && (
          <TouchableOpacity
            style={[styles.tabBtn, mode === 'new' && styles.tabBtnActive]}
            onPress={() => setMode('new')}
            activeOpacity={0.8}>
            <Text
              style={[styles.tabText, mode === 'new' && styles.tabTextActive]}>
              {t('orders.newCustomer')}
            </Text>
          </TouchableOpacity>
          )}
          {!!onSelectExisting && (
            <TouchableOpacity
              style={[
                styles.tabBtn,
                mode === 'existing' && styles.tabBtnActive,
              ]}
              onPress={() => setMode('existing')}
              activeOpacity={0.8}>
              <Text
                style={[
                  styles.tabText,
                  mode === 'existing' && styles.tabTextActive,
                ]}>
                {t('orders.selectExisting')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {mode === 'walkin' && !!onWalkIn && (
        <View style={styles.walkInContainer}>
          <Text style={styles.walkInDesc}>
            {t('orders.walkInDescription')}
          </Text>
          <ButtonElement
            onPress={onWalkIn}
            label={t('orders.walkInContinue')}
          />
        </View>
      )}

      {mode === 'new' && !! handleAction && (
        <ScrollView contentContainerStyle={{gap: 8, marginTop: 8}} showsVerticalScrollIndicator={true} persistentScrollbar={true} keyboardShouldPersistTaps='always'>
          <Input
            ref={inputRef}
            placeholder={t('orders.CustomerName')}
            value={tabName}
            onChangeText={setTabName}
            type="default"
          />
          {setTabPhone && (
            <Input
              placeholder={t('customerManagement.fieldPhone')}
              value={phone}
              onChangeText={handlePhoneChange}
              type="phone-pad"
            />
          )}
          {setTabAddress && (
            <Input
              placeholder={t('customerManagement.fieldAddress')}
              value={address}
              onChangeText={handleAddressChange}
              type="default"
            />
          )}
          <ButtonElement
            onPress={handleAction}
            label={actionLabel}
            
            disabled={!(tabName && String(tabName).trim().length > 0)}
          />
        </ScrollView>
      )}

      {mode === 'existing' && !!onSelectExisting && (
        <View style={{gap: 8}}>
          <Input
            ref={searchRef}
            placeholder={t('global.search')}
            value={search}
            onChangeText={setSearch}
            type="default"
          />
          <FlatList
            data={filteredCustomers}
            keyExtractor={item => String(item.id)}
            style={styles.list}
            keyboardShouldPersistTaps="always"
            showsVerticalScrollIndicator={false}
            renderItem={({item}) => (
              <TouchableOpacity
                style={styles.customerRow}
                activeOpacity={0.7}
                onPress={() => handleSelectExisting(item)}>
                <View>
                  <Text style={styles.customerName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {!!item.phone && (
                    <Text style={styles.customerSub} numberOfLines={1}>
                      {item.phone}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                {t('customerManagement.emptyData')}
              </Text>
            }
          />
        </View>
      )}
    </ModalComponent>
  );
};

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 100,
    padding: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 100,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    fontSize: 13,
    color: '#6B7280',
    fontFamily: 'Inter-Medium',
  },
  tabTextActive: {
    color: Colors.primary,
    fontFamily: 'Inter-SemiBold',
  },
  walkInContainer: {
    gap: 16,
    paddingVertical: 8,
  },
  walkInDesc: {
    fontSize: 14,
    color: '#6B7280',
    fontFamily: 'Inter-Regular',
    textAlign: 'center',
  },
  list: {
    maxHeight: 260,
    marginBottom: 8,
  },
  customerRow: {
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  customerName: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#111827',
  },
  customerSub: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
    marginTop: 2,
  },
  emptyText: {
    textAlign: 'center',
    color: '#9CA3AF',
    fontFamily: 'Inter-Regular',
    paddingVertical: 24,
    fontSize: 13,
  },
});

export default CustomerModal;
