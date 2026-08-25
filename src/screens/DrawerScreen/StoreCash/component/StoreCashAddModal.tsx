import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import DatePickerInput from '../../../../components/element/DatePickerInput/DatePickerInput';
import ModalComponent from '../../../../components/Modal/ModalComponent';
import { windowHeight } from '../../../../utils/dimensi';
import { ScrollView } from 'react-native';
import { useGlobalStyles } from '../../../../contants/GlobalStyles';
import ButtonElement from '../../../../components/element/Button/Button';
import Input from '../../../../components/element/Input/Input';
import Colors from '../../../../contants/Colors';
import { formStyles } from '../../../StackScreen/ProductAction/formStyles';
import Select from '../../../../components/element/Select';
import ButtonIcon from '../../../../components/element/Button/ButtonIcon';
import Plus from '../../../../assets/svg/Plus';
import EditIcon from '../../../../assets/svg/Edit';
import DeleteIcon from '../../../../assets/svg/Delete';
import { formatCurrencyInput } from '../../../../utils/transactionUtils';
import { CashCategoryInterface } from '../../../../types/CashCategoryInterface';
import StoreCashFloatingTextarea from './StoreCashFloatingTextarea';

interface TransactionSourceData {
  source: string;
  transactionsIds: string;
  periodStartDate: string;
  periodEndDate: string;
}

interface StoreCashAddModalProps {
  modalOpen: boolean;
  setModalOpen: (visible: boolean) => void;
  title?: string;
  submitLabel?: string;
  isEditMode?: boolean;
  cashType: 'in' | 'out';
  setCashType: (value: 'in' | 'out') => void;
  namaKas: string;
  setNamaKas: (value: string) => void;
  amount: string;
  setAmount: (value: string) => void;
  selectedDate: Date;
  showDatePicker: boolean;
  setShowDatePicker: (value: boolean) => void;
  onDateChange: (event: any, date?: Date) => void;
  selectedCategory: string | number | null;
  setSelectedCategory: (value: string | number | null) => void;
  categoryItems: CashCategoryInterface[];
  openModalAddCategory: boolean;
  setOpenModalAddCategory: (value: boolean) => void;
  newCategoryName: string;
  setNewCategoryName: (value: string) => void;
  handleAddNewCategory: () => Promise<void>;
  catatan: string;
  setCatatan: (value: string) => void;
  transactionSourceData: TransactionSourceData | null;
  setOpenModalInputFromTransaction: (value: boolean) => void;
  clearTransactionSourceData: () => void;
  handleSimpan: () => Promise<void>;
  formatDisplayDate: (value: Date | string) => string;
}

