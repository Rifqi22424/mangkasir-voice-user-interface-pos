import React, {useEffect, useState} from 'react';
import {
  FlatList,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewToken,
} from 'react-native';
import Animated, {
  Extrapolate,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  SharedValue,
} from 'react-native-reanimated';

import {Pagination} from '../../../components/onBoarding/Pagination';
import {Button} from '../../../components/onBoarding/Button';
import Colors from '../../../contants/Colors';
import {GlobalStyles} from '../../../contants/GlobalStyles';
import {data, type Data} from './data/screens';
import {useDimensions, windowHeight, windowWidth} from '../../../utils/dimensi';
import {useTranslation} from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

const RenderItem = ({
  item,
  index,
  x,
}: {
  item: Data;
  index: number;
  x: SharedValue<number>;
}) => {
  const {width: SCREEN_WIDTH} = useWindowDimensions();
  const {isTablet} = useDimensions();
  const imageAnimatedStyle = useAnimatedStyle(() => {
    const opacityAnimation = interpolate(
      x.value,
      [
        (index - 1) * SCREEN_WIDTH,
        index * SCREEN_WIDTH,
        (index + 1) * SCREEN_WIDTH,
      ],
      [0, 1, 0],
      Extrapolate.CLAMP,
    );

    const translateYAnimation = interpolate(
      x.value,
      [
        (index - 1) * SCREEN_WIDTH,
        index * SCREEN_WIDTH,
        (index + 1) * SCREEN_WIDTH,
      ],
      [100, 0, 100],
      Extrapolate.CLAMP,
    );

    return {
      opacity: opacityAnimation,
      transform: [{translateY: translateYAnimation}],
    };
  });

  return (
    <View style={[styles.itemContainer, {width: SCREEN_WIDTH}]}>
      <Animated.Image
        source={item.image}
        style={[
          imageAnimatedStyle,
          {
            width: isTablet ? windowWidth * 0.22 : SCREEN_WIDTH,
            height: isTablet ? windowHeight * 0.55 : SCREEN_WIDTH,
            resizeMode: 'contain',
          },
        ]}
      />
    </View>
  );
};

