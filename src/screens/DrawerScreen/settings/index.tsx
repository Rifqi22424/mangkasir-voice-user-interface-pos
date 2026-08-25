import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Modal,
} from 'react-native';
import React from 'react';
import { GlobalStyles, useGlobalStyles } from '../../../contants/GlobalStyles';
import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
import InventoryIcon from '../../../assets/svg/InventoryIcon';
import Colors from '../../../contants/Colors';
import {
  CompositeNavigationProp,
  useNavigation,
} from '@react-navigation/native';
import { DrawerNavigationProp } from '@react-navigation/drawer';
import { StackNavigationProp } from '@react-navigation/stack';
import UserIcon from '../../../assets/svg/UserIcon';
import { useTranslation } from 'react-i18next';
import GeneralIcon from '../../../assets/svg/GeneralIcon';
import { useOfflineMode } from '../../../contexts/OfflineMode';
import useFetchProducts from '../../../services/Product/useFetchProduct';
import { ActivityIndicator } from 'react-native';
import {
  MainDrawerParamList,
  RootStackParamList,
} from '../../../navigation/RootParamList';
import { FontSizeClass, useFontSize } from '../../../contexts/FontSizeContext';
import { usePermissionCheck } from '../../../hooks/usePermissionCheck';
import { useLanguage } from '../../../contexts/LanguageContext';
import SettingsGeneralSection from './components/SettingsGeneralSection';
import SettingsLinkSection from './components/SettingsLinkSection';
import SettingsOptionModal, {
  SettingsOptionItem,
} from './components/SettingsOptionModal';

type SettingsNavigationProp = CompositeNavigationProp<
  DrawerNavigationProp<MainDrawerParamList, 'Setting'>,
  StackNavigationProp<RootStackParamList>
>;