const StoreCashAddModal: React.FC<StoreCashAddModalProps> = ({
  modalOpen,
  setModalOpen,
  title,
  submitLabel,
  isEditMode = false,
  cashType,
  setCashType,
  namaKas,
  setNamaKas,
  amount,
  setAmount,
  selectedDate,
  showDatePicker,
  setShowDatePicker,
  onDateChange,
  selectedCategory,
  setSelectedCategory,
  categoryItems,
  openModalAddCategory,
  setOpenModalAddCategory,
  newCategoryName,
  setNewCategoryName,
  handleAddNewCategory,
  catatan,
  setCatatan,
  transactionSourceData,
  setOpenModalInputFromTransaction,
  clearTransactionSourceData,
  handleSimpan,
  formatDisplayDate,
}) => {
  const GStyles = useGlobalStyles();
  const { t } = useTranslation();
  const resolvedTitle = title || t('cashStore.addTitle');
  const resolvedSubmitLabel = submitLabel || t('global.save');

  const handleDateInputChange = (date: Date) => {
    onDateChange({ type: 'set' }, date);
  };

  console.log("selected category:", selectedCategory);

  return (
    <ModalComponent
      title={resolvedTitle}
      modalOpen={modalOpen}
      setModalOpen={setModalOpen}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        nestedScrollEnabled={true}
        style={{ flexGrow: 1, flexShrink: 1 }}
      >
        <View style={{ gap: 12 }}>
          <View style={styles.typeToggleContainer}>
            <TouchableOpacity
              style={[
                styles.typeToggleButton,
                cashType === 'in' && styles.typeToggleActive,
              ]}
              onPress={() => {
                setCashType('in');
                setSelectedCategory(null);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  GStyles.text,
                  styles.typeToggleText,
                  cashType === 'in' && styles.typeToggleTextActive,
                ]}
              >
                {t('cashStore.typeIncome')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeToggleButton,
                cashType === 'out' && styles.typeToggleActive,
                !!transactionSourceData && !isEditMode && { opacity: 0.5 },
              ]}
              disabled={!!transactionSourceData && !isEditMode}
              onPress={() => {
                setCashType('out');
                setSelectedCategory(null);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  GStyles.text,
                  styles.typeToggleText,
                  cashType === 'out' && styles.typeToggleTextActive,
                ]}
              >
                {t('cashStore.typeExpense')}
              </Text>
            </TouchableOpacity>
          </View>

          <Input
            placeholder={t('cashStore.cashNamePlaceholder')}
            value={namaKas}
            onChangeText={setNamaKas}
          />

          <Input
            placeholder={t('cashStore.amountPlaceholder')}
            value={amount}
            onChangeText={text => setAmount(formatCurrencyInput(text, 'Rp'))}
            type="numeric"
          />

          <DatePickerInput
            label={t('cashStore.date')}
            value={selectedDate instanceof Date ? selectedDate : new Date()}
            onChange={handleDateInputChange}
            formatDisplayDate={formatDisplayDate}
            maximumDate={new Date()}
            mode="date"
          />

          <View style={formStyles.selectRow}>
            <Select
              label={t('cashStore.categoryPlaceholder')}
              selectedValue={selectedCategory}
              onValueChange={(value: any) => setSelectedCategory(value)}
              items={categoryItems}
              customStyle={[formStyles.flex1]}
              floatingLabel
            />
            <ButtonIcon
              content={
                openModalAddCategory ? (
                  <View style={{ transform: [{ rotate: '45deg' }] }}>
                    <Plus width={16} stroke="#8C8C8C" />
                  </View>
                ) : (
                  <Plus width={16} stroke="#8C8C8C" />
                )
              }
              handleButton={() =>
                setOpenModalAddCategory(!openModalAddCategory)
              }
              customStyle={formStyles.iconButton}
            />
          </View>

          {openModalAddCategory && (
            <Input
              placeholder={t('cashStore.addCategoryPlaceholder')}
              value={newCategoryName}
              onChangeText={setNewCategoryName}
              onBlur={() => {
                if (newCategoryName.trim()) {
                  handleAddNewCategory();
                }
              }}
              buttonInputLabel={t('global.add')}
              buttonInputPress={() => handleAddNewCategory()}
            />
          )}

          <StoreCashFloatingTextarea
            label={t('cashStore.notesPlaceholder')}
            value={catatan}
            onChangeText={setCatatan}
          />

          {cashType === 'in' &&
            (transactionSourceData ? (
              <View style={styles.transactionSourceContainer}>
                <Text style={styles.transactionSourceText} numberOfLines={1}>
                  {namaKas}
                </Text>
                <View style={styles.transactionSourceActions}>
                  <TouchableOpacity
                    onPress={() => setOpenModalInputFromTransaction(true)}
                    activeOpacity={0.7}
                    style={{ padding: 4 }}
                  >
                    <EditIcon fill={Colors.primary} width={18} height={18} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={clearTransactionSourceData}
                    activeOpacity={0.7}
                    style={{ padding: 4 }}
                  >
                    <DeleteIcon fill={Colors.red} width={20} height={20} />
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <ButtonElement
                label={t('cashStore.inputFromTransactionButton')}
                type="secondary"
                onPress={() => {
                  setOpenModalInputFromTransaction(true);
                }}
                customStyle={{ marginBottom: 0 }}
              />
            ))}

          <ButtonElement
            label={resolvedSubmitLabel}
            type="primary"
            onPress={handleSimpan}
            customStyle={{ marginBottom: 0 }}
          />
        </View>
      </ScrollView>
    </ModalComponent>
  );
};

const styles = StyleSheet.create({
  typeToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#F0F0F0',
    borderRadius: 100,
    padding: 4,
  },
  typeToggleButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 100,
    alignItems: 'center',
  },
  typeToggleActive: {
    backgroundColor: Colors.primary,
  },
  typeToggleText: {
    color: '#737373',
    fontWeight: '500',
  },
  typeToggleTextActive: {
    color: '#FFF',
    fontWeight: '600',
  },
  transactionSourceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: Colors.borderColor2,
    borderRadius: 100,
  },
  transactionSourceText: {
    flex: 1,
    fontSize: 14,
    color: '#333333',
    fontFamily: 'Poppins-Regular',
  },
  transactionSourceActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});

export default StoreCashAddModal;
