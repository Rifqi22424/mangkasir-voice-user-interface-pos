import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  TouchableOpacity,
} from 'react-native';
import Colors from '../contants/Colors';
import { readVoiceLogFormatted, clearVoiceLog } from '../utils/voiceLogger';

type ManualCommandFloatingOverlayProps = {
  isEnabled: boolean;
  activeModule?: string;
  interactionMessage?: string;
  detectedIntent?: string;
  onToggle: () => void;
  onClose: () => void;
  onSubmitCommand: (command: string) => void;
};

const ManualCommandFloatingOverlay: React.FC<ManualCommandFloatingOverlayProps> = ({
  isEnabled,
  activeModule,
  interactionMessage,
  detectedIntent,
  onToggle,
  onClose,
  onSubmitCommand,
}) => {
  const [inputText, setInputText] = useState('');

  const handleSubmit = () => {
    if (!inputText.trim()) return;
    onSubmitCommand(inputText);
    setInputText('');
  };

  const handleShareLog = async () => {
    const text = await readVoiceLogFormatted();
    Share.share({ message: text, title: 'Voice Interaction Log' }).catch(() => {
      Alert.alert('Gagal', 'Tidak dapat membagikan log.');
    });
  };

  const handleClearLog = () => {
    Alert.alert('Hapus Log', 'Yakin ingin menghapus semua log?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => clearVoiceLog() },
    ]);
  };

  return (
    <View pointerEvents="box-none" style={styles.host}>
      <View style={styles.toggleWrap}>
        {/* <Pressable style={styles.logButton} onPress={handleClearLog}>
          <Text style={styles.toggleText}>🗑</Text>
        </Pressable>
        <Pressable style={styles.logButton} onPress={handleShareLog}>
          <Text style={styles.toggleText}>📋 Log</Text>
        </Pressable> */}
        <Pressable
          style={[styles.toggle, isEnabled && styles.toggleActive]}
          onPress={onToggle}
        >
          <Text style={[styles.toggleText, isEnabled && styles.toggleTextActive]}>
            {isEnabled ? 'Cmd ON' : 'Cmd'}
          </Text>
        </Pressable>
      </View>

      {isEnabled && (
        <Pressable style={styles.overlay} onPress={onClose}>
          <Pressable style={styles.card} onPress={() => {}}>
            <Text style={styles.titleText}>Manual Command Input</Text>
            
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.textInput}
                autoFocus
                placeholder="Ketik perintah (cth: selesai)"
                placeholderTextColor="#9CA3AF"
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSubmit}
                returnKeyType="send"
              />
              <TouchableOpacity style={styles.sendButton} onPress={handleSubmit}>
                <Text style={styles.sendButtonText}>Kirim</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.metaText}>{`Active module: ${activeModule || '-'}`}</Text>
            {!!detectedIntent && (
              <Text style={styles.metaText}>{`Intent: ${detectedIntent}`}</Text>
            )}
            {!!interactionMessage && (
              <Text style={styles.statusText}>{interactionMessage}</Text>
            )}
            <Text style={styles.helper}>Tap outside this card to stop manual mode.</Text>
          </Pressable>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200,
    elevation: 20,
  },
  toggleWrap: {
    position: 'absolute',
    top: 12,
    right: 110,
    zIndex: 201,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggle: {
    backgroundColor: '#374151',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  logButton: {
    backgroundColor: '#374151',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
  },
  toggleActive: {
    backgroundColor: Colors.primary,
  },
  toggleText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.18)',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 70,
    paddingHorizontal: 14,
  },
  card: {
    width: '100%',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  titleText: {
    fontSize: 12,
    color: '#4B5563',
    fontWeight: '600',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  textInput: {
    flex: 1,
    height: 40,
    borderColor: '#D1D5DB',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    color: '#111827',
    fontSize: 14,
    backgroundColor: '#F9FAFB',
  },
  sendButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  metaText: {
    marginTop: 6,
    fontSize: 12,
    color: '#4B5563',
    fontWeight: '600',
  },
  statusText: {
    marginTop: 6,
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '600',
  },
  helper: {
    marginTop: 8,
    fontSize: 11,
    color: '#6B7280',
  },
});

export default ManualCommandFloatingOverlay;
