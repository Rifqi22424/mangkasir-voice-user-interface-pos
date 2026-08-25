import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Platform,
  StyleSheet,
  TextInput,
  ToastAndroid,
  Button,
  Image,
  Switch,
  Animated,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import ModalComponent from '../../../components/Modal/ModalComponent';
import Select from '../../../components/element/Select';
import ButtonElement from '../../../components/element/Button/Button';
import ButtonIcon from '../../../components/element/Button/ButtonIcon';
import Input from '../../../components/element/Input/Input';

import Colors from '../../../contants/Colors';
import { GlobalStyles } from '../../../contants/GlobalStyles';

import ScanIcon from '../../../assets/svg/Scan';
import Plus from '../../../assets/svg/Plus';

import { formStyles } from './formStyles';
import useAddProduct from '../../../hooks/useAddProduct';
import { useDimensions, windowWidth } from '../../../utils/dimensi';
import { useTranslation } from 'react-i18next';
import { useCurrency } from '../../../contexts/CurrencyContext';
import { RootStackParamList } from '../../../navigation/RootParamList';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboard } from '../../../hooks/useKeyboard';

type AddProductScreenRouteProp = RouteProp<RootStackParamList, 'AddProduct'>;

const AddProduct = ({ open, setOpen }: { open?: boolean; setOpen?: any }) => {
  const styles = formStyles;
  const { isTablet } = useDimensions();
  const {
    nameProduct,
    setNameProduct,
    price,
    cost,
    setPrice,
    unit,
    setUnit,
    barcode,
    setBarcode,
    selectedCategory,
    setSelectedCategory,
    variants,
    nameVariant,
    setNameVariant,
    priceVariant,
    categoryState,
    setPriceVariant,
    skuVariant,
    setSkuVariant,
    openModalAddVariant,
    setOpenModalAddVariant,
    openModalAddCategory,
    setOpenModalAddCategory,
    categoryName,
    setCategoryName,
    handleAddCategory,
    handleAddProduct,
    navigation,
    handleAddProductVariant,
    handleGenerateBarcode,
    handleVariantProductDelete,
    imageUri,
    handleChooseImage,
    imageData,
    loading,
    sku,
    setSku,
    selection,
    setSelection,
    costSelection,
    handleChangeText,
    handleCostChangeText,
    // setRawPrice,
    // rawPrice,
    isOfflineMode,
    openModalAddPhoto,
    setOpenModalAddPhoto,
    qty,
    setQty,
    isStock,
    setIsStock,
    necessaryFields,
  } = useAddProduct();
  const [showMore, setShowMore] = useState(false);
  const { t } = useTranslation();
  const { currency } = useCurrency();
  const route = useRoute<AddProductScreenRouteProp>();
  const { animatedHeight } = useKeyboard();

  useEffect(() => {
    if (route.params?.barcode) {
      setBarcode(route.params.barcode);
    }
  }, [route.params?.barcode]);

  useEffect(() => {
    if (categoryState.categories.length > 0 && selectedCategory === undefined) {
      const uncategorized = categoryState.categories.find((cat) => cat.name.toLowerCase() === "uncategorized") 
      if (uncategorized?.id != null) {
        setSelectedCategory(uncategorized.id);
      }
    };
  }, [categoryState.categories])

  const isKeyboardVisible = useKeyboard();

  const categoryInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (openModalAddCategory) {
      const timer = setTimeout(() => {
        categoryInputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [openModalAddCategory]);

  const handleProductTablet = useCallback(() => {
    handleAddProduct();
    // if (isTablet) {
    //   setOpen(false);
    // }
  }, [handleAddProduct, isTablet, setOpen]);

  // const handleChangeText = (value: any) => {
  //   const cleanValue = value.replace(/[^0-9]/g, '');
  //   const formattedValue = new Intl.NumberFormat('en-US', {
  //     style: 'currency',
  //     currency: 'USD',
  //   }).format(Number(cleanValue) / 100);
  //   setPrice(formattedValue);
  //   if (formattedValue == '$0.00') {
  //     setPrice('');
  //   }
  // };

  // const handleChangeText = (value: any) => {
  //   const formattedValue =
  //     currency === 'IDR'
  //       ? formatToIDRCurrency(value)
  //       : formatToUSDCurrency(value);
  //   setPrice(formattedValue);
  // };

  return (
    <SafeAreaView
      style={[
        GlobalStyles.container,
        {
          paddingHorizontal: isTablet ? 0 : windowWidth * 0.02,
        },
      ]}
    >
      {!isTablet && <HeaderScreen title={t('form.addProduct')} arrowgoBack />}
      <View style={{ flex: 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={{ paddingBottom: 120 }}
          style={[
            styles.scrollView,
            {
              borderRadius: isTablet ? 0 : 16,
            },
          ]}
        >
          <View style={styles.keyboardAvoidingView}>
            <View style={styles.imageContainer}>
              {/* <View style={styles.imagePlaceholder} /> */}
              <View
                style={{
                  flex: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                {imageUri ? (
                  <Image
                    source={{
                      uri: imageUri,
                    }}
                    style={styles.imagePlaceholder}
                  />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Image
                      style={{ width: 58, height: 58 }}
                      source={require('../../../assets/images/empty-photo.png')}
                    />
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={styles.addPhotoButton}
                onPress={() => setOpenModalAddPhoto(!openModalAddPhoto)}
              >
                <Text style={styles.addPhotoText}>
                  {imageUri ? t('form.changePhoto') : t('form.addPhoto')}
                </Text>
              </TouchableOpacity>
            </View>
             {showMore && (
            <Input
              placeholder="SKU"
              value={sku}
              onChangeText={setSku}
              type="default"
            />
            )}
            <Input
              placeholder={`${t('form.productName')} *`}
              value={nameProduct}
              onChangeText={setNameProduct}
              type="default"
            />
                        <View style={styles.selectRow}>
              <Select
                label={`${t('form.category')}`}
                selectedValue={selectedCategory}
                onValueChange={(value: number) => setSelectedCategory(value)}
                items={categoryState.categories}
                floatingLabel
                customStyle={[
                  styles.flex1,
                  {
                    // paddingLeft: 12,
                    // fontSize: 14,
                  },
                ]}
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
              {showMore && (
                <Input
                  placeholder={t('form.inputCost')}
                  value={cost}
                  selection={costSelection}
                  type="numeric"
                  onChangeText={handleCostChangeText}
                  outerCustomStyle={{ flex: 1 }}
                />
              )}
              <Input
                placeholder={`${t('form.inputPrice')} *`}
                value={price}
                selection={selection}
                type="numeric"
                onChangeText={handleChangeText}
                outerCustomStyle={{ flex: 1 }}
              />
            </View>
            {showMore && (
            <Input
              placeholder={t('form.unit')}
              value={unit}
              onChangeText={setUnit}
              hint='Contoh: pcs/ kg/ pasang'
              type="default"
            />
            )}
            {/* <Input
            placeholder={t('form.quantity')}
            value={qty}
            onChangeText={setQty}
            type="numeric"
          /> */}
            {/* <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 20,
                paddingVertical: 10,
                borderWidth: 1,
                borderColor: Colors.borderColor,
                borderRadius: 100,
              }}
            >
              <Text
                style={{
                  ...GlobalStyles.h4,
                  color: Colors.black,
                  fontFamily: 'Inter-Regular',
                }}
              >
                {t('form.trackStock')}
              </Text>
              <Switch
                value={isStock}
                onValueChange={setIsStock}
                trackColor={{ false: Colors.borderColor, true: Colors.primary }}
                thumbColor={isStock ? '#fff' : '#f4f3f4'}
              />
            </View>
            <Text style={styles.barcodeHint}>{t('form.isStockHint')}</Text> */}
            {showMore && (
            <><View style={styles.codeRow}>
              {/* <View style={styles.codeInputContainer}>
                <TextInput
                  placeholderTextColor={Colors.secondary}
                  style={[styles.transparentBorder, styles.codeInput]}
                  value={barcode}
                  onChangeText={setBarcode}
                  placeholder={`${t('form.barcode')}`}
                />
                <TouchableOpacity
                  style={styles.generateButton}
                  onPress={handleGenerateBarcode}
                >
                  <Text style={styles.generateButtonText}>Generate</Text>
                </TouchableOpacity>
              </View> */}
              <View style={{ flex: 1 }}>
                <Input
                  placeholder={t('form.barcode')}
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
                    screenType: 'add',
                  })
                }
              />
            </View>
            <Text style={styles.barcodeHint}>{t('form.noHaveBarcode')}</Text>
            </>
            )}
             <TouchableOpacity
              onPress={() => setShowMore(v => !v)}
              style={{ alignItems: 'center', paddingVertical: 8 }}
            >
              <Text style={{ color: Colors.primary, fontFamily: 'Inter-SemiBold', fontSize: 14 }}>
                {showMore ? '\u2303  Tampilkan Lebih Sedikit' : '\u2304  Tampilkan Lebih Banyak'}
              </Text>
            </TouchableOpacity>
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
              {variants.map((variant, index) => (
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
            </ScrollView>
            <ButtonIcon
              content={<Plus width={16} stroke="#8C8C8C" />}
              handleButton={() => setOpenModalAddVariant(true)}
              customStyle={styles.iconButton}
            />
          </View> */}
          </View>
        </ScrollView>
      <View style={[styles.addButtonContainer, { borderBottomStartRadius: isTablet ? 16 : 0,
            borderBottomEndRadius: isTablet ? 16 : 0, }]}>
        <ButtonElement
          onPress={handleProductTablet}
          customStyle={styles.addButton}
          label={t('form.add')}
          loading={loading}
          disabled={necessaryFields}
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
            placeholder={t('form.name')}
            ref={categoryInputRef}
            value={categoryName}
            hint='Contoh: Makanan'
            onChangeText={setCategoryName}
          />
          <ButtonElement
            label={t('form.add')}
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
              keyboardType="numeric"
              onChangeText={setPriceVariant}
              value={priceVariant}
              placeholder="Harga"
              placeholderTextColor={Colors.borderColor2}
              style={[styles.flex1, GlobalStyles.input]}
            />
            <TextInput
              onChangeText={setSkuVariant}
              value={skuVariant}
              placeholder="SKU"
              placeholderTextColor={Colors.borderColor2}
              style={[styles.flex1, GlobalStyles.input]}
            />
          </View>
          <ButtonElement
            label="Tambah Varian"
            onPress={handleAddProductVariant}
          />
          {/* {variants &&
            variants.map((variant, index) => (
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
            ))} */}
        </View>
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

export default AddProduct;
