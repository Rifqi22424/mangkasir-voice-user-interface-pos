import {ActivityIndicator, StyleSheet, View, Platform} from 'react-native';
import React, {useState, useCallback} from 'react';
import TabOrder from '../../../layouts/TabOrder/TabOrder';
import useFetchProducts from '../../../services/Product/useFetchProduct';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import {useSelector} from 'react-redux';
import {RootState} from '../../../redux/store';
import {useTranslation} from 'react-i18next';
import CustomerModal from '../../../components/Modal/CustomerModal';
import ListCustomerModal from '../../../components/Modal/ListCustomerModal';
import {useGlobalStyles} from '../../../contants/GlobalStyles';
import {useTabManagement} from '../../../hooks/useTabManagement';
import {useCustomerContext} from '../../../contexts/CustomerContext';
import {EmptyTabView} from '../../../components/Order/EmptyTabView';
import {CustomerListHeader} from '../../../components/Order/CustomerListHeader';
import {orderStyles} from './Orders.styles';
import Colors from '../../../contants/Colors';
import { isTablet, screenHeight, useDimensions } from '../../../utils/dimensi';

const Order = () => {
  const {t} = useTranslation();
  const {isTablet} = useDimensions();
  const [modalListCustomer, setModalListCustomer] = useState(false);
  const {customers: listCustomer} = useCustomerContext();
  // const [extraButtonsVisible, setExtraButtonsVisible] = useState<boolean>(false);
  
  const products = useSelector((s: RootState) => s.product.products);
  const {loading} = useFetchProducts();
  const GlobalStyles = useGlobalStyles();

  const {
    tabs,
    selectedCustomer,
    setSelectedCustomer,
    isLoading,
    handleSelectCustomer: baseHandleSelectCustomer,
    removeTab,
    removeTabAfterSuccess,
    tabName,
    setTabName,
    tabPhone,
    setTabPhone,
    tabAddress,
    setTabAddress,
    modalOpenAddCustomer,
    setModalOpenAddCustomer,
    modalOpenEditCustomer,
    setModalOpenEditCustomer,
    customerModalInitialMode,
    addCustomer,
    addCustomerDirectly,
    addCustomerFromExisting,
    addWalkIn,
    editCustomer,
    editCustomerDirectly,
    handleEditName,
    isUpgradingWalkIn,
    upgradeWalkInWithNewCustomer,
    upgradeWalkInFromExisting,
    handleOpenAddCustomerModal,
    handleShowAllCustomer,
  } = useTabManagement(t);

  // const handlePlusPress = useCallback(() => {
  //   setExtraButtonsVisible(prev => !prev);
  // }, []);

  const handleSelectCustomer = useCallback(
    (customer: any) => {
      baseHandleSelectCustomer(customer);
      setModalListCustomer(false);
    },
    [baseHandleSelectCustomer],
  );

  if (isLoading) {
    return (
      <View style={GlobalStyles.container}>
        <HeaderScreen title={t('menu.orders')} />
        <View style={orderStyles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={GlobalStyles.container}>
      <HeaderScreen title={t('menu.orders')} />
      {tabs.length > 0 ? (
        
        <>
          {!isTablet && <CustomerListHeader
            tabs={tabs}
            selectedCustomer={selectedCustomer}
            handleSelectCustomer={handleSelectCustomer}
            handleEditName={handleEditName}
            setModalListCustomer={setModalListCustomer}
            handleRemoveCustomer={removeTab}
            handleShowAllCustomer={handleShowAllCustomer}
            handleAddCustomer={handleOpenAddCustomerModal}
            addWalkIn={addWalkIn}
            t={t}
          />}
          <TabOrder
            loading={loading}
            products={products}
            removeTabAfterSuccess={removeTabAfterSuccess}
            tabName={selectedCustomer?.name || ''}
            tabs={tabs}
            tabId={selectedCustomer?.id || tabs[0].id}
            removeTab={removeTab}
            // handlePlusPress={handlePlusPress}
            // extraButtonsVisible={extraButtonsVisible}
            setModalListCustomer={setModalListCustomer}
            setModalAddCustomer={handleOpenAddCustomerModal}
            selectedCustomer={selectedCustomer}
            customerTabs={tabs}
            handleSelectCustomer={handleSelectCustomer}
            handleEditName={handleEditName}
            setCustomerModalListCustomer={setModalListCustomer}
            handleRemoveCustomer={removeTab}
            addWalkIn={addWalkIn}
            handleShowAllCustomer={handleShowAllCustomer}
            allCustomers={listCustomer}
            addCustomerDirectly={addCustomerDirectly}
            addCustomerFromExisting={addCustomerFromExisting}
            editCustomerDirectly={editCustomerDirectly}
            setTabName={setTabName}
            setTabPhone={setTabPhone}
            setTabAddress={setTabAddress}
          />
        </>
      ) : (
        <EmptyTabView
          setModalOpenAddCustomer={setModalOpenAddCustomer}
          // label={t('global.noCustomerFound')}
          isLoading={true}
        />
      )}
      <ListCustomerModal
        modalVisible={modalListCustomer}
        setModalVisible={setModalListCustomer}
        tabs={tabs}
        removeTab={removeTab}
        handleSelectCustomer={handleSelectCustomer}
      />
      <CustomerModal
        modalOpen={modalOpenAddCustomer}
        setModalOpen={setModalOpenAddCustomer}
        tabName={tabName}
        setTabName={setTabName}
        setTabPhone={setTabPhone}
        setTabAddress={setTabAddress}
        handleAction={isUpgradingWalkIn.current ? upgradeWalkInWithNewCustomer : customerModalInitialMode === "existing" ? undefined : addCustomer}
        // handleAction={isUpgradingWalkIn.current ? upgradeWalkInWithNewCustomer : addCustomer}
        actionLabel={t('orders.add')}
        title={customerModalInitialMode === "existing" ?  "Cari Pelanggan" : 'Tambah Pelanggan'}
        onSelectExisting={isUpgradingWalkIn.current ? upgradeWalkInFromExisting : customerModalInitialMode === "existing" ? addCustomerFromExisting : undefined}
        onWalkIn={isUpgradingWalkIn.current ? undefined : customerModalInitialMode === "existing" ? undefined : addWalkIn}
        initialMode={customerModalInitialMode}
      />
      <CustomerModal
        modalOpen={modalOpenEditCustomer}
        setModalOpen={setModalOpenEditCustomer}
        tabName={tabName}
        setTabName={setTabName}
        setTabPhone={setTabPhone}
        setTabAddress={setTabAddress}
        handleAction={editCustomer}
        actionLabel={t('orders.EditCustomer')}
        title={t('orders.EditCustomer')}
      />
    </View>
  );
};

export default Order;
