import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  ToastAndroid,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import { GlobalStyles, useGlobalStyles } from '../../../contants/GlobalStyles';
import ButtonElement from '../../../components/element/Button/Button';
import FilterIcon from '../../../assets/svg/FilterIcon';
import Colors from '../../../contants/Colors';
import ButtonIcon from '../../../components/element/Button/ButtonIcon';
import Plus from '../../../assets/svg/Plus';
import FilterDateModal from '../../../components/Modal/FilterDateModal';
import { RootState } from '../../../redux/store';
import useCashCategoryActions from '../../../hooks/useCashCategoryActions';
import useCashStoreActions from '../../../hooks/useCashStoreActions';
import { useFetchCashStore } from '../../../services/CashStore/CashStoreService';
import { useStoreId } from '../../../contexts/StoreIdContext';
import {
  CashCategoryType,
  CashCategoryInterface,
} from '../../../types/CashCategoryInterface';
import {
  CashTransaction,
  CashTransactionUpdateRequest,
  CashStoreItem,
} from '../../../types/CashStoreInterface';

import StoreCashSummarySection from './component/StoreCashSummarySection';
import StoreCashHistorySection from './component/StoreCashHistorySection';
import StoreCashAddModal from './component/StoreCashAddModal';
import StoreCashConfirmModal from './component/StoreCashConfirmModal';
import StoreCashDetailModal from './component/StoreCashDetailModal';
import StoreCashTransactionsModal from './component/StoreCashTransactionsModal';
import {
  buildDateFilterParams,
  formatCurrency,
  formatDisplayDate,
  getFilterTitle,
} from './action/storeCashHelpers';

interface TransactionSourceData {
  source: string;
  transactionsIds: string;
  periodStartDate: string;
  periodEndDate: string;
}

