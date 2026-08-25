import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
  StyleSheet,
  TextInput,
  ToastAndroid,
  Alert,
  Image,
  Switch,
  Animated,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';

import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import ModalComponent from '../../../components/Modal/ModalComponent';
import Select from '../../../components/element/Select';
import ButtonElement from '../../../components/element/Button/Button';
import ButtonIcon from '../../../components/element/Button/ButtonIcon';
import Input from '../../../components/element/Input/Input';

import Colors from '../../../contants/Colors';
import { GlobalStyles } from '../../../contants/GlobalStyles';
import { useDimensions, windowHeight } from '../../../utils/dimensi';
import generateGuid from '../../../utils/generedGuid';
import { formStyles } from './formStyles';

import ScanIcon from '../../../assets/svg/Scan';
import Plus from '../../../assets/svg/Plus';

import { useAuth } from '../../../contexts/AuthContext';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../../redux/store';
import {
  updateProductSuccess,
  deleteProductSuccess,
} from '../../../redux/productSlice';
import { setCategoryHasChanges } from '../../../redux/categorySlice';
import { REACT_APP_BASE_URL } from '@env';

import {
  postProduct,
  editProduct,
  deleteProduct,
} from '../../../services/Product/ProductService';
import { postCategory } from '../../../services/Category/CategoryService';
import { RootStackParamList } from '../../../navigation/RootParamList';
import { useOfflineMode } from '../../../contexts/OfflineMode';
import productService from '../../../database/productService/productService';
import { useTranslation } from 'react-i18next';
import useOfflineAlert from '../../../hooks/useOfflineAlert';
import useCheckInternet from '../../../hooks/useCheckInternet';
import { useStoreId } from '../../../contexts/StoreIdContext';
import { formattedPrice, FormatUSD } from '../../../utils/NumberFormat';
import usePhotoHandler from '../../../hooks/usePhotoHandler';
import { useCurrency } from '../../../contexts/CurrencyContext';
import {
  formatToIDRCurrency,
  formatToUSDCurrency,
} from '../../../utils/FormatinputNumber';
import {
  cleanCurrencyValue,
  formatCurrencyInput,
} from '../../../utils/transactionUtils';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboard } from '../../../hooks/useKeyboard';
// import ScanAddBarcode from '../scanBarcode/ScanAddBarcode';
type EditProductRouteProps = RouteProp<RootStackParamList, 'EditProduct'>;

type EditProductNavigationProp = StackNavigationProp<
  RootStackParamList,
  'EditProduct'
>;

