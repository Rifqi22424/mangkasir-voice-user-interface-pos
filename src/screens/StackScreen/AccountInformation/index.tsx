import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ToastAndroid,
  ScrollView,
  Platform,
  Pressable,
  Image,
  ActivityIndicator,
  Animated,
} from 'react-native';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
// import {GlobalStyles} from '../../../contants/GlobalStyles';
import ButtonElement from '../../../components/element/Button/Button';
import { useAuth } from '../../../contexts/AuthContext';
import Input from '../../../components/element/Input/Input';
import Colors from '../../../contants/Colors';
import {
  chooseImage,
  uploadImage,
} from '../../../services/ImageService/ImageServicce';
import { EditProfile, getMe } from '../../../services/Auth/AuthService';
import DatePicker from 'react-native-date-picker';
import Select from '../../../components/element/Select';
import {
  getCity,
  getDistrict,
  getProvince,
  getVillage,
} from '../../../services/province/ProvinceService';
import { User } from '../../../types/AuthInterfcae';
import { useNavigation } from '@react-navigation/native';
import usePhotoHandler from '../../../hooks/usePhotoHandler';
import ModalComponent from '../../../components/Modal/ModalComponent';
import { useTranslation } from 'react-i18next';
import { REACT_APP_BASE_URL } from '@env';
import { useGlobalStyles } from '../../../contants/GlobalStyles';
import { useOfflineMode } from '../../../contexts/OfflineMode';
import { useKeyboard } from '../../../hooks/useKeyboard';