const StoreCash = () => {
  const { t } = useTranslation();
  const { storeId } = useStoreId();
  const GlobalStyles = useGlobalStyles();
  

  const { handleAddCashCategory } = useCashCategoryActions();
  const {
    handleAddCashTransaction,
    handleEditCashTransaction,
    handleDeleteCashTransaction,
    handleGetCashTransactionById,
    handleFetchUnpostedTransactions,
  } = useCashStoreActions();

  const cashCategories = useSelector(
    (state: RootState) => state.cashCategory.cashCategories,
  );
  const {
    cashStoreData,
    unpostedTransactionsData,
    loading: storeLoading,
  } = useSelector((state: RootState) => state.cashStore);

  const [openAddModal, setOpenAddModal] = useState(false);
  const [openDetailModal, setOpenDetailModal] = useState(false);
  const [openDeleteConfirmModal, setOpenDeleteConfirmModal] = useState(false);
  const [openModalAddCategory, setOpenModalAddCategory] = useState(false);
  const [openModalInputFromTransaction, setOpenModalInputFromTransaction] =
    useState(false);

  const [cashType, setCashType] = useState<'in' | 'out'>('in');
  const [namaKas, setNamaKas] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<
    string | number | null
  >(null);
  const [injectedCategory, setInjectedCategory] =
    useState<CashCategoryInterface | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [catatan, setCatatan] = useState('');
  const [transactionSourceData, setTransactionSourceData] =
    useState<TransactionSourceData | null>(null);
  const [selectedCashDetail, setSelectedCashDetail] =
    useState<CashTransaction | null>(null);
  const [editingTransactionId, setEditingTransactionId] = useState<
    number | null
  >(null);
  const [isDeletingCash, setIsDeletingCash] = useState(false);

  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState('thisYear');
  const [filterStartDate, setFilterStartDate] = useState<string | null>(null);
  const [filterEndDate, setFilterEndDate] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState(20);
  const [refreshing, setRefreshing] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const [unpostedFilterModalOpen, setUnpostedFilterModalOpen] = useState(false);
  const [unpostedActiveFilter, setUnpostedActiveFilter] = useState('thisMonth');
  const [unpostedFilterStartDate, setUnpostedFilterStartDate] = useState<
    string | null
  >(null);
  const [unpostedFilterEndDate, setUnpostedFilterEndDate] = useState<
    string | null
  >(null);

  const categoryItems = useMemo(() => {
    const typeFilter: CashCategoryType = cashType === 'in' ? 'debit' : 'kredit';
    const baseCategories = cashCategories.filter(
      cat => cat.type === typeFilter,
    );

    if (!injectedCategory || injectedCategory.type !== typeFilter) {
      return baseCategories;
    }

    const alreadyExists = baseCategories.some(
      cat => String(cat.id) === String(injectedCategory.id),
    );

    if (alreadyExists) {
      return baseCategories;
    }

    return [...baseCategories, injectedCategory];
  }, [cashCategories, cashType, injectedCategory]);

  useEffect(() => {
    if (!openAddModal || !!editingTransactionId || selectedCategory !== null) {
      return;
    }

    const targetName = cashType === 'in' ? 'modal masuk' : 'biaya lainnya';
    const defaultCategory = categoryItems.find(
      cat => cat.name?.trim().toLowerCase() === targetName,
    );

    if (defaultCategory) {
      setSelectedCategory(defaultCategory.id);
    }
  }, [
    openAddModal,
    editingTransactionId,
    selectedCategory,
    cashType,
    categoryItems,
  ]);

  const selectedCashSaldo = useMemo(() => {
    if (!selectedCashDetail?.id) {
      return null;
    }

    const currentRow = cashStoreData?.list?.content?.find(
      row => row.id === selectedCashDetail.id,
    );

    return currentRow?.saldo ?? null;
  }, [cashStoreData?.list?.content, selectedCashDetail?.id]);

  const fetchParams: any = {
    ...buildDateFilterParams(activeFilter, filterStartDate, filterEndDate),
    page: 1,
    size: pageSize,
  };

  const { fetchCashStore } = useFetchCashStore(storeId as number, fetchParams);

  const handleApplyFilter = () => {
    setFilterModalOpen(false);
  };

  const handleResetFilter = () => {
    setActiveFilter('');
    setFilterStartDate(null);
    setFilterEndDate(null);
    setPageSize(20);
    setFilterModalOpen(false);
  };

  const handleFilterPress = (filterId: string) => {
    setActiveFilter(filterId);
    setFilterStartDate(null);
    setFilterEndDate(null);
    setPageSize(20);
  };

  const handleUnpostedApplyFilter = () => {
    setUnpostedFilterModalOpen(false);
  };

  const handleUnpostedResetFilter = () => {
    setUnpostedActiveFilter('');
    setUnpostedFilterStartDate(null);
    setUnpostedFilterEndDate(null);
    setUnpostedFilterModalOpen(false);
  };

  const handleUnpostedFilterPress = (filterId: string) => {
    setUnpostedActiveFilter(filterId);
    setUnpostedFilterStartDate(null);
    setUnpostedFilterEndDate(null);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setPageSize(20);
    try {
      await fetchCashStore();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLoadMore = () => {
    const currentCount = cashStoreData?.list?.content?.length || 0;
    const totalElements = cashStoreData?.list?.totalElements || 0;
    const hasMore = currentCount < totalElements;

    if (!hasMore || storeLoading || isFetchingMore || refreshing) {
      return;
    }

    setIsFetchingMore(true);
    setPageSize(prev => prev + 20);
  };

  useEffect(() => {
    if (!storeLoading && isFetchingMore) {
      setIsFetchingMore(false);
    }
  }, [storeLoading, isFetchingMore]);

  const onDateChange = (event: any, date?: Date) => {
    if (event?.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }

    if (date) {
      setSelectedDate(date);
    }

    if (event?.type === 'set') {
      setShowDatePicker(false);
    }
  };

  const resetForm = () => {
    setCashType('in');
    setNamaKas('');
    setAmount('');
    setSelectedDate(new Date());
    setSelectedCategory(null);
    setInjectedCategory(null);
    setNewCategoryName('');
    setCatatan('');
    setTransactionSourceData(null);
    setEditingTransactionId(null);
  };

  const handleCloseModal = (visible: boolean) => {
    setOpenAddModal(visible);
    if (!visible) {
      resetForm();
    }
  };

  const handleAddNewCategory = async () => {
    if (!newCategoryName.trim()) {
      ToastAndroid.show(
        t('cashStore.categoryNameRequired'),
        ToastAndroid.SHORT,
      );
      return;
    }

    const catType: CashCategoryType = cashType === 'in' ? 'debit' : 'kredit';
    const success = await handleAddCashCategory({
      storeId: storeId as number,
      name: newCategoryName.trim(),
      type: catType,
    });

    if (success) {
      setNewCategoryName('');
    }
  };

  const handleSimpan = async () => {
    if (!namaKas.trim() || !amount.trim() || !selectedCategory) {
      ToastAndroid.show(t('cashStore.requiredFields'), ToastAndroid.SHORT);
      return;
    }

    if (editingTransactionId) {
      const payload: CashTransactionUpdateRequest = {
        transactionDate: selectedDate.toISOString(),
        amount: Number(amount.replace(/[^0-9]/g, '')),
        description: namaKas,
        note: catatan,
        categoryId: Number(selectedCategory),
      };

      const success = await handleEditCashTransaction(
        editingTransactionId,
        payload,
      );
      if (success) {
        await fetchCashStore();
        handleCloseModal(false);
      }
      return;
    }

    const payload: any = {
      storeId: storeId as number,
      categoryId: Number(selectedCategory),
      transactionDate: selectedDate.toISOString(),
      amount: Number(amount.replace(/[^0-9]/g, '')),
      description: namaKas,
      note: catatan,
      ...(transactionSourceData || {}),
    };

    const success = await handleAddCashTransaction(payload);
    if (success) {
      await fetchCashStore();
      handleCloseModal(false);
    }
  };

  const handleOpenDetail = async (item: CashStoreItem) => {
    const detail = await handleGetCashTransactionById(item.id);
    if (!detail) {
      return;
    }

    setSelectedCashDetail(detail);
    setOpenDetailModal(true);
  };

  const handleEditFromDetail = () => {
    if (!selectedCashDetail) {
      return;
    }

    setEditingTransactionId(selectedCashDetail.id);
    setCashType(selectedCashDetail.categoryType === 'debit' ? 'in' : 'out');
    setNamaKas(selectedCashDetail.description || '');
    setAmount(
      `Rp ${Number(selectedCashDetail.amount).toLocaleString('id-ID')}`,
    );
    setSelectedDate(new Date(selectedCashDetail.transactionDate));
    const resolvedCategoryId =
      selectedCashDetail.categoryId ||
      cashCategories.find(
        cat =>
          cat.name === selectedCashDetail.categoryName &&
          cat.type === selectedCashDetail.categoryType,
      )?.id ||
      null;

    setSelectedCategory(resolvedCategoryId);
    setCatatan(selectedCashDetail.note || '');
    setTransactionSourceData(null);
    setOpenDetailModal(false);
    setOpenAddModal(true);
  };

  const handleDeleteFromDetail = () => {
    if (!selectedCashDetail) {
      return;
    }

    setOpenDeleteConfirmModal(true);
  };

  const handleConfirmDeleteCash = async () => {
    if (!selectedCashDetail || isDeletingCash) {
      return;
    }

    try {
      setIsDeletingCash(true);
      const success = await handleDeleteCashTransaction(selectedCashDetail.id);
      if (success) {
        setOpenDeleteConfirmModal(false);
        setOpenDetailModal(false);
        setSelectedCashDetail(null);
        await fetchCashStore();
      }
    } finally {
      setIsDeletingCash(false);
    }
  };

  useEffect(() => {
    if (!openModalInputFromTransaction || !storeId) {
      return;
    }

    const params = {
      storeId: storeId as number,
      ...buildDateFilterParams(
        unpostedActiveFilter,
        unpostedFilterStartDate,
        unpostedFilterEndDate,
      ),
    };

    handleFetchUnpostedTransactions(params);
  }, [
    openModalInputFromTransaction,
    storeId,
    handleFetchUnpostedTransactions,
    unpostedActiveFilter,
    unpostedFilterStartDate,
    unpostedFilterEndDate,
  ]);

  const handleAddFromTransactions = () => {
    if (!unpostedTransactionsData || !unpostedTransactionsData.items.length) {
      ToastAndroid.show(t('cashStore.noTransactionsToAdd'), ToastAndroid.SHORT);
      return;
    }

    const summary = unpostedTransactionsData.summary;
    const summaryCategory = summary.category;

    setCashType(summaryCategory.type === 'debit' ? 'in' : 'out');
    setNamaKas(
      t('cashStore.transactionRangeLabel', {
        start: formatDisplayDate(summary.startDate),
        end: formatDisplayDate(summary.endDate),
      }),
    );
    setAmount(`Rp ${Number(summary.totalAmount).toLocaleString('id-ID')}`);
    setInjectedCategory(summaryCategory as CashCategoryInterface);
    setSelectedCategory(summaryCategory.id);
    setTransactionSourceData({
      source: 'transactions',
      transactionsIds: summary.transactionGuids.join(','),
      periodStartDate: summary.startDate,
      periodEndDate: summary.endDate,
    });

    setOpenModalInputFromTransaction(false);
  };

  const clearTransactionSourceData = () => {
    setTransactionSourceData(null);
    setInjectedCategory(null);
    setAmount('');
    setNamaKas('');
  };

  const filterLabel = getFilterTitle(
    activeFilter,
    filterStartDate,
    filterEndDate,
    t,
  );
  const unpostedFilterLabel = getFilterTitle(
    unpostedActiveFilter,
    unpostedFilterStartDate,
    unpostedFilterEndDate,
    t,
  );

  return (
    <View style={GlobalStyles.container}>
      <HeaderScreen
        title={t('menu.storeCash')}
        menuOptions={[
          {
            label: t('cashStore.managementCategory'),
            route: 'ManageCashCategory',
          },
        ]}
      />

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'flex-start',
          alignItems: 'center',
        }}
      >
      </View>

      <View
        style={{
          flex: 1,
          gap: 10,
        }}
      >
        <StoreCashSummarySection
          summary={cashStoreData?.summary}
          formatCurrency={formatCurrency}
          filterLabel={filterLabel}
          setFilterModalOpen={setFilterModalOpen}
        />

        <StoreCashHistorySection
          data={cashStoreData?.list?.content || []}
          refreshing={refreshing}
          isFetchingMore={isFetchingMore}
          onRefresh={handleRefresh}
          onLoadMore={handleLoadMore}
          onPressItem={handleOpenDetail}
          formatDisplayDate={formatDisplayDate}
          formatCurrency={formatCurrency}
        />

        <View style={styles.addButtonContainer}>
          <ButtonIcon
            customStyle={styles.addButton}
            handleButton={() => setOpenAddModal(true)}
            content={<Plus stroke="white" width={14} height={14} />}
            label={t('global.add')}
          />
        </View>
      </View>

      <StoreCashAddModal
        modalOpen={openAddModal}
        setModalOpen={handleCloseModal}
        title={
          editingTransactionId
            ? t('cashStore.editTitle')
            : t('cashStore.addTitle')
        }
        submitLabel={
          editingTransactionId ? t('global.saveChange') : t('global.save')
        }
        isEditMode={!!editingTransactionId}
        cashType={cashType}
        setCashType={setCashType}
        namaKas={namaKas}
        setNamaKas={setNamaKas}
        amount={amount}
        setAmount={setAmount}
        selectedDate={selectedDate}
        showDatePicker={showDatePicker}
        setShowDatePicker={setShowDatePicker}
        onDateChange={onDateChange}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        categoryItems={categoryItems as CashCategoryInterface[]}
        openModalAddCategory={openModalAddCategory}
        setOpenModalAddCategory={setOpenModalAddCategory}
        newCategoryName={newCategoryName}
        setNewCategoryName={setNewCategoryName}
        handleAddNewCategory={handleAddNewCategory}
        catatan={catatan}
        setCatatan={setCatatan}
        transactionSourceData={transactionSourceData}
        setOpenModalInputFromTransaction={setOpenModalInputFromTransaction}
        clearTransactionSourceData={clearTransactionSourceData}
        handleSimpan={handleSimpan}
        formatDisplayDate={formatDisplayDate}
      />

      <StoreCashDetailModal
        modalOpen={openDetailModal}
        setModalOpen={setOpenDetailModal}
        detail={selectedCashDetail}
        saldoAfterInput={selectedCashSaldo}
        loading={storeLoading}
        onEdit={handleEditFromDetail}
        onDelete={handleDeleteFromDetail}
        formatDisplayDate={formatDisplayDate}
        formatCurrency={formatCurrency}
      />

      <StoreCashConfirmModal
        visible={openDeleteConfirmModal}
        title={t('cashStore.deleteConfirmTitle')}
        description={t('cashStore.deleteConfirmDescription', {
          name: selectedCashDetail?.description || '-',
        })}
        cancelLabel={t('global.cancel')}
        confirmLabel={t('cashStore.deleteConfirmButton')}
        loading={isDeletingCash}
        onCancel={() => setOpenDeleteConfirmModal(false)}
        onConfirm={handleConfirmDeleteCash}
      />

      <StoreCashTransactionsModal
        modalOpen={openModalInputFromTransaction}
        setModalOpen={setOpenModalInputFromTransaction}
        unpostedTransactionsData={unpostedTransactionsData}
        filterTitle={unpostedFilterLabel}
        onOpenFilterModal={() => setUnpostedFilterModalOpen(true)}
        onResetFilter={handleUnpostedResetFilter}
        onAddFromTransactions={handleAddFromTransactions}
        loading={storeLoading}
        formatDisplayDate={formatDisplayDate}
        formatCurrency={formatCurrency}
      />

      <FilterDateModal
        modalOpen={filterModalOpen}
        setModalOpen={setFilterModalOpen}
        activeFilter={activeFilter}
        handleFilterPress={handleFilterPress}
        setStartDate={setFilterStartDate}
        setEndDate={setFilterEndDate}
        handleApplyFilter={handleApplyFilter}
        handleResetFilter={handleResetFilter}
        startDate={filterStartDate}
        endDate={filterEndDate}
      />

      <FilterDateModal
        modalOpen={unpostedFilterModalOpen}
        setModalOpen={setUnpostedFilterModalOpen}
        activeFilter={unpostedActiveFilter}
        handleFilterPress={handleUnpostedFilterPress}
        setStartDate={setUnpostedFilterStartDate}
        setEndDate={setUnpostedFilterEndDate}
        handleApplyFilter={handleUnpostedApplyFilter}
        handleResetFilter={handleUnpostedResetFilter}
        startDate={unpostedFilterStartDate}
        endDate={unpostedFilterEndDate}
      />

      {storeLoading && !refreshing && isFetchingMore && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={Colors.primary} />
        </View>
      )}
    </View>
  );
};

export default StoreCash;

const styles = StyleSheet.create({
  addButtonContainer: {
    position: 'absolute',
    bottom: 20,
    right: 17,
  },
  addButton: {
    width: 'auto',
    height: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
  loadingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: 12,
  },
});
