import React, {useState, useEffect, useCallback, useMemo} from 'react';
import {
  View,
  Text,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Pressable,
  ToastAndroid,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Colors from '../../contants/Colors';
import {GlobalStyles} from '../../contants/GlobalStyles';
import {formattedPrice, FormatUSD} from '../../utils/NumberFormat';
import ButtonIcon from '../element/Button/ButtonIcon';
import Plus from '../../assets/svg/Plus';
import {CartItem} from '../../redux/cartSlice';
import ButtonQty from '../element/Button/ButtonQty';
import {useDimensions} from '../../utils/dimensi';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../contexts/CurrencyContext';
import { useKeyboard } from '../../hooks/useKeyboard';

interface ModalOrderProductProps {
  modalOrderOpen: boolean;
  setModalOrderOpen: (visible: boolean) => void;
  tabs?: any;
  currentItem?: any;
  setCart?: any;
  cart?: any;
  title?: string;
}

const ModalOrderProduct: React.FC<ModalOrderProductProps> = ({
  modalOrderOpen,
  setModalOrderOpen,
  tabs,
  currentItem,
  setCart,
  cart,
  title,
}) => {
  const {currency} = useCurrency();
  const {isTablet} = useDimensions();
  const [price, setPrice] = useState<{[key: string]: string}>({});
  const [cost, setCost] = useState<{[key: string]: string}>({});
  const [quantity, setQuantity] = useState<number>(currentItem?.quantity || 1);
  const {t} = useTranslation();
  const { animatedHeight } = useKeyboard();

  useEffect(() => {
    if (currentItem) {
      console.log(currentItem);
      console.log("currentItem.item?.cost", currentItem.item?.cost);

      setQuantity(currentItem.quantity || 1);
      setCost(currentItem.item?.guid ? {[currentItem.item.guid] : String(currentItem.item?.cost)} : {});
      setPrice(currentItem.item?.guid ? {[currentItem.item.guid] : String(currentItem.item?.price)} : {});
    }
  }, [currentItem]);

  const handlePriceChange = (guid: string, value: string) => {
    setPrice(prevPrices => ({
      ...prevPrices,
      [guid]: value,
    }));
  };

  const handleCostChange = (guid: string, value: string) => {
    setCost(prevCosts => ({
      ...prevCosts,
      [guid]: value,
    }));
  };

  const handleSave = useCallback(() => {
    const hasNegativePrice = Object.values(price).some(
      value => parseFloat(value) < 0,
    );
    if (hasNegativePrice) {
      ToastAndroid.show('Harga tidak boleh kurang dari 0', ToastAndroid.SHORT);
      return;
    }
    const hasCostNegative = Object.values(cost).some(
      value => parseFloat(value) < 0,
    );
    if (hasCostNegative) {
      ToastAndroid.show('Modal tidak boleh kurang dari 0', ToastAndroid.SHORT);
      return;
    }
    const newCart = cart?.map((cartItem: any) => {
      if (
        cartItem?.item?.guid === currentItem?.item?.guid &&
        cartItem?.tabId === currentItem?.tabId
      ) {
        return {
          ...cartItem,
          item: {
            ...cartItem?.item,
            price: price[cartItem?.item?.guid]
              ? Math.max(0, parseFloat(price[cartItem?.item?.guid]))
              : cartItem?.item?.price,
            cost: cost[cartItem?.item?.guid]
              ? Math.max(0, parseFloat(cost[cartItem?.item?.guid]))
              : cartItem?.item?.cost,
          },
          quantity: quantity,
        };
      }
      return cartItem;
    });

    setCart(newCart);
    setModalOrderOpen(false);
  }, [cart, cost, currentItem, price, quantity, setCart, setModalOrderOpen]);

  const adjustedPrice = useMemo(() => {
    const itemGuid = currentItem?.item?.guid;
    const itemPrice = currentItem?.item?.price;

    if (itemGuid && price[itemGuid]) {
      const parsedPrice = parseFloat(price[itemGuid]);
      return isNaN(parsedPrice) ? itemPrice : parsedPrice;
    }
    return itemPrice ?? 0;
  }, [price, currentItem?.item?.guid, currentItem?.item?.price]);

  return (
    <Modal animationType="slide" visible={modalOrderOpen} transparent={true}>
      <View style={styles.modalOverlay}>
        <Text
          onPress={() => setModalOrderOpen(false)}
          style={styles.modalOverlayText}></Text>
      </View>
      <View style={[styles.View]}>
        <SafeAreaView
          style={[
            styles.modalContent,
            {
              height: tabs && tabs.length > 7 ? '75%' : 'auto',
              width: isTablet ? 377 : '100%',
            },
          ]}>
          <View style={styles.header}>
            <Text style={styles.modalTitle}>
              {title || t('orders.OrderProduct')}
            </Text>
            <ButtonIcon
              handleButton={() => setModalOrderOpen(false)}
              content={
                <View style={styles.plusIcon}>
                  <Plus width={16} height={16} />
                </View>
              }
            />
          </View>
          <View style={styles.modalBody}>
            <Text style={[GlobalStyles.h4]}>{t('orders.productName')}</Text>
            <View style={[styles.input, styles.inputBackground]}>
              <Text style={styles.itemTitle}>{currentItem?.item?.name}</Text>
            </View>
            {/* <Text style={[GlobalStyles.h4]}>{t('orders.initialPrice')}</Text>
            <View style={styles.input}>
              <Text style={{color: Colors.black}}>
                {
                  // FormatUSD(currentItem?.item?.price)
                  formattedPrice(currency, currentItem?.item?.price)
                }
              </Text>
            </View> */}
            {/* <Text style={[GlobalStyles.h4]}>{t('orders.inputAdjustmentCost')}</Text>
            <View style={[styles.input, styles.adjustPriceInput]}>
              <Text style={{color: Colors.black}}>
                {currency === 'IDR' ? 'Rp' : '$'}{' '}
              </Text>
              <TextInput
                // placeholder={t('orders.inputAdjustmentCost')}
                keyboardType="numeric"
                onChangeText={value =>
                  handleCostChange(currentItem?.item?.guid, value)
                }
                value={cost[currentItem?.item?.guid] || ''}
                style={{color: Colors.black}}
                placeholderTextColor={'#E3E3E3'}
                multiline={false}
                editable={true}
              />
            </View> */}
            <Text style={[GlobalStyles.h4]}>{t('orders.inputAdjustmentPrice')}</Text>
            <View style={[styles.input, styles.adjustPriceInput]}>
              <Text style={{color: Colors.black}}>
                {currency === 'IDR' ? 'Rp' : '$'}{' '}
              </Text>
              <TextInput
                // placeholder={t('orders.inputAdjustmentPrice')}
                // defaultValue={currentItem?.item?.price}
                keyboardType="numeric"
                onChangeText={value =>
                  handlePriceChange(currentItem?.item?.guid, value)
                }
                value={price[currentItem?.item?.guid] || ''}
                style={{color: Colors.black}}
                placeholderTextColor={'#E3E3E3'}
                multiline={false}
                editable={true}
              />
            </View>
            <Text
              style={[
                GlobalStyles.h4,
                {
                  marginBottom: 8,
                },
              ]}>
              QTY
            </Text>
            <View style={styles.quantityContainer}>
              <ButtonQty
                quantity={quantity}
                setQuantity={setQuantity}
                maxQuantity={9999}
                minQuantity={0}
                showInput={true}
              />
              {/* <Text style={[GlobalStyles.h5]}>{quantity}x</Text> */}
              <View style={styles.totalPriceContainer}>
                <Text style={[GlobalStyles.h4]}>
                  {formattedPrice(currency, adjustedPrice * quantity)}
                </Text>
              </View>
            </View>

            {/* Quick Quantity Buttons */}
            {/* <View style={styles.quickQuantityContainer}>
              <Text style={[GlobalStyles.h5, styles.quickQuantityLabel]}>
                Quick Select:
              </Text>
              <View style={styles.quickQuantityButtons}>
                {[5, 10, 25, 50, 100, 200].map(qty => (
                  <Pressable
                    key={qty}
                    style={[
                      styles.quickQuantityButton,
                      quantity === qty && styles.quickQuantityButtonActive,
                    ]}
                    onPress={() => setQuantity(qty)}>
                    <Text
                      style={[
                        styles.quickQuantityButtonText,
                        quantity === qty &&
                          styles.quickQuantityButtonTextActive,
                      ]}>
                      {qty}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View> */}

            <TouchableOpacity onPress={handleSave}>
              <Text style={[styles.saveButton, {color: '#fff'}]}>
                {t('global.save')}
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
        <Animated.View style={{ height: animatedHeight }} />
      </View>
    </Modal>
  );
};

export default ModalOrderProduct;

const styles = StyleSheet.create({
  modalOverlay: {
    height: '100%',
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalOverlayText: {
    width: '100%',
    height: '100%',
  },
  View: {
    flex: 1,
    margin: 8,
  },
  modalContent: {
    width: 377,
    alignSelf: 'center',
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    borderRadius: 16,
    position: 'absolute',
    bottom: 0,
    paddingHorizontal: 24,
    paddingVertical: 14,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: '#000',
    fontSize: 18,
  },
  plusIcon: {
    transform: [{rotate: '45deg'}],
  },
  modalBody: {
    paddingVertical: 10,
  },
  input: {
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    width: '100%',
    color: '#000',
    borderRadius: 100,
    borderColor: Colors.borderColor2,
    marginTop: 8,
  },
  inputBackground: {
    backgroundColor: '#F5F5F5',
    borderWidth: 0,
    paddingVertical: 13,
  },
  itemTitle: {
    color: '#8C8C8C',
    fontWeight: 'bold',
  },
  adjustPriceInput: {
    width: '100%',
    paddingVertical: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  quantityContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalPriceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  saveButton: {
    textAlign: 'center',
    backgroundColor: Colors.primary,
    padding: 12,
    borderRadius: 100,
    marginTop: 16,
    ...GlobalStyles.h4,
  },
  quickQuantityContainer: {
    marginTop: 16,
    marginBottom: 8,
  },
  quickQuantityLabel: {
    color: '#666',
    marginBottom: 8,
  },
  quickQuantityButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickQuantityButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  quickQuantityButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  quickQuantityButtonText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  quickQuantityButtonTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
});
