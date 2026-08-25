import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Alert, ToastAndroid } from 'react-native';
import type { TextInput } from 'react-native';
import Colors from '../../contants/Colors';
import { useTranslation } from 'react-i18next';
import ButtonElement from '../element/Button/Button';
import useSettings from '../../services/Settings/useSettings';
import { postMetaSettings } from '../../services/Settings/SettingsService';
import { useStoreId } from '../../contexts/StoreIdContext';
import ModalComponent from './ModalComponent';
import Input from '../element/Input/Input';

interface TaxDiscountModalProps {
  visible: boolean;
  onClose: () => void;
  type: 'tax' | 'discount';
  onSuccess?: (createdMeta: any) => void;
}

const TaxDiscountModal: React.FC<TaxDiscountModalProps> = ({
  visible,
  onClose,
  type,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const isTax = type === 'tax';
  const [name, setName] = useState('');
  const [percentage, setPercentage] = useState('');
  const [loading, setLoading] = useState(false);
  const nameInputRef = useRef<TextInput>(null);

  const { fetchTax } = useSettings();
  const { storeId } = useStoreId();

  const addMetaTaxDirect = async (
    metaKey: string,
    metaName: string,
    metaValue: string,
  ) => {
    const newMeta = {
      meta_key: metaKey,
      meta_name: metaName,
      meta_value: metaValue,
      storeId: storeId as number,
    };

    try {
      const response: any = await postMetaSettings(newMeta);
      await fetchTax();
      console.log(response);
      onSuccess?.(response.data.setting);

      return true;
    } catch (error) {
      throw error;
    }
  };

  const handleAdd = async () => {
    const trimmedName = name.trim();
    const trimmedPercentage = percentage.trim();
    const requiredFieldsMessage = isTax
      ? t('discountTaxModal.taxRequiredFields')
      : t('discountTaxModal.discountRequiredFields');
    const addedSuccessfullyMessage = isTax
      ? t('discountTaxModal.taxAddedSuccessfully')
      : t('discountTaxModal.discountAddedSuccessfully');
    const failedToAddMessage = isTax
      ? t('discountTaxModal.failedToAddTax')
      : t('discountTaxModal.failedToAddDiscount');

    if (!trimmedName || !trimmedPercentage) {
      ToastAndroid.show(requiredFieldsMessage, ToastAndroid.SHORT);
      return;
    }

    if (isNaN(Number(trimmedPercentage)) || Number(trimmedPercentage) < 0) {
      ToastAndroid.show(
        t('discountTaxModal.invalidPercentage'),
        ToastAndroid.SHORT,
      );
      return;
    }

    try {
      setLoading(true);

      await addMetaTaxDirect(type, trimmedName, trimmedPercentage);

      // Clear form and close modal
      setName('');
      setPercentage('');
      onClose();

      ToastAndroid.show(addedSuccessfullyMessage, ToastAndroid.SHORT);
    } catch (error) {
      console.error(`Failed to add ${type}:`, error);
      Alert.alert(t('error'), failedToAddMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setName('');
    setPercentage('');
    onClose();
  };

  // Clear form when modal becomes visible
  useEffect(() => {
    if (visible) {
      setName('');
      setPercentage('');
      const timer = setTimeout(() => {
        nameInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  return (
    <ModalComponent
      title={isTax ? t('discountTaxModal.addTax') : t('discountTaxModal.addDiscount')}
      modalOpen={visible}
      setModalOpen={(isOpen: boolean) => {
        if (!isOpen) {
          handleClose();
        }
      }}
      closeOnBackdropPress={!loading}
    >
      <View style={styles.content}>
        <View style={styles.row}>
          <View style={styles.inputContainer}>
            <Input
              ref={nameInputRef}
              placeholder={t('discountTaxModal.name')}
              value={name}
              onChangeText={text => {
                setName(text);
              }}
            />
          </View>

          <View style={styles.inputContainer}>
            <Input
              placeholder={t('discountTaxModal.percentage')}
              value={percentage}
              onChangeText={text => {
                setPercentage(text);
              }}
              type="numeric"
            />
          </View>
        </View>

        <View style={styles.buttonContainer}>
          {/* <ButtonElement
            label="Cancel"
            type="secondary"
            onPress={handleClose}
            customStyle={styles.button}
          /> */}
          <ButtonElement
            label={loading ? t('discountTaxModal.adding') : t('discountTaxModal.add')}
            onPress={handleAdd}
            loading={loading}
            customStyle={styles.button}
          />
        </View>
      </View>
    </ModalComponent>
  );
};

const styles = StyleSheet.create({
  modalContent: {
    width: '100%',
  },
  content: {
    paddingTop: 8,
    paddingBottom: 6,
  },
  inputContainer: {
    marginBottom: 16,
    flex: 1,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    marginBottom: 0,
    paddingVertical: 10,
  },
});

export default TaxDiscountModal;
