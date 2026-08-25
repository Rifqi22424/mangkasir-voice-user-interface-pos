import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Colors from '../contants/Colors';

type VoiceConfirmationProps = {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
};

const VoiceConfirmation: React.FC<VoiceConfirmationProps> = ({
  message,
  onConfirm,
  onCancel,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.cancel} onPress={onCancel}>
          <Text style={styles.cancelText}>Batal</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.confirm} onPress={onConfirm}>
          <Text style={styles.confirmText}>OK</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  message: {
    color: Colors.black,
    marginBottom: 8,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancel: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelText: {
    color: Colors.secondary,
  },
  confirm: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.primary,
    borderRadius: 8,
  },
  confirmText: {
    color: 'white',
  },
});

export default VoiceConfirmation;
