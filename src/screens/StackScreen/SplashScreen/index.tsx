import React from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  StatusBar,
} from 'react-native';
import Colors from '../../../contants/Colors';
import {Image} from 'react-native';

const SplashScreen = () => {
  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.primary} />
      <View style={styles.container}>
        <Image
          style={{
            width: 262,
            height: 262,
            resizeMode: 'contain',
          }}
          source={require('../../../assets/images/splash.png')}
        />
        <View
          style={{
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'absolute',
            bottom: 20,
          }}>
          <Text
            style={{
              color: 'white',
              fontSize: 12,
            }}>
            powered by
          </Text>
          <Text
            style={{
              color: 'white',
              fontSize: 14,
              fontWeight: 'bold',
            }}>
            Mangcoding
          </Text>
        </View>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary,
  },
});

export default SplashScreen;
