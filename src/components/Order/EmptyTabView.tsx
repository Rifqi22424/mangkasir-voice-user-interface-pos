import React from 'react';
import {View, Text, StyleSheet, ActivityIndicator} from 'react-native';
import ButtonIcon from '../element/Button/ButtonIcon';
import Plus from '../../assets/svg/Plus';
import Colors from '../../contants/Colors';

interface EmptyTabViewProps {
  setModalOpenAddCustomer: (visible: boolean) => void;
  label?: string;
  isLoading?: boolean;
}

export const EmptyTabView: React.FC<EmptyTabViewProps> = ({
  setModalOpenAddCustomer,
  label,
  isLoading = false,
}) => (
  <View style={styles.emptyContainer}>
    {isLoading && <ActivityIndicator size="large" color={Colors.primary} />}
    <Text style={styles.emptyText}>{label}</Text>
    <View style={styles.addButtonContainer}>
      <ButtonIcon
        customStyle={styles.addButtonIcon}
        handleButton={() => setModalOpenAddCustomer(true)}
        content={<Plus width={16} stroke="white" />}
      />
    </View>
  </View>
);

const styles = StyleSheet.create({
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#333',
  },
  addButtonContainer: {
    position: 'absolute',
    bottom: 10,
    right: 10,
  },
  addButtonIcon: {
    width: 42,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
});