export function Onboarding() {
  const {width: SCREEN_WIDTH} = useWindowDimensions();
  const flatListRef = useAnimatedRef<FlatList>();
  const {isTablet} = useDimensions();
  const flatListIndex = useSharedValue(0);
  const x = useSharedValue(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [delayedIndex, setDelayedIndex] = useState(currentIndex);
  const {t} = useTranslation();
  const translatedData = t('onBoarding', {returnObjects: true}) as {
    title: string;
    description: string;
  }[];

  const data = [
    {
      id: 1,
      image: require('../../../assets/images/onboardingimg/1.png'),
      title: translatedData[0]?.title || '',
      text: translatedData[0]?.description || '',
    },
    {
      id: 2,
      image: require('../../../assets/images/onboardingimg/2.png'),
      title: translatedData[1]?.title || '',
      text: translatedData[1]?.description || '',
    },
    {
      id: 3,
      image: require('../../../assets/images/onboardingimg/3.png'),
      title: translatedData[2]?.title || '',
      text: translatedData[2]?.description || '',
    },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDelayedIndex(currentIndex);
    }, 0.1);

    return () => clearTimeout(timer);
  }, [currentIndex]);

  const onViewableItemsChanged = ({
    viewableItems,
  }: {
    viewableItems: Array<ViewToken>;
  }) => {
    const index = viewableItems[0]?.index ?? 0;
    flatListIndex.value = index;
    setCurrentIndex(index);
  };

  const onScroll = useAnimatedScrollHandler({
    onScroll: event => {
      x.value = event.contentOffset.x;
    },
  });

  const titleAnimatedStyle = useAnimatedStyle(() => {
    const opacityAnimation = interpolate(
      x.value,
      [
        (currentIndex - 1) * SCREEN_WIDTH,
        currentIndex * SCREEN_WIDTH,
        (currentIndex + 1) * SCREEN_WIDTH,
      ],
      [0, 1, 0],
      Extrapolate.CLAMP,
    );

    const translateYAnimation = interpolate(
      x.value,
      [
        (currentIndex - 1) * SCREEN_WIDTH,
        currentIndex * SCREEN_WIDTH,
        (currentIndex + 1) * SCREEN_WIDTH,
      ],
      [20, 0, 20],
      Extrapolate.CLAMP,
    );

    return {
      opacity: opacityAnimation,
      transform: [{translateY: translateYAnimation}],
    };
  });

  const textAnimatedStyle = useAnimatedStyle(() => {
    const opacityAnimation = interpolate(
      x.value,
      [
        (delayedIndex - 1) * SCREEN_WIDTH,
        delayedIndex * SCREEN_WIDTH,
        (delayedIndex + 1) * SCREEN_WIDTH,
      ],
      [0, 1, 0],
      Extrapolate.CLAMP,
    );

    const translateYAnimation = interpolate(
      x.value,
      [
        (delayedIndex - 1) * SCREEN_WIDTH,
        delayedIndex * SCREEN_WIDTH,
        (delayedIndex + 1) * SCREEN_WIDTH,
      ],
      [100, 0, 100],
      Extrapolate.CLAMP,
    );

    return {
      opacity: opacityAnimation,
      transform: [{translateY: translateYAnimation}],
    };
  });

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor={Colors.primary} barStyle={'dark-content'} />
      <View
        style={[
          styles.logoContainer,
          {
            marginTop: isTablet ? windowHeight * 0.02 : windowHeight * 0.1,
          },
        ]}>
        <Image
          source={require('../../../assets/images/MangKasirLogo.png')}
          style={[
            styles.logo,
            {
              width: isTablet ? windowWidth * 0.2 : windowWidth * 0.4,
              height: isTablet ? windowHeight * 0.1 : windowWidth * 0.2,
            },
          ]}
        />
      </View>
      <Animated.FlatList
        ref={flatListRef as any}
        data={data}
        keyExtractor={item => String(item.id)}
        renderItem={({item, index}) => (
          <RenderItem index={index} item={item} x={x} />
        )}
        onScroll={onScroll}
        scrollEventThrottle={16}
        horizontal
        showsHorizontalScrollIndicator={false}
        bounces={false}
        pagingEnabled
        onViewableItemsChanged={onViewableItemsChanged}
      />
      <View
        style={{
          backgroundColor: 'white',
          marginHorizontal: 6,
          borderRadius: 16,
          marginBottom: 10,
          paddingHorizontal: 24,
          paddingVertical: 12,
          width: isTablet ? 377 : null,
          alignSelf: 'center',
        }}>
        <Animated.View style={textAnimatedStyle}>
          <Text
            style={{
              fontSize: isTablet ? 20 : 24,
              fontFamily: 'Inter-Bold',
              color: Colors.black,
            }}>
            {data[currentIndex]?.title.split(' ').map((word, index) =>
              word == 'Mangkasir' ? (
                <Text key={index} style={{color: Colors.primary}}>
                  {word}
                </Text>
              ) : (
                word + ' '
              ),
            )}
          </Text>
        </Animated.View>
        <Animated.View style={textAnimatedStyle}>
          <Text
            style={[
              GlobalStyles.h5,
              {
                fontSize: isTablet ? 12 : 12,
                color: Colors.secondary,
                lineHeight: 20,
                paddingVertical: 10,
                fontFamily: 'Inter-Regular',
              },
            ]}>
            {data[currentIndex]?.text}
          </Text>
        </Animated.View>

        <View style={styles.footerContainer}>
          <Pagination data={data} screenWidth={SCREEN_WIDTH} x={x} />
          <Button
            flatListRef={flatListRef}
            flatListIndex={flatListIndex}
            dataLength={data.length}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary,
    position: 'relative',
  },
  itemContainer: {
    flex: 1,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  itemTitle: {
    color: '#1b1b1b',
    fontSize: 32,
    fontWeight: '500',
    marginBottom: 10,
  },
  itemText: {
    color: '#1b1b1b',
    lineHeight: 20,
    paddingLeft: 6,
  },
  footerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  logoContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    // marginTop: isTablet ? windowHeight * 0.02 : windowHeight * 0.1,
  },
  logo: {
    width: windowWidth * 0.4,
    alignSelf: 'center',
    resizeMode: 'contain',
  },
});

export const OnboardingScreen = () => {
  return <Onboarding />;
};
