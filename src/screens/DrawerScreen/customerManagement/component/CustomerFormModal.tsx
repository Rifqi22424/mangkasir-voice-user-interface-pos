import React, {useEffect, useRef, useState} from 'react';
import {Alert, ScrollView, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import ModalComponent from '../../../../components/Modal/ModalComponent';
import Input from '../../../../components/element/Input/Input';
import ButtonElement from '../../../../components/element/Button/Button';
import Colors from '../../../../contants/Colors';
import {CustomerInterface} from '../../../../services/customerService/CustomerService';
import {TextInput} from 'react-native-gesture-handler';

interface CustomerFormModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    phone?: string;
    address?: string;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
  initialData?: CustomerInterface | null;
  loading?: boolean;
}

const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  visible,
  onClose,
  onSave,
  onDelete,
  initialData,
  loading = false,
}) => {
  const {t} = useTranslation();
  const isEditMode = Boolean(initialData);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setName(initialData?.name ?? '');
      setPhone(initialData?.phone ?? '');
      setAddress(initialData?.address ?? '');
    }
  }, [visible, initialData]);

  // Reset fields when modal is closed
  useEffect(() => {
    if (!visible) {
      setName('');
      setPhone('');
      setAddress('');
    }
  }, [visible]);

  // Autofocus name input when opening in add mode
  useEffect(() => {
    if (visible && !isEditMode) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible, isEditMode]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert(t('global.warning'), t('customerManagement.nameRequired'));
      return;
    }
    await onSave({
      name: name.trim(),
      phone: phone.trim() || undefined,
      address: address.trim() || undefined,
    });
  };

  const handleDelete = () => {
    Alert.alert(
      t('global.confirm'),
      t('customerManagement.deleteConfirm'),
      [
        {text: t('global.cancel'), style: 'cancel'},
        {
          text: t('global.delete'),
          style: 'destructive',
          onPress: () => onDelete?.(),
        },
      ],
    );
  };

  return (
    <ModalComponent
      title=""
      showTitle={false}
      showCloseButton={false}
      closeOnBackdropPress={true}
      closeOnBackPress={true}
      modalOpen={visible}
      setModalOpen={onClose}
      placement="bottom">
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always">
        <Text style={styles.modalTitle}>
          {isEditMode
            ? t('customerManagement.editCustomer')
            : t('customerManagement.addCustomer')}
        </Text>

        <View style={styles.fieldGap}>
          <Input
            ref={inputRef}
            placeholder={t('customerManagement.fieldName')}
            value={name}
            onChangeText={setName}
          />
        </View>
        <View style={styles.fieldGap}>
          <Input
            placeholder={t('customerManagement.fieldPhone')}
            value={phone}
            onChangeText={setPhone}
            type="phone-pad"
          />
        </View>

        <View style={styles.fieldGap}>
          <Input
            placeholder={t('customerManagement.fieldAddress')}
            value={address}
            onChangeText={setAddress}
          />
        </View>

        <View style={styles.buttonRow}>
          {isEditMode && (
            <ButtonElement
              label={t('global.delete')}
              type="primary"
              customStyle={[styles.btnDelete]}
              onPress={handleDelete}
              loading={loading}
            />
          )}
          <ButtonElement
            label={t('global.save')}
            type="primary"
            customStyle={[styles.btnSave]}
            onPress={handleSave}
            loading={loading}
            disabled={!(name && String(name).trim().length > 0)}
          />
                  {/* <ButtonElement
          label={t('global.edit')}
          type="secondary"
          onPress={onEdit}
          loading={loading}
          customStyle={styles.editButton}
        />
        <ButtonElement
          label={t('global.delete')}
          type="primary"
          onPress={onDelete}
          loading={loading}
          customStyle={styles.deleteButton}
        /> */}
        </View>
      </ScrollView>
    </ModalComponent>
  );
};

export default CustomerFormModal;

const styles = StyleSheet.create({
  modalTitle: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: Colors.black,
    marginBottom: 20,
  },
  fieldGap: {
    marginBottom: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    marginBottom: 8,
  },
  btnDelete: {
    flex: 1,
    backgroundColor: Colors.red,
    marginBottom: 0,
  },
  btnSave: {
    flex: 1,
    marginBottom: 0,
  },
});
