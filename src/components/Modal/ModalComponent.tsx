import {View, Text, Modal, StyleSheet, TouchableWithoutFeedback, Platform, Animated} from 'react-native';
import React from 'react';
import ButtonIcon from '../element/Button/ButtonIcon';
import Plus from '../../assets/svg/Plus';
import {useDimensions} from '../../utils/dimensi';
import {Dimensions} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useKeyboard } from '../../hooks/useKeyboard';

interface ModalComponentProps {
  title: string;
  modalOpen?: boolean;
  setModalOpen?: (visible: boolean) => void;
  customstyle?: any;
  children?: any;
  showCloseButton?: boolean;
  showTitle?: boolean; 
  closeOnBackdropPress?: boolean;
  closeOnBackPress?: boolean;
  placement?: 'bottom' | 'center';
}

const ModalComponent: React.FC<ModalComponentProps> = ({
  title,
  modalOpen = false,
  setModalOpen,
  children,
  customstyle,
  showCloseButton = true,
  showTitle = true,
  closeOnBackdropPress = true, 
  closeOnBackPress = true,
  placement = 'bottom',
}) => {
  const {isTablet} = useDimensions();
  const { animatedHeight } = useKeyboard();

  const styles = StyleSheet.create({
    modalOverlay: {
      height: '100%',
      width: '100%',
    },
    modalTitle: {
      color: '#fff',
      fontSize: 18,
    },
    modalBody: {
      paddingVertical: 10,
    },
    modalContent: {
      width: isTablet ? 377 : '100%',
      alignSelf: 'center',
      backgroundColor: '#fff',
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      borderRadius: 16,
      paddingHorizontal: 24,
      paddingVertical: 14,
      maxHeight: Platform.OS === 'ios' ? '90%' : '100%',
      flexShrink: 1,
    },
  });

  return (
    <Modal
      animationType="slide"
      visible={modalOpen}
      transparent={true}
      onRequestClose={() => {
        if (closeOnBackPress) {
          setModalOpen?.(false);
        }
      }}
    >
      <View style={{flex: 1}}>
        <TouchableWithoutFeedback 
          onPress={() => closeOnBackdropPress && setModalOpen?.(false)}
        >
          <View
            style={[
              StyleSheet.absoluteFillObject,
              {
                backgroundColor: 'rgba(0,0,0,0.5)',
              },
            ]}
          />
        </TouchableWithoutFeedback>
        <View
          style={{
            flex: 1,
            margin: 8,
            // backgroundColor: "red",
            overflow: 'hidden',
            justifyContent: placement === 'center' ? 'center' : 'flex-end',
          }}
          pointerEvents="box-none">
          <SafeAreaView
            style={[
              styles.modalContent,
              {
                marginBottom: placement === 'bottom' ? 16 : 0,
                height: 'auto',
              },
              customstyle ? customstyle : undefined, // Safe way to apply customstyle
            ]}>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: showTitle ? 16 : 0,
            }}>
            {showTitle && (<Text
              style={{
                ...styles.modalTitle,
                color: '#000',
              }}>
              {title}
            </Text>)}
            {showCloseButton && (
              <ButtonIcon
              handleButton={() => setModalOpen?.(false)}
              content={
                <View
                style={{
                  transform: [{rotate: '45deg'}],
                }}>
                  <Plus width={16} height={16} />
                </View>
              }
              />
            )}
          </View>
          {children}
        </SafeAreaView>
        </View>
        <Animated.View style={{ height: animatedHeight }} />
      </View>
    </Modal>
  );
};

export default ModalComponent;