const EditProduct = ({
  open,
  setOpen,
  productItem,
  onClose,
}: {
  open?: boolean;
  setOpen?: any;
  productItem?: any;
  onClose?: any;
}) => {
  const styles = formStyles;
  const { storeId } = useStoreId();
  const { t } = useTranslation();
  const route = useRoute<EditProductRouteProps>();
  const navigation = useNavigation<EditProductNavigationProp>();
  const { currency } = useCurrency();
  const { isTablet } = useDimensions();
  const product = route?.params?.product || productItem;
  const barcodeScan = route.params?.barcode ?? '';
  const [loading, setLoading] = useState(false);
  const productState = useSelector((s: RootState) => s.product);
  const categoryState = useSelector((s: RootState) => s.category);
  const dispatch = useDispatch();
  const [openModalAddVariant, setOpenModalAddVariant] = useState(false);
  const [openModalAddCategory, setOpenModalAddCategory] = useState(false);
  const [nameProduct, setNameProduct] = useState(product?.name);
  const [nameVariant, setNameVariant] = useState('');
  const [priceVariant, setPriceVariant] = useState('');
  const [skuVariant, setSkuVariant] = useState('');
  const [price, setPrice] = useState(
    // FormatUSD(product?.price)
    formattedPrice(currency, product?.price),
  );
  const [cost, setCost] = useState(
    product?.cost ? formattedPrice(currency, product.cost) : '',
  );
  const isKeyboardVisible = useKeyboard();
  // const [rawPrice, setRawPrice] = useState('');
  const [sku, setSku] = useState(product?.sku);
  const [barcode, setBarcode] = useState(product?.barcode);
  const [selectedCategory, setSelectedCategory] = useState(
    product?.category?.id || product?.product_category_id,
  );
  const [guid, setGuid] = useState(generateGuid());
  const [categoryName, setCategoryName] = useState('');
  const [variants, setVariants] = useState<any[]>(product?.variants || []);
  const [variantNews, setVariantNews] = useState<any[]>([]);
  // const [imageUri, setImageUri] = useState<string | null>(null);
  // const [imageData, setImageData] = useState<ImageUploadResponse | null>(null);
  const { isOfflineMode, setIsOfflineMode } = useOfflineMode();
  const { hasInternet } = useCheckInternet();
  const [selection, setSelection] = useState<
    { start: number; end: number } | undefined
  >();
  const [isFirstInput, setIsFirstInput] = useState(true);
  const [costSelection, setCostSelection] = useState<
    { start: number; end: number } | undefined
  >();
  const [isFirstCostInput, setIsFirstCostInput] = useState(true);
  const [qty, setQty] = useState(String(product?.qty ?? '0'));
  const [isStock, setIsStock] = useState(product?.isStock === 1 ? true : false);
  const [unit, setUnit] = useState<string>(product?.unit ?? '');
  const { animatedHeight } = useKeyboard();

  const {
    handleChooseImage,
    setOpenModalAddPhoto,
    openModalAddPhoto,
    imageData,
    imageUri,
    setImageData,
    setImageUri,
  } = usePhotoHandler();

  // console.log('Editing product:', product);

  // useEffect(() => {
  //   setRawPrice(product?.price.toString());
  // }, []);

  const handleChangeText = (value: string) => {
    const formattedValue = formatCurrencyInput(value, currency);
    setPrice(formattedValue);

    // For USD currency and first input only
    if (isFirstInput && value.length > 0) {
      setIsFirstInput(false);

      // Set cursor position right before decimal point
      const decimalIndex = formattedValue.indexOf('.');
      if (decimalIndex > 0) {
        setSelection({ start: decimalIndex, end: decimalIndex });
      }
    } else {
      // Clear selection control after first input
      setSelection(undefined);
    }
  };

  const handleCostChangeText = (value: string) => {
    const formattedValue = formatCurrencyInput(value, currency);
    setCost(formattedValue);

    if (isFirstCostInput && value.length > 0) {
      setIsFirstCostInput(false);
      const decimalIndex = formattedValue.indexOf('.');
      if (decimalIndex > 0) {
        setCostSelection({ start: decimalIndex, end: decimalIndex });
      }
    } else {
      setCostSelection(undefined);
    }
  };

  useEffect(() => {
    if (!price) {
      setIsFirstInput(true);
      setSelection(undefined);
    }
  }, [price]);

  useEffect(() => {
    if (!cost) {
      setIsFirstCostInput(true);
      setCostSelection(undefined);
    }
  }, [cost]);

  useEffect(() => {
    if (barcodeScan) {
      setBarcode(barcodeScan);
      if (product?.image) {
        setImageData(product.image);
      }
    }
  }, [barcodeScan, product]);

  const toggleModal = useCallback(() => {
    setOpenModalAddVariant(prev => !prev);
  }, []);

  const handleAddCategory = useCallback(async () => {
    if (!categoryName) {
      ToastAndroid.show(t('product.validation.fillField'), ToastAndroid.SHORT);
      return;
    }

    try {
      const newCategory = { storeId: storeId || 0, name: categoryName };
      const catResponse = await postCategory(newCategory, dispatch);
      console.log('catResponse:', catResponse);
      setSelectedCategory(catResponse.productCategory.id);
      setCategoryName('');
      setOpenModalAddCategory(false);
      dispatch(setCategoryHasChanges(true));
    } catch (error) {
      console.error('Error adding category:', error);
    }
  }, [categoryName, storeId, dispatch, t]);

    console.log(REACT_APP_BASE_URL);


  // const handleChangeText = (value: any) => {
  //   const formattedValue =
  //     currency === 'IDR'
  //       ? formatToIDRCurrency(value)
  //       : formatToUSDCurrency(value);
  //   setPrice(formattedValue);
  // };

  const handleEditProduct = useCallback(async () => {
    // productDispatch({type: 'UPDATE_PRODUCT_REQUEST'});
    try {
      setLoading(true);
      if (!nameProduct || !price || !selectedCategory) {
        throw new Error(t('product.validation.fillAllFields'));
      }

      if (Number(price) <= 0) {
        throw new Error(t('product.validation.pricePositive'));
      }

      const normalizedPrice = (() => {
        const raw = cleanCurrencyValue(price, currency)
          .replace(/[, ]/g, '')
          .trim();
        const n = Number(raw);
        if (!Number.isFinite(n)) {
          throw new Error(t('product.validation.priceValidNumber'));
        }
        return n;
      })();

      const hasCostInput = Boolean(cost && cost.trim().length > 0);
      const normalizedCost = (() => {
        if (!hasCostInput) {
          return 0;
        }
        const raw = cleanCurrencyValue(cost, currency)
          .replace(/[, ]/g, '')
          .trim();
        const n = Number(raw);
        return Number.isFinite(n) ? n : NaN;
      })();

      if (
        hasCostInput &&
        (!Number.isFinite(normalizedCost) || normalizedCost < 0)
      ) {
        setLoading(false);
        ToastAndroid.show(
          t('product.validation.costValidNumber') ||
            'Cost must be a number greater than or equal to 0',
          ToastAndroid.SHORT,
        );
        return;
      }

      const updatedProduct = {
        id: product.id,
        guid: product.guid,
        storeId,
        name: nameProduct.trim() || '',
        price: normalizedPrice,
        cost: normalizedCost,
        barcode: barcode,
        category: selectedCategory,
        product_category_id: selectedCategory,
        variants,
        image: imageData || product.image,
        qty: Number(qty) || 0,
        isStock: isStock,
        unit: unit.trim() || '',
      };
      console.log("product ", product);
      console.log("updatedProduct ", updatedProduct);
      const mergedProduct = { ...product, ...updatedProduct };
      console.log("mergedProduct ", mergedProduct);

       const selectedCategoryItem = categoryState.categories.find(
        (item: any) => item.id === selectedCategory,
      );

      console.log("selectedCategoryItem ", selectedCategoryItem);

      useOfflineAlert(
        setIsOfflineMode,
        isOfflineMode,
        !!hasInternet,
        t('product.offlineAlert'),
      );

      if (isOfflineMode) {
        await productService.updateProduct({
          ...product,
          ...updatedProduct,
          status: 'pending_sync',
        });
        console.log(`Product ${nameProduct} updated locally for sync.`);
        ToastAndroid.show(
          t('product.offlineUpdateSuccess'),
          ToastAndroid.SHORT,
        );
        // productDispatch({
        //   type: 'UPDATE_PRODUCT_SUCCESS',
        //   payload: {...product, ...updatedProduct, status: 'pending_sync'},
        // });
      } else {
        const productToUpdate = {
          id: product.id,
          guid: product.guid,
          storeId,
          name: nameProduct,
          price: normalizedPrice,
          cost: normalizedCost,
          barcode: barcode,
          category: selectedCategory,
          product_category_id: selectedCategory,
          variants,
          image: imageData || product.image,
          qty: Number(qty) || 0,
          isStock: isStock,
          unit: unit.trim() || '',
        };

        console.log('Product sent to server:', productToUpdate);

        const serverResponse = await editProduct(productToUpdate);

        console.log("serverResponse ", serverResponse);

        console.log('Server response:', serverResponse);

        if (serverResponse) {
          console.log('Product updated on server:', serverResponse);

          // productDispatch({
          //   type: 'UPDATE_PRODUCT_SUCCESS',
          //   payload: serverResponse,
          // });

          await productService.updateProduct({
            ...product,
            ...updatedProduct,
            status: 'sync',
          });
        }

        // if (variantNews.length > 0) {
        //   await Promise.all(
        //     variantNews.map(async variant => {
        //       // if (isOfflineMode || netInfo.isConnected === false) {
        //       if (isOfflineMode || !hasInternet) {
        //         await productService.saveProductVariant({
        //           ...variant,
        //           status: 'pending_sync',
        //         });
        //         console.log(`Variant ${variant.name} saved offline for sync.`);
        //       } else {
        //         const variantResponse = await postProduct(variant);
        //         if (variantResponse) {
        //           console.log(`Variant ${variant.name} synced to server.`);
        //           await productService.updateProductVariantStatus(
        //             variant.guid,
        //             'sync',
        //           );
        //         }
        //       }
        //     }),
        //   );
        // }
        ToastAndroid.show(t('product.updateSuccess'), ToastAndroid.SHORT);
      }
      setNameProduct('');
      setPrice('');
      setCost('');
      setBarcode('');
      setSelectedCategory(null);
      setVariants([]);
      setVariantNews([]);
      dispatch(updateProductSuccess(mergedProduct));
      if (isTablet) {
        onClose();
      } else {
        navigation.goBack();
      }
    } catch (error: any) {
      console.error('Error updating product:', error);
      const errorMessage =
        error instanceof Error && error.message
          ? error.message
          : t('product.updateFailed');
      ToastAndroid.show(errorMessage, ToastAndroid.SHORT);
      // productDispatch({
      //   type: 'UPDATE_PRODUCT_FAILURE',
      //   payload: 'Gagal memperbarui produk',
      // });
    } finally {
      setLoading(false);
    }
  }, [
    nameProduct,
    price,
    cost,
    barcode,
    selectedCategory,
    storeId,
    product,
    // imageData,
    variants,
    dispatch,
    navigation,
    variantNews,
    onClose,
    isOfflineMode,
    hasInternet,
    productService,
    imageData,
    currency,
    imageUri,
    setImageData,
    setImageUri,
    barcodeScan,
    t,
    qty,
    isStock,
    unit,
  ]);

  // const handleAddProductVariant = () => {
  //   if (!nameVariant || !priceVariant || !skuVariant) {
  //     ToastAndroid.show(
  //       t('product.validation.fillAllFields'),
  //       ToastAndroid.SHORT,
  //     );
  //     return;
  //   }
  //   const newProductVariant = {
  //     storeId: storeId,
  //     parent: product.guid,
  //     guid: generateGuid(),
  //     name: nameVariant,
  //     price: Number(priceVariant),
  //     sku: skuVariant,
  //     category: selectedCategory,
  //     cost: 0,
  //   };

  //   // const newVariants = [...variants, newProductVariant];

  //   // const updateProduct = {
  //   //   id: product.id,
  //   //   storeId,
  //   //   name: nameProduct,
  //   //   price: Number(price),
  //   //   category: selectedCategory,
  //   //   variants: newVariants,
  //   // };

  //   setVariants(prevVariants => [...prevVariants, newProductVariant]);
  //   setVariantNews(prevVariants => [...prevVariants, newProductVariant]);
  //   // addDataToStorage(
  //   //   'offline_products_variant',
  //   //   newProductVariant,
  //   //   productDispatch,
  //   // );
  //   productDispatch({type: 'SET_HAS_CHANGES', payload: true});
  //   setNameVariant('');
  //   setSkuVariant('');
  //   setPriceVariant('');

  //   // setGuid(generateGuid());
  //   setOpenModalAddVariant(false);
  //   // navigation.navigate('Product' as never);
  // };

  // , [
  //   nameVariant,
  //   priceVariant,
  //   skuVariant,
  //   selectedCategory,
  //   storeId,
  //   guid,
  //   token,
  //   productDispatch,
  //   navigation,
  // ]);

  // const handleVariantProductDelete = (variant: any) => {
  //   Alert.alert(
  //     'Delete Variant',
  //     'Are you sure you want to delete this variant?',
  //     [
  //       {
  //         text: 'Cancel',
  //         onPress: () => console.log('Cancel Pressed'),
  //         style: 'cancel',
  //       },
  //       {
  //         text: 'Delete',
  //         onPress: () => {
  //           const newVariants = variants.filter(v => v.guid !== variant.guid);
  //           setVariants(newVariants);
  //           productDispatch({type: 'SET_HAS_CHANGES', payload: true});
  //         },
  //       },
  //     ],
  //   );
  // };

  const handleGenerateBarcode = useCallback(() => {
    let barcode = '';
    const length = 12;
    for (let i = 0; i < length; i++) {
      barcode += Math.floor(Math.random() * 10);
    }
    setBarcode(barcode);
  }, []);

  const handleDeleteProduct = useCallback(() => {
    Alert.alert(
      'Hapus Produk',
      `Yakin ingin menghapus produk ${product?.name || ''}?`,
      [
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await deleteProduct(product.guid);
              await productService.deleteProductByGuid(product.guid);
              dispatch(deleteProductSuccess(product.guid));
              ToastAndroid.show('Produk berhasil dihapus', ToastAndroid.SHORT);
              if (isTablet) {
                onClose?.();
              } else {
                navigation.goBack();
              }
            } catch (error: any) {
              const message =
                error?.response?.data?.message ||
                error?.message ||
                'Gagal menghapus produk';
              ToastAndroid.show(message, ToastAndroid.SHORT);
            } finally {
              setLoading(false);
            }
          },
        },        { text: 'Batal', style: 'cancel' },
      ],
    );
  }, [product, dispatch, navigation, onClose, isTablet, t]);

  const renderImage = () => {
    if (imageUri) {
      return (
        <Image source={{ uri: imageUri }} style={styles.imagePlaceholder} />
      );
    } else if (product?.image) {
      return (
        <Image
          source={{
            uri: `${REACT_APP_BASE_URL}/uploads/${product?.image}`,
            // uri: `https://mw2wdjms-8083.asse.devtunnels.ms/uploads/${product?.image}`,
          }}
          style={styles.imagePlaceholder}
        />
      );
    } else {
      return (
        <View style={styles.imagePlaceholder}>
          <Image
            style={{ width: 58, height: 58 }}
            source={require('../../../assets/images/empty-photo.png')}
          />
        </View>
      );
    }
  };

  return (
    <SafeAreaView
      style={[
        GlobalStyles.container,
        {
          paddingHorizontal: isTablet ? 0 : 10,
        },
      ]}
    >
      {!isTablet ? (
        <HeaderScreen title={t('form.editProduct')} arrowgoBack />
      ) : null}
      <View style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={{ paddingBottom: 24 }}
          style={[
            styles.scrollView,
            {
              borderRadius: isTablet ? 0 : 16,
            },
          ]}
        >
          <View
            style={[
              styles.keyboardAvoidingView,
              {
                width: '100%',
                alignSelf: 'center',
                backgroundColor: '#fff',
              },
            ]}
          >
            <View style={styles.imageContainer}>
              {renderImage()}
              <TouchableOpacity
                style={styles.addPhotoButton}
                onPress={() => setOpenModalAddPhoto(!openModalAddPhoto)}
              >
                <Text style={styles.addPhotoText}>{t('form.changePhoto')}</Text>
              </TouchableOpacity>
            </View>
            <Input
              placeholder="SKU"
              value={sku}
              onChangeText={setSku}
              type="default"
              editable={false}
            />
            <Input
              placeholder={`${t('form.productName')} *`}
              value={nameProduct}
              onChangeText={setNameProduct}
            />
            <View style={styles.selectRow}>
              <Select
                label={`${t('form.category')}`}
                selectedValue={selectedCategory}
                onValueChange={(value: number) => setSelectedCategory(value)}
                items={categoryState.categories}
                floatingLabel
                customStyle={[styles.flex1]}
              />
              {!isOfflineMode && (
                <ButtonIcon
                  content={<Plus width={16} stroke="#8C8C8C" />}
                  handleButton={() => setOpenModalAddCategory(true)}
                  customStyle={styles.iconButton}
                />
              )}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Input
                placeholder={t('form.inputCost')}
                value={cost}
                selection={costSelection}
                onChangeText={handleCostChangeText}
                type="numeric"
                outerCustomStyle={{ flex: 1 }}
              />
              <Input
                placeholder={`${t('form.inputPrice')} *`}
                value={price}
                onChangeText={handleChangeText}
                type="numeric"
                outerCustomStyle={{ flex: 1 }}
              />
            </View>
            <Input
              placeholder={t('form.unit')}
              value={unit}
              onChangeText={setUnit}
              hint="Contoh: pcs/ kg/ pasang"
              type="default"
              editable={true}
            />
            <View style={styles.codeRow}>
              <View style={{ flex: 1 }}>
                <Input
                  placeholder={`${t('form.barcode')} *`}
                  value={barcode}
                  onChangeText={setBarcode}
                  type="default"
                  buttonInputPress={handleGenerateBarcode}
                  buttonInputLabel={'Generate'}
                />
              </View>
              <ButtonIcon
                content={<ScanIcon />}
                customStyle={styles.scanButton}
                handleButton={() =>
                  navigation.navigate('ScanAddBarcodeEditScreen', {
                    screenType: 'edit',
                  })
                }
              />
            </View>
            <Text style={styles.barcodeHint}>{t('form.noHaveBarcode')}</Text>
            {/* <View style={styles.variantRow}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.variantList}>
              <View style={styles.variantHeader}>
                <View style={styles.variantHeaderName}>
                  <Text style={styles.variantText}>Varian</Text>
                </View>
                <View style={styles.variantHeaderDetails}>
                  <Text style={styles.variantText}>Harga</Text>
                  <Text style={styles.variantText}>SKU</Text>
                </View>
              </View>
              {variants &&
                variants.map((variant, index) => (
                  <View key={index} style={styles.variantItem}>
                    <View style={styles.variantHeaderName}>
                      <Text style={styles.variantText}>{variant.name}</Text>
                    </View>
                    <View style={styles.variantDetails}>
                      <Text style={styles.variantText}>{variant.price}</Text>
                      <Text style={styles.variantText}>{variant.sku}</Text>
                    </View>
                  </View>
                ))}
              {variants !== null && variants.length === 0 && (
                <Text style={styles.variantText}>Tidak ada varian</Text>
              )}
            </ScrollView>
            <ButtonIcon
              content={<Plus width={16} stroke="#8C8C8C" />}
              handleButton={toggleModal}
              customStyle={styles.iconButton}
            />
          </View> */}
          </View>
        </ScrollView>
      <View
        style={[
          styles.addButtonContainer,
          {
            // backgroundColor: 'transparent',
            borderBottomStartRadius: isTablet ? 16 : 0,
            borderBottomEndRadius: isTablet ? 16 : 0,
            paddingHorizontal: 10,
            flexDirection: 'row',
            // paddingBottom: isKeyboardVisible ? 20 : 0,
          },
        ]}
      >
         <ButtonElement
    onPress={handleDeleteProduct}
    customStyle={[
      // styles.addButton,
      {
        // width: '100%',
        // alignSelf: 'center',
        paddingHorizontal: 12,
        backgroundColor: Colors.red,
      },
    ]}
    label="Hapus"
  />
        <ButtonElement
          onPress={handleEditProduct}
          // customStyle={[
          //   styles.addButton,
          //   {
          //     width: '100%',
          //     alignSelf: 'center',
          //   },
          // ]}
          customStyle={[
            {
              flex: 1,
              marginLeft: 4,
            }
          ]}
          label={t('form.edit')}
          loading={loading}
        />
      </View>
            <Animated.View style={{ height: animatedHeight }} />
            </View>
      <ModalComponent
        title={t('form.addCategory')}
        modalOpen={openModalAddCategory}
        setModalOpen={setOpenModalAddCategory}
      >
        <View style={styles.modalContent}>
          <Input
            placeholder={t('form.categoryName')}
            value={categoryName}
            onChangeText={setCategoryName}
          />
          <ButtonElement
            label={t('form.addCategory')}
            onPress={handleAddCategory}
          />
        </View>
      </ModalComponent>
      <ModalComponent
        title="Tambah Varian"
        modalOpen={openModalAddVariant}
        setModalOpen={setOpenModalAddVariant}
      >
        <View style={styles.modalContent}>
          <Input
            placeholder="Nama Varian"
            onChangeText={setNameVariant}
            value={nameVariant}
          />
          <View style={styles.modalRow}>
            <TextInput
              onChangeText={setPriceVariant}
              value={priceVariant}
              style={[styles.flex1, GlobalStyles.input]}
              placeholder="Harga"
              placeholderTextColor={Colors.borderColor2}
              keyboardType="numeric"
            />
            <TextInput
              onChangeText={setSkuVariant}
              value={skuVariant}
              placeholderTextColor={Colors.borderColor2}
              style={[styles.flex1, GlobalStyles.input]}
              placeholder="SKU"
            />
          </View>
          {/* <ButtonElement
            label="Tambah Varian"
            onPress={handleAddProductVariant}
          /> */}
        </View>
        {/* <View style={styles.variantRow}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            style={styles.variantList}>
            <View style={styles.variantHeader}>
              <Text style={styles.variantHeaderName}>Varian</Text>
              <View style={styles.variantHeaderDetails}>
                <Text style={styles.variantText}>Harga</Text>
                <Text style={styles.variantText}>SKU</Text>
                <Text style={styles.variantText}>ACT</Text>
              </View>
            </View>
            {product.variant &&
              product.variants.map((variant, index) => (
                <View key={index} style={styles.variantItem}>
                  <Text style={styles.variantHeaderName}>{variant.name}</Text>
                  <View style={styles.variantDetails}>
                    <Text style={styles.variantText}>{variant.price}</Text>
                    <Text style={styles.variantText}>
                      {variant.sku.substring(0, 3)}..
                    </Text>
                    <Pressable
                      onPress={() => handleVariantProductDelete(variant)}>
                      <Text
                        style={[
                          styles.variantText,
                          {
                            color: Colors.red,
                            fontWeight: '400',
                          },
                        ]}>
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))}
          </ScrollView>
        </View> */}
      </ModalComponent>
      <ModalComponent
        title={t('form.chooseSource')}
        modalOpen={openModalAddPhoto}
        setModalOpen={setOpenModalAddPhoto}
      >
        <View>
          <ButtonElement
            label={t('form.takePhoto')}
            onPress={() => handleChooseImage(true)}
          />
          <ButtonElement
            label={t('form.chooseFromGallery')}
            onPress={() => handleChooseImage(false)}
          />
        </View>
      </ModalComponent>
    </SafeAreaView>
  );
};

