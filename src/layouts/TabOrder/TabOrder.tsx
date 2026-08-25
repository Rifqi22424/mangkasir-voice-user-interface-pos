import React, {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  memo,
} from 'react';
import {
  View,
  TextInput,
  Button,
  FlatList,
  Text,
  StyleSheet,
  Image,
  Dimensions,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Platform,
  ToastAndroid,
  Alert,
} from 'react-native';
import { Divider, IconButton } from 'react-native-paper';
import { ListProducts } from './products';
import { Product } from '../../types/ProductInterface';
import {
  isTablet,
  useDimensions,
  windowHeight,
  windowWidth,
} from '../../utils/dimensi';
import ProductLayout from '../ProductLayout/ProductLayout';
import ProductItem from '../../components/ProductComponent/ProductItem';
import ModalOrderProduct from '../../components/Modal/ModalOrderProduct';
import Plus from '../../assets/svg/Plus';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../navigation/RootParamList';
import Colors from '../../contants/Colors';
import ButtonIcon from '../../components/element/Button/ButtonIcon';
import DeleteIcon from '../../assets/svg/Delete';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSelector } from 'react-redux';
import { RootState } from '../../redux/store';
import { useReduxCart } from '../../redux/useReduxCart';
import TabletOrder from './TabletOrder';
import { debounce, throttle } from 'lodash';
import { useTranslation } from 'react-i18next';
import { formattedPrice, FormatUSD } from '../../utils/NumberFormat';
import { useCurrency } from '../../contexts/CurrencyContext';
import { useGlobalStyles } from '../../contants/GlobalStyles';
import { CustomerListHeader } from '../../components/Order/CustomerListHeader';
import VoiceFloatingOverlay from '../../components/VoiceFloatingOverlay';
import ManualCommandFloatingOverlay from '../../components/ManualCommandFloatingOverlay';
import { useContinuousVoiceMode } from '../../hooks/useContinuousVoiceMode';
import { useVoiceInteractionDev } from '../../hooks/useVoiceInteractionDev';
import { useVoiceConfirmation } from '../../hooks/useVoiceConfirmation';
import { useVoiceArmedState } from '../../hooks/useVoiceArmedState';
import { type StageMode, type VoiceTestMode, detectVoiceArmCommand } from '../../utils/voiceInteraction';
import type { ParsedVoiceCommand } from '../../utils/parseIntent';
import { applyProductVoiceCommands } from '../../utils/voiceDevProductExecutor';
import { executeCustomerVoiceCommands } from '../../utils/voiceDevCustomerExecutor';
import useSettings from '../../services/Settings/useSettings';
// import { DiscountOption } from '../../utils/parsePaymentMethod';

interface TabOrderProps {
  tabId: number;
  tabName: string;
  removeTab?: (id: number) => void;
  tabs?: { id: number; name: string }[];
  extraButtonsVisible?: boolean;
  handlePlusPress?: () => void;
  setModalListCustomer?: any;
  setModalAddCustomer?: any;
  removeTabAfterSuccess?: (id: number) => void;
  products?: Product[];
  loading: boolean;
  selectedCustomer?: any;

  // customer section
  customerTabs: any[];
  handleSelectCustomer: (customer: any) => void;
  handleEditName: (tab: any) => void;
  handleRemoveCustomer?: (id: number) => void;
  setCustomerModalListCustomer: (visible: boolean) => void;
  addWalkIn?: () => void;
  handleShowAllCustomer: () => void;
  allCustomers?: any[];
  addCustomerDirectly?: (name: string, phone?: string, address?: string) => Promise<void>;
  addCustomerFromExisting?: (customer: any) => Promise<void>;
  editCustomerDirectly?: (tabId: number, name: string, phone?: string, address?: string) => Promise<void>;
  setTabName?: (name: string) => void;
  setTabPhone?: (phone: string) => void;
  setTabAddress?: (address: string) => void;
}

type OrderDetailNavigationProp = StackNavigationProp<
  RootStackParamList,
  'OrderDetail'
>;

//  const {
//     discountData,
//   } = useTaxDiscountSelection();

const MemoizedProductItem = memo(ProductItem);
const MemoizedButtonIcon = memo(ButtonIcon);
const MemoizedTabletOrder = memo(TabletOrder);

