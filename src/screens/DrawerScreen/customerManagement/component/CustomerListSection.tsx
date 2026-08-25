import React from 'react';
import {useTranslation} from 'react-i18next';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {GlobalStyles} from '../../../../contants/GlobalStyles';
import Colors from '../../../../contants/Colors';
import {CustomerInterface} from '../../../../services/customerService/CustomerService';
import {useDimensions} from '../../../../utils/dimensi';

interface CustomerListSectionProps {
  data: CustomerInterface[];
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  onPressItem: (item: CustomerInterface) => void;
}

const CustomerListSection: React.FC<CustomerListSectionProps> = ({
  data,
  refreshing,
  onRefresh,
  onPressItem,
}) => {
  const {t} = useTranslation();
  const {isTablet} = useDimensions();

  const colName = isTablet
    ? {flex: 3, paddingRight: 10}
    : {flex: 2, paddingRight: 10};
  const colPhone = isTablet
    ? {flex: 2, paddingRight: 10}
    : {flex: 2, paddingRight: 10};
  const colAddress = isTablet ? {flex: 4} : {flex: 3};

  const renderItem = ({item}: {item: CustomerInterface}) => (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPressItem(item)}
      style={{
        flexDirection: 'row',
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#F5F5F5',
        alignItems: 'center',
      }}>
      <View style={colName}>
        <Text
          style={[GlobalStyles.h4, {fontFamily: 'Inter-SemiBold'}]}
          numberOfLines={1}>
          {item.name || ''}
        </Text>
      </View>
      <View style={colPhone}>
        <Text
          style={[
            GlobalStyles.h4,
            {color: '#737373', fontFamily: 'Inter-Regular'},
          ]}
          numberOfLines={1}>
          {item.phone || ''}
        </Text>
      </View>
      <View style={colAddress}>
        <Text
          style={[
            GlobalStyles.h4,
            {color: '#737373', fontFamily: 'Inter-Regular'},
          ]}
          numberOfLines={2}
          ellipsizeMode="tail">
          {item.address || ''}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[GlobalStyles.innerContainer]}>
      <Text style={[GlobalStyles.h3, {paddingBottom: 16}]}>
        {t('customerManagement.listTitle')}
      </Text>

      <ScrollView
        horizontal={false}
        showsHorizontalScrollIndicator={false}
        style={{flex: 1, borderRadius: 16, overflow: 'hidden'}}>
        <View style={{width: '100%', paddingBottom: 20}}>
          {/* Header row */}
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: '#F9FAFB',
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderBottomWidth: 1,
              borderBottomColor: '#F5F5F5',
            }}>
            <View style={colName}>
              <Text style={[GlobalStyles.h4, {fontFamily: 'Inter-SemiBold'}]}>
                {t('customerManagement.colName')}
              </Text>
            </View>
            <View style={colPhone}>
              <Text style={[GlobalStyles.h4, {fontFamily: 'Inter-SemiBold'}]}>
                {t('customerManagement.colPhone')}
              </Text>
            </View>
            <View style={colAddress}>
              <Text style={[GlobalStyles.h4, {fontFamily: 'Inter-SemiBold'}]}>
                {t('customerManagement.colAddress')}
              </Text>
            </View>
          </View>

          <FlatList
            data={data}
            keyExtractor={(item, index) =>
              item.id != null ? String(item.id) : String(index)
            }
            renderItem={renderItem}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            scrollEnabled={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[Colors.primary]}
                tintColor={Colors.primary}
              />
            }
            ListEmptyComponent={
              refreshing ? null : (
                <View
                  style={{
                    paddingVertical: 40,
                    alignItems: 'center',
                  }}>
                  <Text
                    style={[
                      GlobalStyles.h4,
                      {color: Colors.secondary, fontFamily: 'Inter-Regular'},
                    ]}>
                    {t('customerManagement.emptyData')}
                  </Text>
                </View>
              )
            }
            contentContainerStyle={{paddingBottom: 50}}
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default CustomerListSection;
