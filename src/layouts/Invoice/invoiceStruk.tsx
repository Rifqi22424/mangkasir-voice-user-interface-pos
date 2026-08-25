import React from 'react';
import { Image, ScrollView, StyleSheet, View, Text } from 'react-native';
import ViewShot from 'react-native-view-shot';
import TransactionInfo from '../../components/TransactionInfo/TransactionInfo';
import { formattedPrice, FormatUSD } from '../../utils/NumberFormat';
import Colors from '../../contants/Colors';
import { CartInterface } from '../../screens/StackScreen/orderDetail';
import { useCurrency } from '../../contexts/CurrencyContext';
import { useDimensions } from '../../utils/dimensi';

type InvoiceProps = {
  store?: string;
  storeAddress?: string;
  tabName: string;
  fullName?: string;
  totalAmount: string;
  totalAmountWithOutTaxDiscount: string;
  cart: CartInterface[];
  paymentAmount: number | null;
  changeAmount: string;
  date: string;
  transactionId: string;
  tax: any;
  customer?: string;
  discount: any;
  paymentMethod?: string;
  t?: any;
  flag?: string;
};

export const Invoice2 = React.forwardRef((props: InvoiceProps, ref) => {
  const { currency } = useCurrency();
  const { isTablet } = useDimensions();
  const defaultStoreAddress =
    props.t?.('detailOrder.defaultStoreAddress') || 'Alamat toko belum diatur';

  const resolvedStoreAddress = React.useMemo(() => {
    if (typeof props.storeAddress === 'string') {
      const trimmed = props.storeAddress.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
    return defaultStoreAddress;
  }, [props.storeAddress, defaultStoreAddress]);

  const normalizedTax = React.useMemo(() => {
    const taxValue = props.tax;

    if (taxValue === null || taxValue === undefined) {
      return 0;
    }

    const numericValue =
      typeof taxValue === 'string'
        ? parseFloat(taxValue.replace(/[^\d.-]/g, ''))
        : Number(taxValue);

    return isNaN(numericValue) ? 0 : Math.abs(numericValue);
  }, [props.tax]);

  const normalizedDiscount = React.useMemo(() => {
    const discountValue = props.discount;

    if (discountValue === null || discountValue === undefined) {
      return 0;
    }

    const numericValue =
      typeof discountValue === 'string'
        ? parseFloat(discountValue.replace(/[^\d.-]/g, ''))
        : Number(discountValue);

    return isNaN(numericValue) ? 0 : Math.abs(numericValue);
  }, [props.discount]);

  const discountNotEmpty = normalizedDiscount > 0;
  const taxNotEmpty = normalizedTax > 0;
  const taxOrDiscountNotEmpty = taxNotEmpty || discountNotEmpty;

  const normalizedCart = React.useMemo(() => {
    if (!props.cart || !Array.isArray(props.cart)) {
      console.warn('Invalid cart data:', props.cart);
      return [];
    }

    return props.cart.map((item, index) => {
      const productName =
        item.item?.name || `Product ${index + 1}`;

      const price = item.item?.price  || 0;

      const qty = item.quantity || 1;

      const unit = item.item?.unit || (item as any)?.unit || '';

      return {
        ...item,
        productName,
        price: Math.abs(Number(price) || 0),
        qty: Math.abs(Number(qty) || 1),
        unit,
      };
    });
  }, [props.cart]);

  React.useEffect(() => {
    if (__DEV__) {
      console.log('Invoice Data:', {
        tax: props.tax,
        discount: props.discount,
        normalizedTax,
        normalizedDiscount,
        cartLength: props.cart?.length || 0,
        normalizedCartLength: normalizedCart.length,
      });
    }
  }, [
    props.tax,
    props.discount,
    normalizedTax,
    normalizedDiscount,
    props.cart,
    normalizedCart,
  ]);

  // Global text style untuk semua text
  const globalTextStyle = {
    color: '#000000', // Pure black
    fontWeight: 'bold' as const,
  };

  console.log('props', props);

  return (
    <ScrollView showsVerticalScrollIndicator={true}>
      <ViewShot
        ref={ref as React.Ref<View>}
        style={{
          backgroundColor: 'white',
          marginTop: isTablet ? 80 : 0,
          marginHorizontal: 8,
          marginBottom: 10,
          paddingHorizontal: 16,
          paddingTop: 53,
          borderRadius: 12,
          opacity: 1,
        }}
      >
        <View
          style={{
            marginBottom: 32,
          }}
        >
          <Text
            style={{
              fontSize: 16,
              fontWeight: 'bold',
              textAlign: 'center',
              color: '#000000',
              paddingBottom: 8,
            }}
          >
            {props.store || ''}
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: '#000000',
              fontWeight: 'bold',
              textAlign: 'center',
            }}
          >
            {resolvedStoreAddress}
          </Text>
        </View>
        <View style={styles.containerDash}>
          <View style={styles.dashLine}></View>
        </View>
        <View>
          <TransactionInfo
            secondaryStyle
            firstText={props.t?.('detailOrder.cashier') || ''}
            secondText={props.fullName || 'MKASIR STORE'}
            customStyle={globalTextStyle}
          />
          <TransactionInfo
            secondaryStyle
            firstText={props.t?.('detailOrder.customer') || ''}
            secondText={props.customer || 'Default'}
            customStyle={globalTextStyle}
          />
          <TransactionInfo
            secondaryStyle
            firstText={props.t?.('detailOrder.date') || 'Date'}
            secondText={new Date(props.date).toLocaleString('en-US', {
              timeZone: 'Asia/Jakarta',
              year: 'numeric',
              month: 'short',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })}
            customStyle={globalTextStyle}
          />
          <TransactionInfo
            secondaryStyle
            firstText={
              props.t?.('detailOrder.transactionNumber') || 'Transaction ID'
            }
            secondText={props.transactionId || 'N/A'}
            customStyle={globalTextStyle}
          />
          <TransactionInfo
            secondaryStyle
            firstText={props.t?.('detailOrder.paymentType') || 'Payment Method'}
            secondText={props.paymentMethod || 'Cash'}
            customStyle={globalTextStyle}
          />
          {props.flag === 'cancel' && (
            <TransactionInfo
              secondaryStyle
              firstText={
                props.t?.('detailOrder.transactionStatus') ||
                'Transaction Status'
              }
              secondText={
                props.t?.('historyTransaction.cancelled') || 'Cancelled'
              }
              customStyle={[globalTextStyle, { color: Colors.red }]}
            />
          )}
        </View>
        <View style={[styles.containerDash, { marginTop: 8 }]}>
          <View style={styles.dashLine}></View>
        </View>
        <View>
          {normalizedCart.map((item: any, index: any) => (
            <TransactionInfo
              key={index}
              priceQty
              secondaryStyle
              firstText={item.productName}
              secondText={formattedPrice(currency, item.price * item.qty)}
              price={formattedPrice(currency, item.price)}
              qty={item.qty}
              unit={item.unit}
              customStyle={globalTextStyle}
            />
          ))}
          <TransactionInfo
            secondaryStyle
            firstText={props.t?.('detailOrder.subtotal') || 'Subtotal'}
            secondText={formattedPrice(
              currency,
              props.totalAmountWithOutTaxDiscount,
            )}
            customStyle={globalTextStyle}
          />
        </View>
        {taxOrDiscountNotEmpty && <View>
          <View style={[styles.containerDash, { marginTop: 8 }]}>
            <View style={styles.dashLine}></View>
          </View>
          <View>
            {discountNotEmpty && <TransactionInfo
              secondaryStyle
              firstText={props.t?.('detailOrder.discount') || 'Discount'}
              secondText={formattedPrice(currency, normalizedDiscount)}
              customStyle={globalTextStyle}
            />}
          {taxNotEmpty && <TransactionInfo
              secondaryStyle
              firstText={props.t?.('detailOrder.tax') || 'Tax'}
              secondText={formattedPrice(currency, normalizedTax)}
              customStyle={globalTextStyle}
            />}
          </View>
        </View>}
        <View style={[styles.containerDash, { marginTop: 8 }]}>
          <View style={styles.dashLine}></View>
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <Text
            style={{
              fontSize: 16,
              color: '#000000',
              fontWeight: 'bold',
            }}
          >
            {props.t?.('detailOrder.totalProduct') || 'Total Product'}
          </Text>
          <Text
            style={{
              color: '#000000',
              fontSize: 14,
              fontWeight: 'bold',
            }}
          >
            {formattedPrice(currency, props.totalAmount)}
          </Text>
        </View>
        <View style={[styles.containerDash, { marginTop: 8 }]}>
          <View style={styles.dashLine}></View>
        </View>
        <View>
          <TransactionInfo
            secondaryStyle
            firstText={
              props.t?.('detailOrder.paymentAmount') || 'Payment Amount'
            }
            secondText={formattedPrice(currency, props.paymentAmount)}
            customStyle={globalTextStyle}
          />
          {/* <TransactionInfo
            secondaryStyle
            firstText={props.t?.('detailOrder.totalPayment') || 'Total Payment'}
            secondText={formattedPrice(currency, props.totalAmount)}
            customStyle={globalTextStyle}
          /> */}
          <TransactionInfo
            secondaryStyle
            firstText={props.t?.('detailOrder.change') || 'Change'}
            secondText={formattedPrice(currency, props.changeAmount)}
            customStyle={globalTextStyle}
          />
        </View>
        <View
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            marginTop: 122,
            marginBottom: 16,
          }}
        >
          <Image
            source={require('../../assets/images/Invoice.png')}
            style={{
              objectFit: 'fill',
              width: 60,
              height: 14,
            }}
          />
        </View>
      </ViewShot>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  containerDash: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginBottom: 16,
  },
  roundEdge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F5F9FE',
    right: -30,
    position: 'absolute',
  },
  dashLine: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    height: 1,
    borderBottomWidth: 2,
    borderBottomColor: '#F5F5F5',
    borderStyle: 'dashed',
  },
});