const Setting = () => {
  const navigation = useNavigation<SettingsNavigationProp>();
  const { t } = useTranslation();
  const {
    isOfflineMode,
    toggleOfflineMode,
    loading: offlineModeLoading,
  } = useOfflineMode();
  const { loadingSync } = useFetchProducts();
  const GlobalStyles = useGlobalStyles();
  const { canManageStore } = usePermissionCheck();
  const navigateTo = React.useCallback(
    (route: keyof RootStackParamList) => {
      navigation.navigate(route as never);
    },
    [navigation],
  );
  const { fontSizeClass, setFontSizeClass } = useFontSize();
  const [showFontSizeModal, setShowFontSizeModal] = React.useState(false);
  const [showLanguageModal, setShowLanguageModal] = React.useState(false);
  const fontSelectItems = React.useMemo<SettingsOptionItem[]>(
    () => [
      {
        id: 'small',
        name: t('settings.fontSmall', { defaultValue: 'Small' }),
      },
      {
        id: 'medium',
        name: t('settings.fontMedium', { defaultValue: 'Medium' }),
      },
      {
        id: 'large',
        name: t('settings.fontLarge', { defaultValue: 'Large' }),
      },
    ],
    [t],
  );

  const handleFontSizeChange = React.useCallback(
    (value: string) => {
      if (value) {
        setFontSizeClass(value as FontSizeClass);
        setShowFontSizeModal(false);
      }
    },
    [setFontSizeClass],
  );

  // Language state
  const { language, setLanguage } = useLanguage();
  const languageSelectItems = React.useMemo<SettingsOptionItem[]>(
    () => [
      {
        id: 'en',
        name: t('settings.languageEnglish', { defaultValue: 'English' }),
      },
      {
        id: 'id',
        name: t('settings.languageIndonesian', { defaultValue: 'Indonesia' }),
      },
    ],
    [t],
  );

  const handleLanguageChange = React.useCallback(
    async (value: string) => {
      if (value) {
        await setLanguage(value);
        setShowLanguageModal(false);
      }
    },
    [setLanguage],
  );

  const selectedFontLabel = React.useMemo(() => {
    return (
      fontSelectItems.find(item => item.id === fontSizeClass)?.name ||
      t('settings.fontSmall', { defaultValue: 'Small' })
    );
  }, [fontSelectItems, fontSizeClass, t]);

  const selectedLanguageLabel = React.useMemo(() => {
    return (
      languageSelectItems.find(item => item.id === language)?.name ||
      t('settings.languageIndonesian', { defaultValue: 'Indonesia' })
    );
  }, [languageSelectItems, language, t]);

  const menuPOS = React.useMemo<
    Array<{
      title: string;
      route: keyof RootStackParamList;
      requiresPermission?: boolean;
    }>
  >(
    () => [
      {
        title: t('global.tax'),
        route: 'Tax',
        requiresPermission: true,
      },
      {
        title: t('global.discount'),
        route: 'Discount',
        requiresPermission: true,
      },
      {
        title: 'Printer',
        route: 'Printer',
      },
    ],
    [t],
  );

  // Filter menu POS berdasarkan permission
  const filteredMenuPOS = React.useMemo(() => {
    return menuPOS.filter(item => {
      if (item.requiresPermission) {
        return canManageStore();
      }
      return true;
    });
  }, [menuPOS, canManageStore]);

  const menuAkun = React.useMemo<
    Array<{ title: string; route: keyof RootStackParamList }>
  >(
    () => [
      {
        title: t('settings.AccountInformation'),
        route: 'AccountInformation',
      },
      {
        title: t('settings.ChangePassword'),
        route: 'ResetPassword',
      },
    ],
    [t],
  );

  const openFontSizeModal = React.useCallback(
    () => setShowFontSizeModal(true),
    [],
  );

  const closeFontSizeModal = React.useCallback(
    () => setShowFontSizeModal(false),
    [],
  );

  const openLanguageModal = React.useCallback(
    () => setShowLanguageModal(true),
    [],
  );

  const closeLanguageModal = React.useCallback(
    () => setShowLanguageModal(false),
    [],
  );

  // const generalSettings = [
  //   {
  //     title: t('settings.language'),
  //     to: '/Language',
  //   },
  //   {
  //     title: t('settings.theme'),
  //     to: '/Theme',
  //   },
  // ]

  return (
    <View style={[GlobalStyles.container]}>
      <HeaderScreen title={t('settings.settings')} menuOnly />
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.sectionList}>
          <SettingsLinkSection
            title={t('settings.account')}
            icon={<UserIcon />}
            items={menuAkun}
            onNavigate={navigateTo}
            textStyle={GlobalStyles.text}
          />

          <SettingsGeneralSection
            title={"Umum"}
            icon={<GeneralIcon />}
            offlineModeLabel={t('settings.offlineMode')}
            statusOnLabel={t('settings.statusOn')}
            statusOffLabel={t('settings.statusOff')}
            fontSizeLabel={t('settings.fontSize')}
            changeLanguageLabel={t('changeLanguage')}
            selectedFontLabel={selectedFontLabel}
            selectedLanguageLabel={selectedLanguageLabel}
            isOfflineMode={isOfflineMode}
            offlineModeLoading={!!offlineModeLoading}
            onToggleOfflineMode={toggleOfflineMode}
            onPressFontSize={openFontSizeModal}
            onPressLanguage={openLanguageModal}
            textStyle={GlobalStyles.text}
          />

          <SettingsLinkSection
            title={'Kasir & Penjualan'}
            icon={<InventoryIcon />}
            items={filteredMenuPOS}
            onNavigate={navigateTo}
            textStyle={GlobalStyles.text}
          />
        </View>
      </ScrollView>
      <Modal
        transparent={true}
        animationType="fade"
        visible={loadingSync || offlineModeLoading}
      >
        <View style={styles.modalBackground}>
          <View style={styles.modalContainer}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>
              {loadingSync
                ? t('settings.syncLoading')
                : t('offlineMode.processing', {
                    defaultValue: 'Processing...',
                  })}
            </Text>
          </View>
        </View>
      </Modal>

      <SettingsOptionModal
        visible={showFontSizeModal}
        onClose={closeFontSizeModal}
        items={fontSelectItems}
        selectedId={fontSizeClass}
        onSelect={handleFontSizeChange}
        textStyle={GlobalStyles.text}
      />

      <SettingsOptionModal
        visible={showLanguageModal}
        onClose={closeLanguageModal}
        items={languageSelectItems}
        selectedId={language}
        onSelect={handleLanguageChange}
        textStyle={GlobalStyles.text}
      />
    </View>
  );
};
const styles = StyleSheet.create({
  sectionList: {
    gap: 10,
  },
  modalBackground: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContainer: {
    width: 300,
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 10,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: Colors.primary,
  },
});
export default Setting;
