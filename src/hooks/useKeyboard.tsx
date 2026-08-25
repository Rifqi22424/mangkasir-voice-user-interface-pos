import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardEvent, Animated, Platform, Dimensions } from 'react-native';

export const useKeyboard = () => {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const animatedHeight = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: KeyboardEvent) => {
    const kbHeight = e.endCoordinates.height;

    const windowHeight = Dimensions.get('window').height;
    const screenHeight = Dimensions.get('screen').height;

    const resizedAmount = screenHeight - windowHeight;

    const resizeSeemsBroken =
      resizedAmount < kbHeight * 0.5;

    // const extraOffset =
    //   Platform.OS === 'android' ? 24 : 0;

    const finalHeight = resizeSeemsBroken
      ? kbHeight 
      : Math.max(
          0,
          kbHeight - resizedAmount
        );

    setKeyboardVisible(true);
    setKeyboardHeight(finalHeight);

    Animated.timing(animatedHeight, {
      toValue: finalHeight,
      duration: Platform.OS === 'ios'
        ? e.duration
        : 180,
      useNativeDriver: false,
    }).start();
  };

    const onHide = (e: KeyboardEvent) => {
      setKeyboardVisible(false);
      setKeyboardHeight(0);

      Animated.timing(animatedHeight, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? e.duration : 180,
        useNativeDriver: false,
      }).start();
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [animatedHeight]);

  return { isKeyboardVisible, keyboardHeight, animatedHeight };
};