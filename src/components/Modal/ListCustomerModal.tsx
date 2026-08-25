import React, {useState, useMemo, useCallback} from 'react';
import {
  FlatList,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  Dimensions,
  Platform,
  Animated,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ModalComponent from './ModalComponent';
import {debounce} from 'lodash';
import Input from '../element/Input/Input';
import TabListCustomer from './ListCustomerItem';
import { useKeyboard } from '../../hooks/useKeyboard';

const ListCustomerModal = ({
  modalVisible,
  setModalVisible,
  tabs,
  removeTab,
  navigateToTab,
  handleSelectCustomer,
}: any) => {
  const [searchText, setSearchText] = useState('');
  const {t} = useTranslation();
  const windowHeight = Dimensions.get('window').height;
  const { animatedHeight } = useKeyboard();

  const filteredTabs = useMemo(() => {
    if (!searchText) return tabs;
    return tabs.filter((tab: any) =>
      tab.name.toLowerCase().includes(searchText.toLowerCase()),
    );
  }, [tabs, searchText]);

  const handleSearchTab = useCallback(
    debounce((text: string) => {
      setSearchText(text);
    }, 500),
    [],
  );

  return (
    <ModalComponent
      customstyle={{}}
      title={t('orders.CustomerList')}
      setModalOpen={setModalVisible}
      modalOpen={modalVisible}>
      <View style={[styles.container]}>
        <Input
          placeholder={t('global.search')}
          onChangeText={handleSearchTab}
        />
        <View style={styles.listContainer}>
          <FlatList
            data={filteredTabs}
            keyExtractor={item => item.id.toString()}
            renderItem={({item}) => (
              <TabListCustomer
                item={item}
                handleSelectCustomer={() => handleSelectCustomer(item)}
                removeTab={removeTab}
              />
            )}
            contentContainerStyle={styles.listContent}
            style={styles.flatList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
            scrollEnabled={true}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={5}
          />
        </View>
        <Animated.View style={{ height: animatedHeight }} />
      </View>
    </ModalComponent>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  searchInput: {
    marginBottom: 10,
  },
  listContainer: {
    maxHeight: 350,
    height: 350,
  },
  flatList: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 10,
  },
});

export default ListCustomerModal;