// const styles = StyleSheet.create({
// scrollView: {
//   // backgroundColor: '#fff',
//   flex: 1,
//   borderRadius: 16,
// },
// View: {
//   paddingHorizontal: 10,
//   paddingTop: 24,
//   gap: 10,
//   borderRadius: 16,
// },
// imageContainer: {
//   flexDirection: 'column',
//   justifyContent: 'center',
//   alignItems: 'center',
//   gap: 12,
// },
// imagePlaceholder: {
//   width: 100,
//   height: 100,
//   backgroundColor: '#F5F5F5',
//   justifyContent: 'center',
//   alignItems: 'center',
//   borderRadius: 100,
// },
// addPhotoButton: {
//   borderColor: Colors.borderColor,
//   borderWidth: 1,
//   borderRadius: 100,
//   paddingHorizontal: 10,
//   paddingVertical: 5,
// },
// variantHeaderName: {
//   flex: 1,
//   color: Colors.black,
// },
// addPhotoText: {
//   ...GlobalStyles.h4,
//   textAlign: 'center',
//   fontWeight: '400',
// },
// selectRow: {
//   flexDirection: 'row',
//   gap: 10,
// },
// flex1: {
//   flex: 1,
// },
// iconButton: {
//   backgroundColor: '#fff',
//   borderRadius: 100,
//   borderColor: Colors.borderColor,
//   borderWidth: 1,
//   width: 44,
//   padding: 0,
//   margin: 0,
//   height: 44,
//   justifyContent: 'center',
//   alignItems: 'center',
// },
// codeRow: {
//   flexDirection: 'row',
//   gap: 10,
// },
// codeInputContainer: {
//   flexDirection: 'row',
//   flex: 1,
//   borderColor: Colors.borderColor,
//   borderWidth: 1,
//   borderRadius: 100,
//   paddingRight: 10,
// },
// transparentBorder: {
//   flex: 1,
//   borderColor: 'transparent',
// },
// codeInput: {
//   paddingHorizontal: 20,
//   fontSize: 14,
//   height: 44,
//   color: Colors.secondary,
// },
// generateButton: {
//   justifyContent: 'center',
//   alignItems: 'center',
// },
// generateButtonText: {
//   ...GlobalStyles.h4,
//   color: Colors.primary,
//   backgroundColor: '#E7F0FD',
//   paddingHorizontal: 10,
//   paddingVertical: 5,
//   borderRadius: 100,
// },
// scanButton: {
//   backgroundColor: '#fff',
//   borderRadius: 100,
//   borderColor: Colors.borderColor,
//   borderWidth: 1,
// },
// barcodeHint: {
//   ...GlobalStyles.h5,
//   color: Colors.secondary,
//   marginLeft: 10,
//   fontWeight: '400',
// },
// variantRow: {
//   flexDirection: 'row',
//   justifyContent: 'space-between',
//   alignItems: 'flex-start',
//   gap: 10,
// },
// variantList: {
//   // height: windowHeight * 0.2,
//   maxHeight: windowHeight * 0.25,
//   borderRadius: 8,
//   borderColor: Colors.borderColor,
//   borderWidth: 1,
//   paddingHorizontal: 10,
//   // paddingBottom: 10,
//   paddingTop: 16,
// },
// variantHeader: {
//   flexDirection: 'row',
//   justifyContent: 'space-between',
//   alignItems: 'center',
//   borderBottomColor: Colors.borderColor,
//   borderBottomWidth: 1,
//   paddingBottom: 10,
// },
// variantHeaderDetails: {
//   flex: 2,
//   flexDirection: 'row',
//   justifyContent: 'space-between',
//   alignItems: 'center',
// },
// variantItem: {
//   flexDirection: 'row',
//   justifyContent: 'space-between',
//   alignItems: 'center',
//   borderBottomColor: Colors.borderColor,
//   borderBottomWidth: 1,
//   paddingVertical: 10,
// },
// variantDetails: {
//   flex: 2,
//   flexDirection: 'row',
//   justifyContent: 'space-between',
//   alignItems: 'center',
// },
// variantText: {
//   ...GlobalStyles.h4,
//   color: Colors.black,
//   fontWeight: '400',
// },
// addButtonContainer: {
//   backgroundColor: '#fff',
// },
// addButton: {
//   marginHorizontal: 10,
// },
// modalContent: {
//   flexDirection: 'column',
//   gap: 8,
// },
// modalRow: {
//   flexDirection: 'row',
//   gap: 8,
// },
// });

export default EditProduct;
