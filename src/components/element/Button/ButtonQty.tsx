import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
  Alert,
} from 'react-native';
import { GlobalStyles } from '../../../contants/GlobalStyles';
import Plus from '../../../assets/svg/Plus';
import Colors from '../../../contants/Colors';

interface ButtonQtyProps {
  quantity: number;
  setQuantity: (quantity: number) => void;
  maxQuantity?: number;
  minQuantity?: number;
  showInput?: boolean;
}

const ButtonQty: React.FC<ButtonQtyProps> = ({
  quantity,
  setQuantity,
  maxQuantity = 9999,
  minQuantity = 0,
  showInput = true,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempValue, setTempValue] = useState(quantity.toString());
  const inputRef = useRef<TextInput>(null);
  const [hasFocusedOnce, setHasFocusedOnce] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setTempValue(quantity.toString());
    }
  }, [quantity, isEditing]);

  const handleFocus = () => {
    setIsEditing(true);
    // setTempValue(quantity.toString());
    setHasFocusedOnce(true);

  };

  // Handle manual input
  const handleInputSubmit = () => {
    const newQuantity = parseInt(tempValue);
    setHasFocusedOnce(false);

    if (isNaN(newQuantity)) {
      Alert.alert('Invalid Input', 'Please enter a valid number');
      setTempValue(quantity.toString());
      setIsEditing(false);
      return;
    }

    if (newQuantity < minQuantity) {
      Alert.alert('Invalid Quantity', `Minimum quantity is ${minQuantity}`, [
        {
          text: 'OK',
          onPress: () => {
            setTempValue(minQuantity.toString());
            setQuantity(minQuantity);
          },
        },
      ]);
    } else if (newQuantity > maxQuantity) {
      Alert.alert('Invalid Quantity', `Maximum quantity is ${maxQuantity}`, [
        {
          text: 'OK',
          onPress: () => {
            setTempValue(maxQuantity.toString());
            setQuantity(maxQuantity);
          },
        },
      ]);
    } else {
      setQuantity(newQuantity);
    }

    setIsEditing(false);
  };

  // Handle input cancel
  const handleInputCancel = () => {
    setTempValue(quantity.toString());
    setIsEditing(false);
  };

  const handleBlur = () => {
    handleInputSubmit();
  };

  // Handle increment
  const handleIncrement = () => {
    if (quantity < maxQuantity) {
      setQuantity(quantity + 1);
    } else {
      Alert.alert('Maximum Reached', `Maximum quantity is ${maxQuantity}`);
    }
  };

  // Handle decrement
  const handleDecrement = () => {
    if (quantity > minQuantity) {
      setQuantity(quantity - 1);
    } else {
      Alert.alert('Minimum Reached', `Minimum quantity is ${minQuantity}`);
    }
  };

  // Handle input focus
  // const handleInputFocus = () => {
  //   setIsEditing(true);
  //   setTempValue(quantity.toString());
  //   setTimeout(() => {
  //     inputRef.current?.focus();
  //     // inputRef.current?.selectAll();
  //   }, 100);
  // };

  return (
    <View style={styles.quantityControl}>
      {/* Decrement Button */}
      <Pressable
        style={[
          styles.buttonQty,
          quantity <= minQuantity && styles.buttonDisabled,
        ]}
        onPress={handleDecrement}
        disabled={quantity <= minQuantity}
      >
        <View
          style={[
            styles.minusIcon,
            quantity <= minQuantity && styles.iconDisabled,
          ]}
        />
      </Pressable>

      {/* Quantity Display/Input */}
      <View style={styles.quantityContainer}>
        {/* {showInput ? (
          <>
            {isEditing ? (
              <TextInput
                ref={inputRef}
                style={[GlobalStyles.h4, 
                  // styles.quantityInput
                  {paddingVertical: 0, lineHeight: 20, includeFontPadding: false, height: 24, color: 'black'}
                ]}
                value={tempValue}
                onChangeText={setTempValue}
                keyboardType="numeric"
                selectTextOnFocus={true}
                onSubmitEditing={handleInputSubmit}
                onBlur={handleInputCancel}
                maxLength={4}
                textAlign="center"
              />
            ) : (
              <Pressable
                onPress={handleInputFocus}
                style={styles.quantityPressable}>
                <Text style={[GlobalStyles.h4, styles.quantityText]}>
                  {quantity}
                </Text>
              </Pressable>
            )}
          </>
        ) : (
          <Text style={[GlobalStyles.h4, styles.quantityText]}>{quantity}</Text>
        )} */}

        {showInput ? (
          <>
            {isEditing ? (
              <TextInput
                ref={inputRef}
                style={[
                  GlobalStyles.h4,
                  {
                    paddingVertical: 0,
                    lineHeight: 20,
                    includeFontPadding: false,
                    height: 24,
                    color: 'black',
                  },
                ]}
                value={tempValue}
                onChangeText={setTempValue}
                keyboardType="numeric"
                selectTextOnFocus={true}
                onFocus={handleFocus}
                onBlur={handleBlur}
                onSubmitEditing={handleInputSubmit}
                textAlign="center"
                autoFocus
              />
            ) : (
              <Pressable
                onPress={() => {
                  setIsEditing(true);
                  setTempValue(quantity.toString());
                  setHasFocusedOnce(false);
                  setTimeout(() => inputRef.current?.focus(), 50);
                }}
                style={styles.quantityPressable}
              >
                <Text style={[GlobalStyles.h4, styles.quantityText]}>
                  {quantity}
                </Text>
              </Pressable>
            )}
          </>
        ) : (
          <Text style={[GlobalStyles.h4, styles.quantityText]}>{quantity}</Text>
        )}
      </View>

      {/* Increment Button */}
      <Pressable
        style={[
          styles.buttonQty,
          quantity >= maxQuantity && styles.buttonDisabled,
        ]}
        onPress={handleIncrement}
        disabled={quantity >= maxQuantity}
      >
        <Plus
          width={14}
          height={14}
          fill={quantity >= maxQuantity ? '#ccc' : '#000'}
        />
      </Pressable>
    </View>
  );
};

export default ButtonQty;

const styles = StyleSheet.create({
  quantityControl: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 100,
    padding: 4,
  },
  buttonQty: {
    backgroundColor: '#fff',
    // padding: 8,
    borderRadius: 100,
    height: 24,
    width: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  buttonDisabled: {
    backgroundColor: '#f0f0f0',
    elevation: 0,
    shadowOpacity: 0,
  },
  minusIcon: {
    width: 14,
    height: 2,
    backgroundColor: '#000',
    borderRadius: 1,
  },
  iconDisabled: {
    backgroundColor: '#ccc',
  },
  quantityContainer: {
    // minWidth: 10,
    justifyContent: 'center',
    alignItems: 'center',
    // paddingHorizontal: 8,
  },
  quantityPressable: {
    // paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: 'transparent',
    // minHeight: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityText: {
    textAlign: 'center',
    color: Colors.black,
    fontWeight: '600',
  },
  quantityInput: {
    textAlign: 'center',
    color: Colors.black,
    fontWeight: '600',
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderWidth: 2,
    borderColor: Colors.primary,
    minWidth: 50,
  },
});
