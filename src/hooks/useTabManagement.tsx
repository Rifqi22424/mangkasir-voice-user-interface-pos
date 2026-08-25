import {useState, useEffect, useCallback, useRef} from 'react';
import {Alert, ToastAndroid} from 'react-native';
import {useDispatch, useSelector} from 'react-redux';
import {RootState} from '../redux/store';
import {setTabs} from '../redux/tabsSlice';
import {useReduxCart} from '../redux/useReduxCart';
import TabService from '../services/TabService';
import {CustomerInterface} from '../components/SelectCustomer/SelectCustomer';
import {
  CustomerInterface as ApiCustomerInterface,
  createCustomer,
} from '../services/customerService/CustomerService';
import { updateCustomer } from '../services/customerService/CustomerService';
import {useStoreId} from '../contexts/StoreIdContext';
import {useCustomerContext} from '../contexts/CustomerContext';
import {useOfflineMode} from '../contexts/OfflineMode';

export const useTabManagement = (t: any) => {
  const dispatch = useDispatch();
  const {setCart} = useReduxCart();
  const tabs = useSelector((state: RootState) => state.tabs.tabs);
  const {storeId} = useStoreId();
  const {refetch: refetchCustomers} = useCustomerContext();
  const {isOfflineMode} = useOfflineMode();

  // Tab navigation state
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerInterface | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const processedTabIds = useRef(new Set());

  // Customer form state
  const [tabName, setTabName] = useState<string>('');
  const [tabPhone, setTabPhone] = useState<string>('');
  const [tabAddress, setTabAddress] = useState<string>('');
  const [modalOpenAddCustomer, setModalOpenAddCustomer] = useState(false);
  const [modalOpenEditCustomer, setModalOpenEditCustomer] = useState(false);
  const [customerModalInitialMode, setCustomerModalInitialMode] = useState<
    'walkin' | 'new' | 'existing'
  >('new');
  // When true, the add-customer modal is upgrading a walk-in tab (not creating a new tab)
  const isUpgradingWalkIn = useRef(false);
  const upgradingTabId = useRef<number | null>(null);

  const fetchTabs = useCallback(async () => {
    try {
      const tabsFromStorage = await TabService.getTabs();
      const normalizedTabs = tabsFromStorage.map(tab => ({
        ...tab,
        customer: tab.customer || {
          id: tab.id,
          name: tab.name,
          address: null,
          phone: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deleted: false,
          createdBy: 'user',
          updatedBy: 'user',
        },
      }));
      dispatch(setTabs(normalizedTabs));
      setSelectedCustomer(normalizedTabs[0] || null);
    } catch (error) {
      console.error('Error fetching tabs:', error);
      const defaultTab = {
        id: 1,
        name: t('orders.walkIn'),
        customer: {
          id: 1,
          name: t('orders.walkIn'),
          address: null,
          phone: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deleted: false,
          createdBy: 'system',
          updatedBy: 'system',
        },
      };
      dispatch(setTabs([defaultTab]));
      setSelectedCustomer(defaultTab);
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, t]);

  useEffect(() => {
    fetchTabs();
  }, [fetchTabs]);

  useEffect(() => {
    if (tabs.length > 0) {
      const isSelectedCustomerInTabs = tabs.some(
        tab => tab.id === selectedCustomer?.id,
      );
      if (!isSelectedCustomerInTabs) {
        setSelectedCustomer(tabs[0] || null);
      }
    }
  }, [tabs, selectedCustomer]);

  useEffect(() => {
    if (!selectedCustomer && tabs.length > 0) {
      setSelectedCustomer(tabs[0]);
    }
  }, [selectedCustomer, tabs]);

  // ─── Tab navigation ───────────────────────────────────────────────────────────

  const handleSelectCustomer = useCallback(
    (customer: any) => {
      const normalizedCustomer = TabService.normalizeCustomerData(customer);
      setSelectedCustomer(normalizedCustomer);
      setCart(prevCart =>
        prevCart.map(item => ({...item, customerId: normalizedCustomer.id})),
      );
    },
    [setCart],
  );

  // const removeTab = useCallback(
  //   async (id: number) => {
  //     Alert.alert(t('global.confirm'), t('global.confirmDelete'), [
  //       {text: t('global.cancel'), style: 'cancel'},
  //       {
  //         text: t('global.confirm'),
  //         onPress: async () => {
  //           try {
  //             let updatedTabs = await TabService.removeTab(id, tabs);
  //             await TabService.removeCartData(id);
  //             setCart(prevCart =>
  //               prevCart.filter(cartItem => cartItem.tabId !== id),
  //             );
  //             const removedTabIndex = tabs.findIndex(tab => tab.id === id);
  //             let newSelectedCustomer =
  //               updatedTabs[removedTabIndex - 1] || updatedTabs[0] || null;
  //             setSelectedCustomer(newSelectedCustomer);
  //             dispatch(setTabs(updatedTabs));
  //           } catch (error) {
  //             console.error('Error removing tab:', error);
  //             Alert.alert(
  //               t('global.error'),
  //               error instanceof Error
  //                 ? error.message
  //                 : t('orders.failedToRemoveCustomer'),
  //             );
  //           }
  //         },
  //       },
  //     ]);
  //   },
  //   [dispatch, setCart, tabs, t],
  // );

  const removeTab = useCallback(
    async (id: number) => {
      try {
        const updatedTabs = await TabService.removeTab(id, tabs);
        await TabService.removeCartData(id);
        setCart(prevCart =>
          prevCart.filter(cartItem => cartItem.tabId !== id),
        );
        const removedTabIndex = tabs.findIndex(tab => tab.id === id);
        const newSelectedCustomer =
          updatedTabs[removedTabIndex - 1] || updatedTabs[0] || null;
        setSelectedCustomer(newSelectedCustomer);
        dispatch(setTabs(updatedTabs));
      } catch (error) {
        console.error('Error removing tab:', error);
        Alert.alert(
          t('global.error'),
          error instanceof Error
            ? error.message
            : t('orders.failedToRemoveCustomer'),
        );
      }
    },
    [dispatch, setCart, tabs, t],
  );

  const removeTabAfterSuccess = useCallback(
    async (id: number) => {
      if (processedTabIds.current.has(id)) {
        return;
      }
      try {
        let updatedTabs = await TabService.removeTab(id, tabs);
        await TabService.removeCartData(id);
        const removedTabIndex = tabs.findIndex(tab => tab.id === id);
        let newSelectedCustomer =
          updatedTabs[removedTabIndex - 1] || updatedTabs[0] || null;
        
        // if (updatedTabs.length === 0) {
        //   const defaultTab = buildWalkInTab([]);
        //   updatedTabs = await TabService.saveTabs([defaultTab]);
        //   newSelectedCustomer = defaultTab;
        // }
        
        setCart(prevCart => prevCart.filter(cartItem => cartItem.tabId !== id));
        dispatch(setTabs(updatedTabs));
        setSelectedCustomer(newSelectedCustomer);
        processedTabIds.current.add(id);
      } catch (error) {
        console.error('Error removing tab after success:', error);
        if (
          error instanceof Error &&
          error.message?.includes(t('global.lastCustomers'))
        ) {
          console.log('Prevented removal of last customer');
        }
      }
    },
    [dispatch, setCart, tabs, t],
  );

  // ─── Customer CRUD ────────────────────────────────────────────────────────────

  /** Upgrade walk-in tab → real customer using a new name (create on server if online) */
  const upgradeWalkInWithNewCustomer = useCallback(async () => {
    const tabId = upgradingTabId.current;
    if (tabId === null || !tabName.trim()) return;
    try {
      let serverId: number | null = null;
      if (!isOfflineMode) {
        try {
          const created = await createCustomer({
            name: tabName.trim(),
            phone: tabPhone.trim() || undefined,
            address: tabAddress.trim() || undefined,
            storeId: storeId!,
          });
          serverId = created?.id ?? null;
          refetchCustomers();
        } catch {
          // continue with local id
        }
      }
      const customerData = {
        id: serverId ?? tabId,
        name: tabName.trim(),
        address: tabAddress.trim() || null,
        phone: tabPhone.trim() || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deleted: false,
        createdBy: 'user' as const,
        updatedBy: 'user' as const,
      };
      const updatedTabs = await TabService.upgradeTab(tabId, customerData, tabs);
      const updatedTab = updatedTabs.find(t => t.id === tabId)!;
      dispatch(setTabs(updatedTabs));
      setSelectedCustomer(updatedTab);
      setTabName('');
      setTabPhone('');
      setTabAddress('');
      isUpgradingWalkIn.current = false;
      upgradingTabId.current = null;
      setModalOpenAddCustomer(false);
      ToastAndroid.show(t('orders.customerAdded'), ToastAndroid.SHORT);
    } catch (error) {
      console.error('Error upgrading walk-in:', error);
      Alert.alert(t('global.error'), t('orders.failedToAddCustomer'));
    }
  }, [tabName, tabPhone, tabAddress, tabs, dispatch, t, storeId, refetchCustomers, isOfflineMode]);

  /** Upgrade walk-in tab → attach to an existing customer */
  const upgradeWalkInFromExisting = useCallback(
    async (customer: ApiCustomerInterface) => {
      const tabId = upgradingTabId.current;
      if (tabId === null) return;
      try {
        const customerData = {
          id: customer.id,
          name: customer.name,
          address: customer.address || null,
          phone: customer.phone || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deleted: false,
          createdBy: 'user' as const,
          updatedBy: 'user' as const,
        };
        const updatedTabs = await TabService.upgradeTab(tabId, customerData, tabs);
        const updatedTab = updatedTabs.find(t => t.id === tabId)!;
        dispatch(setTabs(updatedTabs));
        setSelectedCustomer(updatedTab);
        isUpgradingWalkIn.current = false;
        upgradingTabId.current = null;
        setModalOpenAddCustomer(false);
        ToastAndroid.show(t('orders.customerAdded'), ToastAndroid.SHORT);
      } catch (error) {
        console.error('Error upgrading walk-in from existing:', error);
        Alert.alert(t('global.error'), t('orders.failedToAddCustomer'));
      }
    },
    [tabs, dispatch, t],
  );

  /** Buka modal Add Customer dengan form kosong (bukan upgrade walk-in, bukan edit) */
  const openAddCustomerModal = useCallback((mode?: 'walkin' | 'new' | 'existing') => {
    setCustomerModalInitialMode(mode ?? 'new');
    isUpgradingWalkIn.current = false;
    upgradingTabId.current = null;
    setTabName('');
    setTabPhone('');
    setTabAddress('');
    setModalOpenAddCustomer(true);
  }, []);

  const openUpgradeCustomerModal = useCallback((mode?: 'walkin' | 'new' | 'existing', tab?: any) => {
    setCustomerModalInitialMode(mode ?? 'new');
    isUpgradingWalkIn.current = true;
    upgradingTabId.current = tab.id;
    // setTabName('');
    setTabPhone('');
    setTabAddress('');
    setModalOpenAddCustomer(true);
  }, []);

  const handleOpenAddCustomerModal = useCallback(() => {
    openAddCustomerModal('new');
  }, [openAddCustomerModal]);

  const handleUpgradeCustomerModal = useCallback((tab: any) => {
    openUpgradeCustomerModal('new', tab);
  }, [openUpgradeCustomerModal]);

  const handleShowAllCustomer = useCallback(() => {
    openAddCustomerModal('existing');
  }, [openAddCustomerModal]);

  /** Buat tab pelanggan baru & simpan ke server (skip jika offline) */
  const addCustomer = useCallback(async () => {
    try {
      if (!tabName.trim()) {
        return;
      }
      if (tabs.length >= 20) {
        Alert.alert(t('global.warning'), t('orders.maxCustomersReached'));
        return;
      }
      // const isDuplicate = tabs.some(
      //   tab => tab.name.toLowerCase() === tabName.trim().toLowerCase(),
      // );
      // if (isDuplicate) {
      //   Alert.alert(t('global.warning'), t('orders.customerNameExists'));
      //   return;
      // }

      let serverId: number | null = null;
      if (!isOfflineMode) {
        try {
          const created = await createCustomer({
            name: tabName.trim(),
            phone: tabPhone.trim() || undefined,
            address: tabAddress.trim() || undefined,
            storeId: storeId!,
          });
          serverId = created?.id ?? null;
          refetchCustomers();
        } catch {
          // Server save failed — lanjut dengan tab lokal
        }
      }

      const newTabId = TabService.generateUniqueTabId(tabs);
      const newTab = {
        id: newTabId,
        name: tabName.trim(),
        customer: {
          id: serverId ?? newTabId,
          name: tabName.trim(),
          address: tabAddress.trim() || null,
          phone: tabPhone.trim() || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deleted: false,
          createdBy: 'user',
          updatedBy: 'user',
        },
      };
      const updatedTabs = await TabService.addTab(newTab, tabs);
      dispatch(setTabs(updatedTabs));
      setSelectedCustomer(newTab);
      setTabName('');
      setTabPhone('');
      setTabAddress('');
      setModalOpenAddCustomer(false);
      ToastAndroid.show(t('orders.customerAdded'), ToastAndroid.SHORT);
    } catch (error) {
      console.error('❌ Error adding customer:', error);
      Alert.alert(t('global.error'), t('orders.failedToAddCustomer'));
    }
  }, [tabName, tabPhone, tabAddress, tabs, dispatch, t, storeId, refetchCustomers, isOfflineMode]);

    const buildWalkInTab = useCallback((existingTabs: typeof tabs) => {
  let counter = existingTabs.filter(tab => tab.customer?.type === 'walkin').length;
  let walkInName: string;
    do {
    walkInName = counter === 0 ? t('orders.walkIn') : `${t('orders.walkIn')} ${counter + 1}`;      
    counter++;
    } while (existingTabs.some(tab => tab.name === walkInName));

    const newTabId = TabService.generateUniqueTabId(existingTabs);
    return {
      id: newTabId,
      name: walkInName,
      customer: {
        id: newTabId,
        name: walkInName,
        type: 'walkin' as const,
        address: null,
        phone: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deleted: false,
        createdBy: 'walkin',
        updatedBy: 'walkin',
      },
    };
  }, [t]);

    useEffect(() => {
    if (isLoading || tabs.length > 0) return;

    const defaultTab = buildWalkInTab([]);
    TabService.saveTabs([defaultTab]).then(saved => {
      dispatch(setTabs(saved));
      setSelectedCustomer(defaultTab);
    });
  },[tabs, isLoading, buildWalkInTab, dispatch])

  /** Buat tab tamu (walk-in) tanpa data pelanggan & tanpa push ke server */
  const addWalkIn = useCallback(async () => {
  try {
    const newTab = buildWalkInTab(tabs);
    const updatedTabs = await TabService.addTab(newTab, tabs);
    dispatch(setTabs(updatedTabs));
    setSelectedCustomer(newTab);
    setModalOpenAddCustomer(false);
    ToastAndroid.show(t('orders.fastGuestAdded'), ToastAndroid.SHORT);
  } catch (error) {
    console.error('Error adding walk-in:', error);
    Alert.alert(t('global.error'), t('orders.failedToAddCustomer'));
  }
}, [tabs, dispatch, t, buildWalkInTab]);

const addCustomerDirectly = useCallback(async (name: string, phone: string = '', address: string = '') => {
  try {
    if (!name.trim()) return;
    if (tabs.length >= 20) {
      Alert.alert(t('global.warning'), t('orders.maxCustomersReached'));
      return;
    }

    let serverId: number | null = null;
    if (!isOfflineMode) {
      try {
        const created = await createCustomer({
          name: name.trim(),
          phone: phone.trim() || undefined,
          address: address.trim() || undefined,
          storeId: storeId!,
        });
        serverId = created?.id ?? null;
        refetchCustomers();
      } catch {
        // ignore server save failure
      }
    }

    const newTabId = TabService.generateUniqueTabId(tabs);
    const newTab = {
      id: newTabId,
      name: name.trim(),
      customer: {
        id: serverId ?? newTabId,
        name: name.trim(),
        address: address.trim() || null,
        phone: phone.trim() || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deleted: false,
        createdBy: 'user',
        updatedBy: 'user',
      },
    };
    const updatedTabs = await TabService.addTab(newTab, tabs);
    dispatch(setTabs(updatedTabs));
    setSelectedCustomer(newTab);
    ToastAndroid.show(t('orders.customerAdded'), ToastAndroid.SHORT);
  } catch (error) {
    console.error('Error adding customer directly:', error);
    Alert.alert(t('global.error'), t('orders.failedToAddCustomer'));
  }
}, [tabs, dispatch, t, storeId, refetchCustomers, isOfflineMode]);


  /** Tambah tab dari pelanggan yang sudah ada di daftar */
  const addCustomerFromExisting = useCallback(
    async (customer: ApiCustomerInterface) => {
      try {
        if (tabs.length >= 20) {
          Alert.alert(t('global.warning'), t('orders.maxCustomersReached'));
          return;
        }
        // const isDuplicate = tabs.some(
        //   tab => tab.name.toLowerCase() === customer.name.toLowerCase(),
        // );
        // if (isDuplicate) {
        //   Alert.alert(t('global.warning'), t('orders.customerNameExists'));
        //   return;
        // }
        const newTabId = TabService.generateUniqueTabId(tabs);
        const newTab = {
          id: newTabId,
          name: customer.name,
          customer: {
            id: customer.id,
            name: customer.name,
            address: customer.address || null,
            phone: customer.phone || null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            deleted: false,
            createdBy: 'user',
            updatedBy: 'user',
          },
        };
        const updatedTabs = await TabService.addTab(newTab, tabs);
        dispatch(setTabs(updatedTabs));
        setSelectedCustomer(newTab);
        setModalOpenAddCustomer(false);
        ToastAndroid.show(t('orders.customerAdded'), ToastAndroid.SHORT);
      } catch (error) {
        console.error('Error adding existing customer:', error);
        Alert.alert(t('global.error'), t('orders.failedToAddCustomer'));
      }
    },
    [tabs, dispatch, t],
  );

  /** Buka modal edit dan isi form dengan data tab aktif.
   *  - Walk-in → buka modal Add Customer (upgrade mode: keep tabId, replace customer)
   *  - Customer → buka modal Edit Customer dengan nama, telepon, dan alamat pra-isi
   */
  const handleEditName = useCallback(
    (tab: any) => {
      const isWalkIn =
        tab.customer?.createdBy === 'walkin' ||
        tab.customer?.type === 'walkin';
      setTabName(tab.name || '');
      if (isWalkIn) {
        isUpgradingWalkIn.current = true;
        upgradingTabId.current = tab.id;
        setTabPhone('');
        setTabAddress('');
        handleUpgradeCustomerModal(tab);
      } else {
        isUpgradingWalkIn.current = false;
        upgradingTabId.current = null;
        setTabPhone(tab.customer?.phone || '');
        setTabAddress(tab.customer?.address || '');
        setModalOpenEditCustomer(true);
      }
    },
    [],
  );

  /** Simpan perubahan nama tab yang sedang diedit */
  const editCustomer = useCallback(async () => {
    try {
      if (selectedCustomer) {
        // Hanya pelanggan yang dibuat user (bukan walk-in / sistem) yang dikirim ke server
        const createdBy = selectedCustomer.customer?.createdBy;
        const shouldUpdateServer =
          createdBy === 'user' && !isOfflineMode;

        if (shouldUpdateServer) {
          try {
            await updateCustomer({
              id: selectedCustomer.customer?.id || selectedCustomer.id,
              name: tabName,
              phone: tabPhone.trim() || undefined,
              address: tabAddress.trim() || undefined,
              storeId: storeId!,
            });
            refetchCustomers();
          } catch (err) {
            console.warn('Failed to update customer on server, continuing with local update', err);
          }
        }

        const updatedTabs = await TabService.updateTab(
          selectedCustomer.id,
          tabName,
          tabs,
        );
        const updatedSelectedCustomer = {
          ...selectedCustomer,
          name: tabName,
          customer: {
            id: selectedCustomer.customer?.id || selectedCustomer.id,
            name: tabName,
            address: tabAddress.trim() || selectedCustomer.customer?.address || null,
            phone: tabPhone.trim() || selectedCustomer.customer?.phone || null,
            createdAt: selectedCustomer.customer?.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            deleted: selectedCustomer.customer?.deleted || false,
            createdBy: createdBy || 'user',
            updatedBy: 'user',
            store: selectedCustomer.customer?.store,
          },
        };
        setSelectedCustomer(updatedSelectedCustomer);
        dispatch(setTabs(updatedTabs));
        setModalOpenEditCustomer(false);
        ToastAndroid.show(t('orders.customerEdited'), ToastAndroid.SHORT);
      }
    } catch (error) {
      console.error('Error editing customer:', error);
      Alert.alert(t('global.error'), t('orders.failedToEditCustomer'));
    }
  }, [selectedCustomer, tabName, tabs, dispatch, t, isOfflineMode, storeId, refetchCustomers]);

  const editCustomerDirectly = useCallback(async (tabId: number, name: string, phone?: string, address?: string) => {
    try {
      const tab = tabs.find(t => t.id === tabId);
      if (!tab) return;

      const isWalkIn =
        tab.customer?.createdBy === 'walkin' ||
        tab.customer?.type === 'walkin';

      const newName = name || tab.name || '';
      const newPhone = phone !== undefined ? phone : (tab.customer?.phone || '');
      const newAddress = address !== undefined ? address : (tab.customer?.address || '');

      if (isWalkIn) {
        let serverId: number | null = null;
        if (!isOfflineMode) {
          try {
            const created = await createCustomer({
              name: newName.trim(),
              phone: newPhone.trim() || undefined,
              address: newAddress.trim() || undefined,
              storeId: storeId!,
            });
            serverId = created?.id ?? null;
            refetchCustomers();
          } catch {
            // continue with local id
          }
        }
        const customerData = {
          id: serverId ?? tabId,
          name: newName.trim(),
          address: newAddress.trim() || null,
          phone: newPhone.trim() || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deleted: false,
          createdBy: 'user' as const,
          updatedBy: 'user' as const,
        };
        const updatedTabs = await TabService.upgradeTab(tabId, customerData, tabs);
        const updatedTab = updatedTabs.find(t => t.id === tabId)!;
        dispatch(setTabs(updatedTabs));
        if (selectedCustomer && selectedCustomer.id === tabId) {
          setSelectedCustomer(updatedTab);
        }
        ToastAndroid.show(t('orders.customerAdded'), ToastAndroid.SHORT);
      } else {
        const createdBy = tab.customer?.createdBy;
        const shouldUpdateServer = createdBy === 'user' && !isOfflineMode;

        if (shouldUpdateServer) {
          try {
            await updateCustomer({
              id: tab.customer?.id || tab.id,
              name: newName,
              phone: newPhone.trim() || undefined,
              address: newAddress.trim() || undefined,
              storeId: storeId!,
            });
            refetchCustomers();
          } catch (err) {
            console.warn('Failed to update customer on server, continuing with local update', err);
          }
        }

        const updatedTabs = await TabService.updateTab(
          tab.id,
          newName,
          tabs,
        );
        
        if (selectedCustomer && selectedCustomer.id === tabId) {
          const updatedSelectedCustomer = {
            ...selectedCustomer,
            name: newName,
            customer: {
              id: selectedCustomer.customer?.id || selectedCustomer.id,
              name: newName,
              address: newAddress.trim() || null,
              phone: newPhone.trim() || null,
              createdAt: selectedCustomer.customer?.createdAt || new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              deleted: selectedCustomer.customer?.deleted || false,
              createdBy: createdBy || 'user',
              updatedBy: 'user',
              store: selectedCustomer.customer?.store,
            },
          };
          setSelectedCustomer(updatedSelectedCustomer);
        }
        dispatch(setTabs(updatedTabs));
        ToastAndroid.show(t('orders.customerEdited'), ToastAndroid.SHORT);
      }
    } catch (error) {
      console.error('Error editing/upgrading customer directly:', error);
      Alert.alert(t('global.error'), t('orders.failedToEditCustomer'));
    }
  }, [tabs, dispatch, t, isOfflineMode, storeId, refetchCustomers, selectedCustomer]);

  return {
    // Tab navigation
    tabs,
    selectedCustomer,
    setSelectedCustomer,
    isLoading,
    handleSelectCustomer,
    removeTab,
    removeTabAfterSuccess,
    // Customer form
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
    // Customer actions
    addCustomer,
    addCustomerDirectly,
    addWalkIn,
    addCustomerFromExisting,
    editCustomer,
    editCustomerDirectly,
    handleEditName,
    isUpgradingWalkIn,
    upgradeWalkInWithNewCustomer,
    upgradeWalkInFromExisting,
    openAddCustomerModal,
    handleOpenAddCustomerModal,
    handleShowAllCustomer,
  };
};