const TabOrder: React.FC<TabOrderProps> = ({
  tabId,
  removeTab,
  tabName,
  tabs,
  // extraButtonsVisible,
  setModalListCustomer,
  removeTabAfterSuccess,
  products,
  loading,
  selectedCustomer,
  setModalAddCustomer,
  customerTabs,
  handleSelectCustomer,
  handleEditName,
  handleRemoveCustomer,
  setCustomerModalListCustomer,
  addWalkIn,
  handleShowAllCustomer,
  allCustomers,
  addCustomerDirectly,
  addCustomerFromExisting,
  editCustomerDirectly,
  setTabName,
  setTabPhone,
  setTabAddress,
}) => {
  const viewModeStorageKey = 'product_view_mode';
  const { isTablet } = useDimensions();
  const { cart, setCart } = useReduxCart();
  const { discountValues } = useSettings();
  const discountData = useMemo(() => {
    return discountValues?.map(discount => {
      const percentageText = discount.meta_value ? ` - ${discount.meta_value}%` : '';
      return {
        key: discount?.id?.toString() ?? '',
        value: `${discount.meta_name}${percentageText}`,
      };
    }) || [];
  }, [discountValues]);

  const { currency } = useCurrency();
  const { t } = useTranslation();
  const navigation = useNavigation<OrderDetailNavigationProp>();
  const GlobalStyles = useGlobalStyles();
  const {
    isEnabled: isVoiceModeEnabled,
    isListening: isVoiceListening,
    partialText,
    lastSpeech,
    speechVersion,
    lastError,
    isSpeaking: isVoiceSpeaking,
    toggle: toggleVoiceMode,
    disable: disableVoiceMode,
  } = useContinuousVoiceMode({ locale: 'id-ID' });

  // Optimized state management
  const scrollY = useRef(new Animated.Value(0)).current;
  const [viewMode, setViewMode] = useState<'list' | 'block'>('block');
  const [isFooterVisible, setIsFooterVisible] = useState(true);
  const scrollY2 = useRef(0);
  const [modalOrderOpen, setModalOrderOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState<any>(null);
  const [openCamera, setOpenCamera] = useState(false);
  const [code, setCode] = useState('');
  const [tax, setTax] = useState<any[]>([]);
  const [discount, setDiscount] = useState<any[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [sreachProduct, setSreachProduct] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  // Memoized category data
  const categoriesState = useSelector((state: RootState) => state.category);
  const categories = useMemo(
    () => categoriesState.categories,
    [categoriesState.categories],
  );
  const productNames = useMemo(
    () => (products || []).map(item => item?.name).filter((name): name is string => Boolean(name)),
    [products],
  );
  const customerNames = useMemo(
    () => {
      const names: string[] = [];
      (allCustomers || []).forEach((c: any) => {
        if (c?.name) names.push(c.name);
      });
      (customerTabs || []).forEach((t: any) => {
        if (t?.name && !names.includes(t.name)) names.push(t.name);
      });
      return names;
    },
    [allCustomers, customerTabs],
  );
  const [voiceStageTarget, setVoiceStageTarget] = useState<StageMode | null>(null);
  const [tabletStage, setTabletStage] = useState<StageMode>('main');
  const handleRouteToDetailRef = useRef<any>(null);

  const handleVoiceStageChange = useCallback((nextStage: StageMode) => {
    if (!isTablet) {
      if (nextStage === 'payment_method' || nextStage === 'post_payment') {
        handleRouteToDetailRef.current?.(tabId, nextStage);
      }
    } else {
      setVoiceStageTarget(nextStage);
    }
  }, [isTablet, tabId]);

  const [isManualModeEnabled, setIsManualModeEnabled] = useState(false);
  const [manualSpeech, setManualSpeech] = useState('');
  const [manualSpeechVersion, setManualSpeechVersion] = useState(0);

  // Voice detection is always listening (mic on by default). Saying the wake
  // word ("Mangkasir"/"Mang Kasir"/"Kasir") arms it so speech starts turning
  // into commands; saying "Hentikan"/"Matikan" disarms it again. The mic
  // itself only fully stops via the floating overlay's power button. The
  // armed/disarmed (Aktif/Siaga) state persists across remounts and app
  // restarts, same as the mic's own on/off state.
  const [isVoiceArmed, setIsVoiceArmed] = useVoiceArmedState();
  const armVersionRef = useRef(-1);

  useEffect(() => {
    if (!isVoiceModeEnabled) return;
    if (!lastSpeech || lastSpeech === '...') return;
    if (speechVersion === armVersionRef.current) return;
    armVersionRef.current = speechVersion;

    const armCommand = detectVoiceArmCommand(lastSpeech);
    if (armCommand === 'arm') {
      setIsVoiceArmed(true);
    } else if (armCommand === 'disarm') {
      setIsVoiceArmed(false);
    }
  }, [isVoiceModeEnabled, lastSpeech, speechVersion]);

  // Mic turned fully off (power button) — can't stay armed without a mic.
  useEffect(() => {
    if (!isVoiceModeEnabled) {
      setIsVoiceArmed(false);
    }
  }, [isVoiceModeEnabled]);

  const isInteractionEnabled = isVoiceArmed || isManualModeEnabled;
  const currentTranscript = isManualModeEnabled ? manualSpeech : lastSpeech;
  const currentTranscriptVersion = isManualModeEnabled ? manualSpeechVersion : speechVersion;

  useEffect(() => {
    if (isVoiceArmed) {
      setIsManualModeEnabled(false);
    }
  }, [isVoiceArmed]);

  const handleToggleManualMode = useCallback(() => {
    setIsManualModeEnabled(prev => {
      const next = !prev;
      if (next) {
        setIsVoiceArmed(false);
      }
      return next;
    });
  }, []);

  const handleSubmitManualCommand = useCallback((command: string) => {
    if (!command.trim()) return;
    setManualSpeech(command);
    setManualSpeechVersion(prev => prev + 1);
  }, []);

  console.log("isTablet ", isTablet);

  const {
    activeModule: activeVoiceModule,
    commands: voiceCommands,
    message: voiceMessage,
    interactionTick,
  } = useVoiceInteractionDev({
    isEnabled: isInteractionEnabled,
    transcript: currentTranscript,
    transcriptVersion: currentTranscriptVersion,
    isTabletLayout: isTablet,
    productNames,
    customerNames,
    discountOptions: discountData,
    interactionMode: 'eager',
    initialModule: 'product_selection',
    stageOverride: isTablet ? tabletStage : undefined,
    onStageChange: handleVoiceStageChange,
  });

  const activeVoiceModuleRef = useRef(activeVoiceModule);
  useEffect(() => {
    activeVoiceModuleRef.current = activeVoiceModule;
  }, [activeVoiceModule]);

  const detectedIntent = useMemo(() => {
    if (!voiceCommands || voiceCommands.length === 0) return '';
    return voiceCommands.map(cmd => {
      const slotsStr = cmd.slots && Object.keys(cmd.slots).length > 0
        ? ` (${Object.entries(cmd.slots).map(([k, v]) => `${k}: ${v}`).join(', ')})`
        : '';
      return `${cmd.intent}${slotsStr}`;
    }).join(', ');
  }, [voiceCommands]);

  // Track which interactionTick we've already processed to prevent
  // re-processing when other deps (voiceCommands ref, selectedCustomer, etc.) change.
  const productProcessedTickRef = useRef(0);
  const customerProcessedTickRef = useRef(0);

  useEffect(() => {
    if (!isVoiceArmed && !isManualModeEnabled) {
      productProcessedTickRef.current = 0;
      customerProcessedTickRef.current = 0;
    }
  }, [isVoiceArmed, isManualModeEnabled]);

  useEffect(() => {
    if (!isManualModeEnabled) {
      setManualSpeech('');
    }
  }, [isManualModeEnabled]);

  // Optimized filtered cart with better memoization
  const filteredCart = useMemo(() => {
    if (!selectedCustomer?.id) return [];
    return cart.filter(cartItem => cartItem.tabId === selectedCustomer.id);
  }, [cart, selectedCustomer?.id]);

  // Memoized calculations
  const totalPrice = useMemo(() => {
    return filteredCart.reduce(
      (total, cartItem) => total + cartItem.item.price * cartItem.quantity,
      0,
    );
  }, [filteredCart]);

  const handleRemoveCart = useCallback((product: Product) => {
    setCart(prevCart => {
      return prevCart.filter(cartItem => {
        if (cartItem.tabId !== tabId){
          return true;
        }

        const isSameProduct = cartItem.item.guid === product.guid || cartItem.item.id === product.id;

        return !isSameProduct;

      })
    })
    
  },[setCart, tabId])

  const totalItems = useMemo(() => {
    return filteredCart.reduce(
      (total, cartItem) => total + cartItem.quantity,
      0,
    );
  }, [filteredCart]);

  // delete_product is destructive — confirm with "iya"/"ga" before applying it.
  const { requestConfirmation: requestDeleteProductConfirmation } = useVoiceConfirmation<ParsedVoiceCommand>({
    transcript: currentTranscript,
    transcriptVersion: currentTranscriptVersion,
    onConfirm: (_kind, command) => {
      setCart(prevCart =>
        applyProductVoiceCommands({
          prevCart,
          commands: [command],
          products: products || [],
          tabId,
        }),
      );
    },
    onCancel: () => {
      ToastAndroid.show('Hapus produk dibatalkan', ToastAndroid.SHORT);
    },
  });

  useEffect(() => {
    if (!isVoiceArmed && !isManualModeEnabled) return;
    if (activeVoiceModule !== 'product_selection') return;
    if (voiceCommands.length === 0) return;
    if (!products || products.length === 0) return;
    if (interactionTick <= productProcessedTickRef.current) return;
    productProcessedTickRef.current = interactionTick;

    const deleteCommand = voiceCommands.find(command => command.intent === 'delete_product');
    const otherCommands = voiceCommands.filter(command => command.intent !== 'delete_product');

    if (deleteCommand) {
      const productLabel =
        typeof deleteCommand.slots?.product_name === 'string' ? deleteCommand.slots.product_name : 'produk ini';
      ToastAndroid.show(`Konfirmasi hapus "${productLabel}"? Bilang "iya" atau "ga"`, ToastAndroid.LONG);
      requestDeleteProductConfirmation('delete_product', deleteCommand);
    }

    if (otherCommands.length === 0) return;

    setCart(prevCart => {
      return applyProductVoiceCommands({
        prevCart,
        commands: otherCommands,
        products,
        tabId,
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactionTick]);

  useEffect(() => {
    if (!isVoiceArmed && !isManualModeEnabled) return;
    if (activeVoiceModule !== 'customer_selection') return;
    if (voiceCommands.length === 0) return;
    if (interactionTick <= customerProcessedTickRef.current) return;
    customerProcessedTickRef.current = interactionTick;

    executeCustomerVoiceCommands(voiceCommands, {
      tabs: customerTabs,
      allCustomers,
      selectedCustomer,
      handleSelectCustomer,
      handleEditName,
      removeTab,
      addWalkIn,
      openAddCustomer: setModalAddCustomer,
      showAllCustomer: handleShowAllCustomer,
      addCustomerDirectly,
      addCustomerFromExisting,
      editCustomerDirectly,
      setTabName,
      setTabPhone,
      setTabAddress,
      onCustomerNotFound: (name: string) => {
        if (Platform.OS === 'android') {
          ToastAndroid.show(
            t('orders.noCustomerFound') + `: ${name}`,
            ToastAndroid.SHORT,
          );
        } else {
          Alert.alert(
            t('global.warning'),
            t('orders.noCustomerFound') + `: ${name}`,
          );
        }
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactionTick]);

  const loadCart = useCallback(async () => {
    try {
      const cartData = await AsyncStorage.getItem(`cart-${tabId}`);
      if (cartData !== null) {
        const parsedCart = JSON.parse(cartData);
        setCart(parsedCart);
      }
    } catch (error) {
      console.error('Failed to load cart data', error);
    }
  }, [tabId, setCart]);

  const saveCart = useMemo(
    () =>
      debounce(async (currentCart: any[]) => {
        try {
          await AsyncStorage.setItem(
            `cart-${tabId}`,
            JSON.stringify(currentCart),
          );
        } catch (error) {
          console.error('Failed to save cart data', error);
        }
      }, 500),
    [tabId],
  );

  const scrollTimeoutRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadViewMode = async () => {
      try {
        const stored = await AsyncStorage.getItem(viewModeStorageKey);
        if (mounted && (stored === 'list' || stored === 'block')) {
          setViewMode(stored);
        }
      } catch (error) {
        console.warn('Failed to load view mode preference', error);
      }
    };
    loadViewMode();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const saveViewMode = async () => {
      try {
        await AsyncStorage.setItem(viewModeStorageKey, viewMode);
      } catch (error) {
        console.warn('Failed to save view mode preference', error);
      }
    };
    saveViewMode();
  }, [viewMode]);

  const handleScrollSafe = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      try {
        if (!event || !event.nativeEvent) {
          return;
        }

        const { contentOffset } = event.nativeEvent;

        if (!contentOffset || typeof contentOffset.y !== 'number') {
          return;
        }

        const currentScrollY = contentOffset.y;
        const isScrollingUp = currentScrollY < scrollY2.current;

        if (scrollTimeoutRef.current) {
          clearTimeout(scrollTimeoutRef.current);
        }

        scrollTimeoutRef.current = setTimeout(() => {
          setIsFooterVisible(isScrollingUp || currentScrollY <= 0);
        }, 16);

        scrollY2.current = currentScrollY;
      } catch (error) {
        // Silently handle scroll errors
      }
    },
    [],
  );

  const handleAddToCart = useCallback(
    (item: Product) => {
      setCart(prevCart => {
        const updatedCart = [...prevCart];
        const itemIndex = updatedCart.findIndex(
          cartItem =>
            cartItem.item.guid === item.guid && cartItem.tabId === tabId,
        );

        if (itemIndex > -1) {
          updatedCart[itemIndex] = {
            ...updatedCart[itemIndex],
            quantity: updatedCart[itemIndex].quantity + 1,
          };
        } else {
          updatedCart.push({ item, quantity: 1, tabId });
        }

        saveCart(updatedCart);
        return updatedCart;
      });
    },
    [tabId, saveCart, setCart],
  );

  const handleRouteToDetail = useCallback(
    (id: string | number, voiceModuleOverride?: 'payment_method' | 'post_payment') => {
      const tab = tabs?.find(tab => tab.id === id);
      const tabName = tab ? tab.name : '';
      const transactionId = Date.now().toString();

      navigation.navigate('OrderDetail', {
        id: id,
        transactionId: transactionId,
        cart: '[]',
        cartItems: filteredCart,
        tabName: tabName,
        tax: tax[0]?.percentage,
        discount: discount[0]?.percentage,
        voiceEnabled: isVoiceArmed,
        voiceInitialModule: voiceModuleOverride || (
          activeVoiceModuleRef.current === 'payment_method' || activeVoiceModuleRef.current === 'post_payment'
            ? activeVoiceModuleRef.current
            : 'payment_method'
        ),
      });
    },
    [discount, filteredCart, isVoiceArmed, navigation, tabs, tax],
  );

  handleRouteToDetailRef.current = handleRouteToDetail;

  const handleUpdateQuantity = useCallback(
    (product: Product, newQuantity: number) => {
      setCart(prevCart =>
        prevCart.reduce(
          (acc, cartItem) => {
            if (cartItem.tabId === tabId && cartItem.item.guid === product.guid) {
              if (newQuantity > 0) {
                acc.push({ ...cartItem, quantity: newQuantity });
              }
            } else {
              acc.push(cartItem);
            }
            return acc;
          },
          [] as typeof prevCart,
        ),
      );
    },
    [setCart, tabId],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: Product; index?: number }) => (
      <MemoizedProductItem
        key={`${item.guid}-${index || 0}`}
        viewMode={viewMode}
        cart={cart}
        product={item}
        addToCart={handleAddToCart}
        setModalOrderOpen={setModalOrderOpen}
        setCurrentItem={setCurrentItem}
        showQty
        tabId={tabId}
        onRemoveCart={handleRemoveCart}
        onQuantityChange={handleUpdateQuantity}
      />
    ),
    [viewMode, cart, handleAddToCart, tabId, handleRemoveCart, handleUpdateQuantity],
  );

  const checkChartIfQuantityNull = useCallback(() => {
    if (
      currentItem &&
      filteredCart.find(cartItem => cartItem.item.id === currentItem.id)
        ?.quantity === 0
    ) {
      setCart(prevCart => {
        const updatedCart = prevCart.filter(
          cartItem => cartItem.item.id !== currentItem.id,
        );
        return updatedCart;
      });
    }
  }, [filteredCart, currentItem, setCart]);

  // const footerTranslateY = useRef(new Animated.Value(0)).current;
  // const rotateAnim = useRef(
  //   new Animated.Value(extraButtonsVisible ? 1 : 0),
  // ).current;

  // const rotation = useMemo(
  //   () =>
  //     rotateAnim.interpolate({
  //       inputRange: [0, 1],
  //       outputRange: ['0deg', '45deg'],
  //     }),
  //   [rotateAnim],
  // );

  // Effects
  useEffect(() => {
    loadCart();
  }, [loadCart]);

  useEffect(() => {
    saveCart(cart);
    return () => {
      saveCart.cancel();
    };
  }, [cart, saveCart]);

  useEffect(() => {
    checkChartIfQuantityNull();
  }, [checkChartIfQuantityNull]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsFooterVisible(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, [isFooterVisible]);

  // // Optimized rotation animation
  // useEffect(() => {
  //   Animated.timing(rotateAnim, {
  //     toValue: extraButtonsVisible ? 1 : 0,
  //     duration: 300,
  //     useNativeDriver: true,
  //   }).start();
  // }, [extraButtonsVisible, rotateAnim]);

  // Memoized formatted price
  const formattedTotalPrice = useMemo(
    () => formattedPrice(currency, totalPrice),
    [currency, totalPrice],
  );

  // Memoized styles
  const containerStyle = useMemo(
    () => [
      styles.container,
      {
        paddingHorizontal: 10,
        paddingTop: 10,
        // marginTop: isTablet ? 0 : windowHeight * 0.01,
        // paddingBottom: isTablet ? 10 :
        // paddingBottom: isTablet ? 10 : windowHeight * 0.02,
        // backgroundColor: Colors.red,
      },
    ],
    [isTablet],
  );

  return (
    <>
      <ModalOrderProduct
        modalOrderOpen={modalOrderOpen}
        setModalOrderOpen={setModalOrderOpen}
        tabs={tabs}
        currentItem={{
          item: currentItem,
          quantity:
            filteredCart.find(
              cartItem => cartItem?.item?.guid === currentItem?.guid,
            )?.quantity || 0,
          tabId: tabId,
        }}
        setCart={setCart}
        cart={cart}
      />

      <View
        style={{
          flex: 1,
          flexDirection: isTablet ? 'row' : 'column',
          gap: 8,
          backgroundColor: Colors.tertiary,
        }}
      >
        <View style={containerStyle}>
          <ProductLayout
            products={products}
            searchProduct={sreachProduct || ''}
            setSearchProduct={setSreachProduct || (() => {})}
            viewMode={viewMode}
            setViewMode={setViewMode}
            categories={categories}
            renderItem={renderItem}
            handleScroll2={handleScrollSafe}
            tabId={tabId}
            orderPage
            loading={loading}
            showScanIcon={true}
            showSyncButton={false}
            extraData={filteredCart}
          />

          {/* Action Buttons Checkout */}
          <View style={styles.actionButtonsContainer}>
            <View
              pointerEvents="box-none"
              style={[
                {
                  flex: 1,
                  // width: '100%',
                  // justifyContent: 'center',
                  // alignContent: 'center',
                  paddingHorizontal: 10,
                },
              ]}
            >
              {filteredCart.length > 0 && (
                <TouchableOpacity
                  style={[
                    styles.footer,
                    { display: isTablet ? 'none' : 'flex' },
                  ]}
                  onPress={() => handleRouteToDetail(tabId)}
                >
                  <View style={styles.userInfo}>
                    <Text style={[GlobalStyles.h5, styles.text]}>
                      {t('menu.orders')} ( {totalItems} Item )
                    </Text>
                  </View>
                  <View style={styles.totalContainer}>
                    <Text style={[GlobalStyles.h5, styles.text]}>
                      {formattedTotalPrice}
                    </Text>
                    <Image
                      source={require('../../assets/images/Bag.png')}
                      style={styles.currencyIcon}
                    />
                  </View>
                </TouchableOpacity>
              )}
            </View>

            {!isTablet && <View style={styles.floatingButtonsContainer}>
              <Animated.View
                style={[
                  styles.mainFloatingButton,
                ]}>
                <MemoizedButtonIcon
                  customStyle={styles.mainButtonStyle}
                  handleButton={setModalAddCustomer}
                  content={<Plus stroke="white" width={14} height={14} />}
                />
              </Animated.View>

            {/* {extraButtonsVisible && (
                <>
                  <View style={styles.addButton}>
                    <MemoizedButtonIcon
                      customStyle={{backgroundColor: '#E7F0FD'}}
                      handleButton={() => {
                        setModalListCustomer?.(true);
                      }}
                      content={<Plus stroke={Colors.primary} />}
                    />
                  </View>
                  <View style={styles.addButton}>
                    <MemoizedButtonIcon
                      customStyle={{backgroundColor: '#FEECEC'}}
                      handleButton={() => {
                        removeTab?.(tabId);
                      }}
                      content={<DeleteIcon stroke="red" />}
                    />
                  </View>
                </>
              )} */}
            </View>}
          </View>
        </View>

        {isTablet && (
          <View style={styles.rightPanel}>
            <View style={styles.rightPanelTop}>
              {/* <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 4 }}>
                <TouchableOpacity
                  onPress={addWalkIn}
                  style={{
                    backgroundColor: Colors.tertiary,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 50,
                  }}
                >
                  <Text style={[GlobalStyles.h5, { color: Colors.primary, fontWeight: '500' }]}>
                    {t('orders.fastGuest')}
                  </Text>
                </TouchableOpacity>
              </View> */}
              <CustomerListHeader
                tabs={customerTabs}
                selectedCustomer={selectedCustomer}
                handleSelectCustomer={handleSelectCustomer}
                handleEditName={handleEditName}
                setModalListCustomer={setModalListCustomer}
                handleRemoveCustomer={removeTab}
                handleAddCustomer={setModalAddCustomer}
                addWalkIn={addWalkIn}
                handleShowAllCustomer={handleShowAllCustomer}
                t={t}
              />
            </View>
            <View style={styles.rightPanelBottom}>
              <MemoizedTabletOrder
                removeTab={removeTabAfterSuccess || (() => {})}
                filteredCart={filteredCart}
                tabName={tabName}
                getTotalPrice={() => totalPrice}
                tabs={tabs || []}
                voiceEnabled={isVoiceArmed || isManualModeEnabled}
                voiceActiveModule={activeVoiceModule}
                voiceCommands={voiceCommands}
                voiceInteractionTick={interactionTick}
                voiceTranscript={currentTranscript}
                voiceTranscriptVersion={currentTranscriptVersion}
                voiceStageTarget={voiceStageTarget}
                onVoiceStageHandled={useCallback(() => setVoiceStageTarget(null), [])}
                onStageChange={setTabletStage}
              />
            </View>
          </View>
        )}
      </View>

      <VoiceFloatingOverlay
        isEnabled={isVoiceModeEnabled}
        isListening={isVoiceListening}
        transcript={partialText || lastSpeech || '...'}
        activeModule={activeVoiceModule}
        interactionMessage={voiceMessage}
        detectedIntent={detectedIntent}
        isSpeaking={isVoiceSpeaking}
        isArmed={isVoiceArmed}
        onToggle={toggleVoiceMode}
        onClose={disableVoiceMode}
      />

      <ManualCommandFloatingOverlay
        isEnabled={isManualModeEnabled}
        activeModule={activeVoiceModule}
        interactionMessage={voiceMessage}
        detectedIntent={detectedIntent}
        onToggle={handleToggleManualMode}
        onClose={useCallback(() => setIsManualModeEnabled(false), [])}
        onSubmitCommand={handleSubmitManualCommand}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: windowHeight * 0.01,
    borderTopEndRadius: 12,
    borderTopStartRadius: 12,
    backgroundColor: '#fff',
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    // height: 40,
    // width: '100%',
    position: 'absolute',
    bottom: 20,
    // left: 0, 
    // right: 0,
    alignItems: 'center',
    // justifyContent: 'center'
    // justifyContent: 'space-between',
    zIndex: 10,
  },
  floatingButtonsContainer: {
    flexDirection: 'column-reverse',
    justifyContent: 'flex-start',
    alignItems: 'center',
    alignContent: 'center',
    // left: 7,
    zIndex: 10,
  },
  mainFloatingButton: {
    borderRadius: 100,
  },
  mainButtonStyle: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
  text: {
    // fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },
  totalText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  addButton: {
    marginBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#39A739',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 100,
    // marginLeft: 4,
    height: 40,
  },
  userInfo: {
    flexDirection: 'column',
  },
  totalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  currencyIcon: {
    width: 16,
    height: 16,
    resizeMode: 'contain',
  },
  rightPanel: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'column',
  },
  rightPanelTop: {
    flexShrink: 0,
  },
  rightPanelBottom: {
    flex: 1,
    minHeight: 0,
  },
});

export default memo(TabOrder);