const AccountInformation = () => {
  const [loading, setLoading] = useState(false);
  // const [imageUri, setImageUri] = useState<string | null>(null);
  // const [imageData, setImageData] = useState<string | null>(null);
  const {
    handleChooseImage,
    setOpenModalAddPhoto,
    openModalAddPhoto,
    imageData,
    imageUri,
    setImageData,
    setImageUri,
  } = usePhotoHandler();
  const [openDate, setOpenDate] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [villageCode, setVillageCode] = useState('');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [date, setDate] = useState(new Date());
  const { setUser } = useAuth();
  const [provinces, setProvinces] = useState([]);
  const [cities, setCities] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [villages, setVillages] = useState([]);
  const { t } = useTranslation();
  const { isOfflineMode } = useOfflineMode();
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [selectedVillage, setSelectedVillage] = useState('');
  const [userData, setUserData] = useState<User>();
  const GlobalStyles = useGlobalStyles();
  const { animatedHeight } = useKeyboard();

  const navigation = useNavigation();

  const fetchUser = async () => {
    setLoading(true);
    try {
      const fetchedUser = await getMe();
      setUserData(fetchedUser);
      setUser(fetchedUser);
    } catch (error) {
      console.error('Error fetching user:', error);
      ToastAndroid.show(
        t('accountInformation.fetchUserFailed'),
        ToastAndroid.SHORT,
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchUser();
  }, [t]);

  useEffect(() => {
    const fetchProvinces = async () => {
      try {
        const fetchedProvinces = await getProvince();
        setProvinces(fetchedProvinces.data.content);
      } catch (error) {
        console.error('Error fetching provinces:', error);
        ToastAndroid.show(
          t('accountInformation.fetchProvincesFailed'),
          ToastAndroid.SHORT,
        );
      }
    };

    fetchProvinces();
  }, [t]);

  useEffect(() => {
    const fetchCities = async () => {
      if (selectedProvince) {
        try {
          const fetchedCities = await getCity({
            provinceCode: selectedProvince,
          });
          setCities(fetchedCities.data.content);
        } catch (error) {
          console.error('Error fetching cities:', error);
          ToastAndroid.show(
            t('accountInformation.fetchCitiesFailed'),
            ToastAndroid.SHORT,
          );
        }
      }
    };

    fetchCities();
  }, [selectedProvince, t]);

  useEffect(() => {
    const fetchDistricts = async () => {
      if (selectedCity) {
        try {
          const fetchedDistricts = await getDistrict({
            cityCode: selectedCity,
          });
          setDistricts(fetchedDistricts.data.content);
        } catch (error) {
          console.error('Error fetching districts:', error);
          ToastAndroid.show(
            t('accountInformation.fetchDistrictsFailed'),
            ToastAndroid.SHORT,
          );
        }
      }
    };

    fetchDistricts();
  }, [selectedCity, t]);

  useEffect(() => {
    const fetchVillages = async () => {
      if (selectedDistrict) {
        try {
          const fetchedVillages = await getVillage({
            districtCode: selectedDistrict,
          });
          setVillages(fetchedVillages.data.content);
        } catch (error) {
          console.error('Error fetching villages:', error);
          ToastAndroid.show(
            t('accountInformation.fetchVillagesFailed'),
            ToastAndroid.SHORT,
          );
        }
      }
    };

    fetchVillages();
  }, [selectedDistrict, t]);

  useEffect(() => {
    if (userData) {
      setFullName(userData.userData.fullName);
      setPhone(userData.userData.phone || '');
      setAddress(userData.userData.address || '');
      setPlaceOfBirth(userData.userData.placeOfBirth || '');
      setDate(new Date(userData.userData.dateOfBirth || Date.now()));
      setSelectedProvince(
        userData?.userData?.village?.district?.city?.province?.code.toString(),
      );
      setImageData(userData?.userData?.image || '');
      setSelectedCity(
        userData?.userData?.village?.district?.city?.code.toString(),
      );
      setSelectedDistrict(
        userData?.userData?.village?.district?.code.toString(),
      );
      setSelectedVillage(userData?.userData?.village?.code.toString());
    }
  }, [userData]);

  // const handleChooseImage = useCallback(async () => {
  //   try {
  //     const image = await chooseImage();
  //     if (image) {
  //       setImageUri(image.uri);
  //       const uploadResponse = await uploadImage(image);
  //       setImageData(uploadResponse.fileUpload.name);
  //     }
  //   } catch (error) {
  //     ToastAndroid.show(
  //       t('accountInformation.chooseImageFailed'),
  //       ToastAndroid.SHORT,
  //     );
  //   }
  // }, []);

  const handleEditProfile = useCallback(async () => {
    if (isOfflineMode) {
      ToastAndroid.show(
        t('offlineMode.onlyOrdersAvailable'),
        ToastAndroid.SHORT,
      );
      return;
    }

    if (phone.length < 10) {
      ToastAndroid.show(
        t('validation.phone.minDigits', { count: 10 }),
        ToastAndroid.SHORT,
      );
      return;
    }

    const data = {
      fullName: fullName,
      phone: phone,
      image: imageData || '',
      villageCode: selectedVillage,
      placeOfBirth: placeOfBirth,
      dateOfBirth: formatDateForServer(date),
      address: address || '',
    };

    try {
      const res = await EditProfile(data);
      fetchUser();
      ToastAndroid.show(
        t('accountInformation.profileUpdated'),
        ToastAndroid.SHORT,
      );
    } catch (error) {
      console.error('Error editing profile:', error);
      ToastAndroid.show(
        t('accountInformation.profileUpdateFailed'),
        ToastAndroid.SHORT,
      );
    } finally {
      navigation.goBack();
    }
  }, [
    fullName,
    phone,
    imageData,
    selectedVillage,
    placeOfBirth,
    date,
    address,
    navigation,
    t,
    isOfflineMode,
  ]);

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  const formatDateForServer = (date: Date) => {
    const pad = (num: number) => (num < 10 ? '0' + num : num);

    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());
    const milliseconds = date.getMilliseconds().toString().padStart(6, '0');

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}.${milliseconds}`;
  };

  return (
    <View style={[GlobalStyles.container]}>
      <HeaderScreen title={t('menu.accountInformation')} arrowgoBack />
      {loading && (
        <View
          style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
        >
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      )}
      {!loading && (
        <View style={{ flex: 1 }}>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
            <View
              style={[
                GlobalStyles.innerContainer,
                {
                  flex: 1,
                  flexDirection: 'column',
                  gap: 12,
                  marginBottom: 100,
                },
              ]}
            >
              <View style={{ marginBottom: 16 }}>
                <View style={styles.imageContainer}>
                  <Image
                    source={{
                      uri:
                        imageUri ||
                        `${REACT_APP_BASE_URL}/uploads/${imageData}`,
                      // `https://mw2wdjms-8083.asse.devtunnels.ms/uploads/${imageData}`,
                    }}
                    style={styles.imagePlaceholder}
                  />
                  <TouchableOpacity
                    style={styles.addPhotoButton}
                    onPress={() => setOpenModalAddPhoto(!openModalAddPhoto)}
                  >
                    <Text style={[styles.addPhotoText, GlobalStyles.h4]}>
                      {t('changePhoto')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              <Input
                placeholder="Nama"
                value={fullName}
                onChangeText={setFullName}
              />
              <Input
                placeholder="Nomor Telepon"
                value={phone}
                onChangeText={setPhone}
              />
              <Input
                placeholder="Alamat"
                value={address}
                onChangeText={setAddress}
              />
              <Select
                selectedValue={selectedProvince}
                onValueChange={(value: string) => setSelectedProvince(value)}
                items={provinces}
                label="Pilih Provinsi"
                province
                floatingLabel
                customStyle={{}}
              />
              <Select
                selectedValue={selectedCity}
                onValueChange={(value: string) => setSelectedCity(value)}
                items={cities}
                label="Pilih Kota"
                province
                floatingLabel
                customStyle={{}}
              />
              <Select
                selectedValue={selectedDistrict}
                onValueChange={(value: string) => setSelectedDistrict(value)}
                items={districts}
                label="Pilih Kecamatan"
                province
                floatingLabel
                customStyle={{}}
              />
              <Select
                selectedValue={selectedVillage}
                onValueChange={(value: string) => setSelectedVillage(value)}
                items={villages}
                label="Pilih Desa/Kelurahan"
                province
                floatingLabel
                customStyle={{}}
              />
              <Input
                placeholder="Tempat Lahir"
                value={placeOfBirth}
                onChangeText={setPlaceOfBirth}
              />
              <View style={styles.dateFieldContainer}>
                <Text style={[GlobalStyles.h4, styles.dateFloatingLabel]}>
                  Tanggal Lahir
                </Text>
                <Pressable
                  onPress={() => setOpenDate(true)}
                  style={styles.dateButton}
                >
                  <Text style={[GlobalStyles.h4, styles.dateValueText]}>
                    {formatDate(date)}
                  </Text>
                </Pressable>
              </View>
              <DatePicker
                modal
                mode="date"
                open={openDate}
                date={date}
                onConfirm={date => {
                  setOpenDate(false);
                  setDate(date);
                }}
                onCancel={() => {
                  setOpenDate(false);
                }}
              />
            </View>
          </ScrollView>
          <View style={{ paddingHorizontal: 10, paddingBottom: 10 }}>
            <ButtonElement
              label={t('global.saveChange')}
              onPress={handleEditProfile}
            />
          </View>
          <Animated.View style={{ height: animatedHeight }} />
        </View>
      )}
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
    </View>
  );
};
const styles = StyleSheet.create({
  imageContainer: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  imagePlaceholder: {
    width: 100,
    height: 100,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 100,
  },
  addPhotoButton: {
    borderColor: Colors.subText,
    borderWidth: 1,
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  addPhotoText: {
    textAlign: 'center',
    fontWeight: '400',
  },
  dateButton: {
    borderColor: Colors.borderColor2,
    borderWidth: 1,
    paddingHorizontal: 20,
    height: 44,
    // paddingTop: 18,
    // paddingBottom: 8,
    justifyContent: 'center',
    borderRadius: 100,
  },
  dateFieldContainer: {
    position: 'relative',
  },
  dateFloatingLabel: {
    position: 'absolute',
    top: -8,
    left: 18,
    zIndex: 2,
    backgroundColor: Colors.white,
    paddingHorizontal: 4,
    color: Colors.primary,
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
  dateValueText: {
    fontWeight: '400',
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
});

export default AccountInformation;
