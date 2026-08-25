import { View, Text, TouchableOpacity, StatusBar } from 'react-native';
import React, { useState, useEffect } from 'react';
import Colors from '../../../contants/Colors';
import { GlobalStyles } from '../../../contants/GlobalStyles';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../contexts/LanguageContext';
import DropDownPicker from 'react-native-dropdown-picker';
import ButtonElement from '../../../components/element/Button/Button';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../../navigation/RootParamList';
import { useDimensions } from '../../../utils/dimensi';

const ChoseLang = () => {
  const { t } = useTranslation();
  const { isTablet } = useDimensions();
  const navigation =
    useNavigation<StackNavigationProp<RootStackParamList, 'ChoseLang'>>();
  const { toggleLanguage, language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState(language);
  const [items, setItems] = useState([
    // {label: 'English', value: 'en', icon: () => <Text>🇬🇧</Text>},
    // { label: 'English', value: 'en', icon: () => <Text>🇺🇸</Text> },
    { label: 'Indonesia', value: 'id', icon: () => <Text>🇮🇩</Text> },
  ]);

  // Update selectedLanguage when context language changes
  useEffect(() => {
    setSelectedLanguage(language);
  }, [language]);

  const changeLanguage = async (value: any) => {
    setSelectedLanguage(value);
    await setLanguage(value);
  };

  const handleNext = () => {
    navigation.navigate('Onboarding');
  };

  return (
    <View
      style={[
        GlobalStyles.container,
        {
          backgroundColor: Colors.primary,
          justifyContent: 'center',
          alignItems: 'center',
        },
      ]}
    >
      <StatusBar barStyle="dark-content" backgroundColor={Colors.primary} />
      <View
        style={{
          backgroundColor: Colors.white,
          borderRadius: 16,
          paddingHorizontal: 24,
          paddingVertical: 16,
          width: isTablet ? 377 : '100%',
        }}
      >
        <Text
          style={[
            GlobalStyles.h1,
            {
              color: Colors.black,
              fontSize: 16,
              marginBottom: 12,
            },
          ]}
        >
          {t('changeLanguage')}
        </Text>
        <DropDownPicker
          open={open}
          value={selectedLanguage}
          items={items}
          setOpen={setOpen}
          setValue={setSelectedLanguage}
          onChangeValue={changeLanguage}
          setItems={setItems}
          placeholder="Select a language"
          style={{
            borderColor: Colors.borderColor2,
            borderRadius: open ? 12 : 100,
            paddingHorizontal: 10,
            marginBottom: 16,
          }}
          dropDownContainerStyle={{
            borderColor: Colors.borderColor2,
            borderRadius: 12,
          }}
          labelStyle={{
            fontSize: 16,
            color: Colors.black,
          }}
          iconContainerStyle={{
            marginRight: 10,
          }}
          listItemContainerStyle={{
            paddingVertical: 8,
          }}
        />
        <ButtonElement label="Ok" onPress={handleNext} />
      </View>
    </View>
  );
};

export default ChoseLang;
