import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Colors from '../contants/Colors';

type VoiceIndicatorProps = {
  status: 'idle' | 'listening' | 'parsing' | 'confirming' | 'executing' | 'feedback';
  message?: string;
};

const VoiceIndicator: React.FC<VoiceIndicatorProps> = ({ status, message }) => {
  return (
    <View style={styles.container}>
      <View style={[styles.dot, status !== 'idle' && styles.dotActive]} />
      <Text style={styles.text}>{message || status}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#C0C0C0',
  },
  dotActive: {
    backgroundColor: Colors.primary,
  },
  text: {
    color: Colors.black,
    fontSize: 12,
  },
});

export default VoiceIndicator;
