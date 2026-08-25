import React, { memo } from 'react';
import {View, Text, TouchableOpacity, StyleSheet, ScrollView} from 'react-native';
import Colors from '../../contants/Colors';
import EditIcon from '../../assets/svg/Edit';
import {useGlobalStyles} from '../../contants/GlobalStyles';
import ButtonIcon from '../element/Button/ButtonIcon';
import Plus from '../../assets/svg/Plus';
import { useDimensions } from '../../utils/dimensi';

interface CustomerListHeaderProps {
  tabs: any[];
  selectedCustomer: any;
  handleSelectCustomer: (customer: any) => void;
  handleEditName: (tab: any) => void;
  handleRemoveCustomer?: (id: number) => void;
  setModalListCustomer: (visible: boolean) => void;
  handleAddCustomer: () => void;
  handleShowAllCustomer: () => void | undefined;
  addWalkIn?: () => void;
  t: any;
}

const MemoizedButtonIcon = memo(ButtonIcon);

export const CustomerListHeader: React.FC<CustomerListHeaderProps> = ({
  tabs,
  selectedCustomer,
  handleSelectCustomer,
  handleEditName,
  setModalListCustomer,
  handleRemoveCustomer,
  handleAddCustomer,
  handleShowAllCustomer,
  addWalkIn,
  t,
}) => {
  const GlobalStyles = useGlobalStyles();
    const {isTablet} = useDimensions();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', gap: 8, alignContent: 'center' }}>
          <Text style={[GlobalStyles.h3, {color: Colors.black}]}>
          {t('orders.CustomerList')} 
          </Text>
        {isTablet && <MemoizedButtonIcon customStyle={styles.addButton} handleButton={handleAddCustomer} content={<Plus stroke={Colors.white} width={8} height={8}/>} />}
        {/* <TouchableOpacity onPress={addWalkIn}
          style={{ 
            backgroundColor: Colors.tertiary
            , paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 50,
          }}
        >
          <Text
            style={[
              GlobalStyles.h5,
              {color: Colors.primary, fontWeight: '500'},
            ]}>
            {t('orders.fastGuest')}
          </Text>
        </TouchableOpacity> */}
        </View>
        <TouchableOpacity onPress={handleShowAllCustomer}
          style={{ 
            // backgroundColor: Colors.tertiary, 
            // paddingHorizontal: 12,
            // paddingVertical: 6,
            // borderRadius: 50,
          }}
        >
          <Text
            style={[
              GlobalStyles.h5,
              {color: Colors.primary, fontWeight: '500', textDecorationLine: 'underline', },
            ]}>
            {/* {t('orders.add')} */}
            Lihat Semua
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.scrollContainer}>
        <ScrollView horizontal={true} showsHorizontalScrollIndicator={false}>
          <View style={styles.tabsContainer}>
            {tabs?.map((tab, index) => {
              const isActive = tab.id === selectedCustomer?.id;
              return (
                <View key={index} style={[styles.tabItem, isActive && styles.activeTab]}>
                  <TouchableOpacity onPress={() => isActive ? handleEditName(tab) : handleSelectCustomer(tab)}>
                    <Text
                      style={[
                        styles.tabText,
                        {
                          fontWeight: isActive ? '600' : '400', 
                          color: isActive ? Colors.black : Colors.secondary,
                        },
                      ]}>
                      {tab.name}
                    </Text>
                  </TouchableOpacity>
                  {isActive && handleRemoveCustomer && (
                    <TouchableOpacity style={{marginBottom: 2}} onPress={() => handleRemoveCustomer(tab.id as number )}>
                      <Text style={{color: Colors.red, fontWeight: '600'}}>
                        x
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    marginBottom: 10,
    borderRadius: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopStartRadius: 12,
    borderTopEndRadius: 12,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  scrollContainer: {
    // paddingTop: 10,
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingBottom: 10,
  },
  tabItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 1,
    alignItems: 'center',
    padding: 10,
    backgroundColor: Colors.white,
    borderBottomColor: Colors.nonActive,
    borderBottomWidth: 0,
  },
  activeTab: {
    borderBottomColor: Colors.primary,
    borderBottomWidth: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    // padding: 10,
    backgroundColor: Colors.white,
  },
  tabText: {
    fontSize: 14,
    marginRight: 6,
  },
  addButton: {
    height: 18,
    width: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    // borderColor: Colors.primary
    backgroundColor: Colors.primary,
  }
});
