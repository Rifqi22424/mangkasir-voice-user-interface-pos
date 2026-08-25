// import {View, Text, TouchableOpacity, StatusBar} from 'react-native';
// import React, {useState, useEffect} from 'react';
// import Colors from '../../../contants/Colors';
// import {useTranslation} from 'react-i18next';
// import {useLanguage} from '../../../contexts/LanguageContext';
// import DropDownPicker from 'react-native-dropdown-picker';
// import ButtonElement from '../../../components/element/Button/Button';
// import {useNavigation} from '@react-navigation/native';
// import {StackNavigationProp} from '@react-navigation/stack';
// import {RootStackParamList} from '../../../navigation/RootParamList';
// import HeaderScreen from '../../../components/HeaderScreen/HeaderScreen';
// import {useDimensions} from '../../../utils/dimensi';
// import { useGlobalStyles } from '../../../contants/GlobalStyles';

// const ChoseLangAuth = () => {
//   const {t} = useTranslation();
//   const {isTablet} = useDimensions();
//   const navigation = useNavigation<StackNavigationProp<RootStackParamList, 'ChoseLangAuth'>>();
//   const {toggleLanguage, language, setLanguage} = useLanguage();
//   const [open, setOpen] = useState(false);
//   const [selectedLanguage, setSelectedLanguage] = useState(language);
//   const [items, setItems] = useState([
//     {label: 'English', value: 'en', icon: () => <Text>🇺🇸</Text>},
//     {label: 'Indonesia', value: 'id', icon: () => <Text>🇮🇩</Text>},
//   ]);
//   const GlobalStyles = useGlobalStyles()
//   useEffect(() => {
//     setSelectedLanguage(language);
//   }, [language]);

//   const changeLanguage = async (value: any) => {
//     setSelectedLanguage(value);
//     await setLanguage(value);
//   };

//   const handleNext = () => {
//     navigation.navigate('Onboarding');
//   };

//   return (
//     <View style={[GlobalStyles.container]}>
//       <HeaderScreen title={t('settings.language')} arrowgoBack />
//       <StatusBar barStyle="dark-content" backgroundColor={Colors.tertiary} />
//       <View
//         style={{
//           backgroundColor: Colors.white,
//           borderRadius: 16,
//           paddingHorizontal: 24,
//           paddingVertical: 16,
//         }}>
//         <Text
//           style={[
//             GlobalStyles.h3,
//             {
//               marginBottom: 12,
//             },
//           ]}>
//           {t('changeLanguage')}
//         </Text>
//         <DropDownPicker
//           open={open}
//           value={selectedLanguage}
//           items={items}
//           setOpen={setOpen}
//           setValue={setSelectedLanguage}
//           onChangeValue={changeLanguage}
//           setItems={setItems}
//           placeholder="Select a language"
//           style={{
//             borderColor: '#E5E5E5',
//             borderRadius: 12,
//             paddingHorizontal: 10,
//             marginBottom: 16,
//           }}
//           dropDownContainerStyle={{
//             borderColor: '#E5E5E5',
//             borderRadius: 12,
//           }}
//           labelStyle={[GlobalStyles.h4, {fontWeight: "400"}]}
//           iconContainerStyle={{
//             marginRight: 10,
//           }}
//           listItemContainerStyle={{
//             paddingVertical: 8,
//           }}
//         />
//       </View>
//     </View>
//   );
// };

// export default ChoseLangAuth;
