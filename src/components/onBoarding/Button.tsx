import React, {RefObject} from 'react';
import {FlatList, Pressable, StyleSheet} from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {useNavigation} from '@react-navigation/native';
import ArrowRight from '../../assets/svg/ArrowRight';
import Colors from '../../contants/Colors';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedArrowRight = Animated.createAnimatedComponent(ArrowRight);

type ButtonProps = {
  flatListRef: any;
  flatListIndex: SharedValue<number>;
  dataLength: number;
};

export function Button({dataLength, flatListIndex, flatListRef}: ButtonProps) {
  const navigate = useNavigation();
  const buttonAnimationStyle = useAnimatedStyle(() => {
    const isLastScreen = flatListIndex.value === dataLength - 1;
    return {
      width: isLastScreen ? withSpring(140) : withSpring(40),
      height: 40,
    };
  });

  const arrowAnimationStyle = useAnimatedStyle(() => {
    const isLastScreen = flatListIndex.value === dataLength - 1;
    return {
      opacity: isLastScreen ? withTiming(0) : withTiming(1),
      transform: [{translateX: isLastScreen ? withTiming(100) : withTiming(0)}],
    };
  });

  const textAnimationStyle = useAnimatedStyle(() => {
    const isLastScreen = flatListIndex.value === dataLength - 1;
    return {
      opacity: isLastScreen ? withTiming(1) : withTiming(0),
      transform: [
        {translateX: isLastScreen ? withTiming(0) : withTiming(-100)},
      ],
    };
  });

  const handleNextScreen = () => {
    const isLastScreen = flatListIndex.value === dataLength - 1;
    if (!isLastScreen) {
      flatListRef.current?.scrollToIndex({index: flatListIndex.value + 1});
    }
    if (isLastScreen) {
      navigate.navigate('Login' as never);
    }
  };

  return (
    <AnimatedPressable
      onPress={handleNextScreen}
      style={[styles.container, buttonAnimationStyle]}>
      <Animated.Text style={[styles.text, textAnimationStyle]}>
        Mulai
      </Animated.Text>

      <AnimatedArrowRight style={[styles.arrow, arrowAnimationStyle]} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.primary,
    padding: 10,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  arrow: {
    position: 'absolute',
  },
  text: {
    position: 'absolute',
    fontSize: 16,
    fontWeight: 'bold',
    color: '#f0f0f0',
  },
});
