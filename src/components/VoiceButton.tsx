import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import Colors from '../contants/Colors';

type VoiceButtonProps = {
  label?: string;
  onPress?: () => void;
};

const VoiceButton: React.FC<VoiceButtonProps> = ({ label = 'Voice', onPress }) => {
  return (
    <TouchableOpacity style={styles.button} onPress={onPress}>
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 100,
    alignItems: 'center',
  },
  text: {
    color: 'white',
    fontWeight: '600',
  },
});

export default VoiceButton;
