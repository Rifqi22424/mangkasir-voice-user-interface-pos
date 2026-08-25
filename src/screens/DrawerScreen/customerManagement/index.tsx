import {StyleSheet, View} from 'react-native';
import React, {useState} from 'react';
import {GlobalStyles, useGlobalStyles} from '../../../contants/GlobalStyles';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import {useTranslation} from 'react-i18next';
import ButtonIcon from '../../../components/element/Button/ButtonIcon';
import Plus from '../../../assets/svg/Plus';
import Colors from '../../../contants/Colors';
import {useCustomer} from '../../../hooks/useCustomer';
import {CustomerInterface} from '../../../services/customerService/CustomerService';
import {useStoreId} from '../../../contexts/StoreIdContext';
import CustomerListSection from './component/CustomerListSection';
import CustomerFormModal from './component/CustomerFormModal';

const CustomerManagement = () => {
  const {t} = useTranslation();
  const {storeId} = useStoreId();
  const GlobalStyles = useGlobalStyles();

  const {
    customers,
    loading,
    actionLoading,
    addCustomer,
    editCustomer,
    removeCustomer,
    refetch,
  } = useCustomer();

  console.log('CustomerManagement render, customers count:', customers);

  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerInterface | null>(null);

  const handlePressItem = (item: CustomerInterface) => {
    setSelectedCustomer(item);
    setEditModalVisible(true);
  };

  const handleAdd = async (data: {
    name: string;
    phone?: string;
    address?: string;
  }) => {
    if (!storeId) {return;}
    try {
      await addCustomer({...data, storeId});
      setAddModalVisible(false);
    } catch (_) {
      // error always inside hook
    }
  };

  const handleEdit = async (data: {
    name: string;
    phone?: string;
    address?: string;
  }) => {
    if (!selectedCustomer || !storeId) {return;}
    try {
      await editCustomer({...data, id: selectedCustomer.id, storeId});
      setEditModalVisible(false);
      setSelectedCustomer(null);
    } catch (_) {
      // error always inside hook
    }
  };

  const handleDelete = async () => {
    if (!selectedCustomer) {return;}
    try {
      await removeCustomer(selectedCustomer.id);
      setEditModalVisible(false);
      setSelectedCustomer(null);
    } catch (_) {
      // error always inside hook
    }
  };

  return (
    <View style={GlobalStyles.container}>
      <HeaderScreen
        title={t('menu.customerManagement')}
        menuOnly
        // menuOptions={[
        //   {
        //     label: t('customerManagement.manageCustomer'),
        //     route: 'ManageCustomer',
        //   },
        // ]}
      />

      <CustomerListSection
        data={customers}
        refreshing={loading}
        onRefresh={refetch}
        onPressItem={handlePressItem}
      />

      <View style={styles.addButtonContainer}>
        <ButtonIcon
          customStyle={styles.addButton}
          handleButton={() => setAddModalVisible(true)}
          content={<Plus stroke="white" width={14} height={14} />}
          label={t('global.add')}
        />
      </View>

      {/* Add Modal */}
      <CustomerFormModal
        visible={addModalVisible}
        onClose={() => setAddModalVisible(false)}
        onSave={handleAdd}
        loading={actionLoading}
      />

      {/* Edit Modal */}
      <CustomerFormModal
        visible={editModalVisible}
        onClose={() => {
          setEditModalVisible(false);
          setSelectedCustomer(null);
        }}
        onSave={handleEdit}
        onDelete={handleDelete}
        initialData={selectedCustomer}
        loading={actionLoading}
      />
    </View>
  );
};

export default CustomerManagement;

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
});