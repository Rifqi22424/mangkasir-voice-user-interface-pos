import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Colors from '../contants/Colors';

type VoiceFloatingOverlayProps = {
  isEnabled: boolean;
  isListening: boolean;
  transcript: string;
  isSpeaking?: boolean;
  // Whether voice detection is armed (activated via "Kasir"/"Mangkasir") and
  // actively turning speech into commands, vs. just listening for the wake word.
  isArmed?: boolean;
  onToggle: () => void;
  // kept for API compatibility, unused in new layout
  activeModule?: string;
  interactionMessage?: string;
  detectedIntent?: string;
  onClose?: () => void;
};

const VoiceFloatingOverlay: React.FC<VoiceFloatingOverlayProps> = ({
  isEnabled,
  isListening,
  transcript,
  isSpeaking,
  isArmed,
  onToggle,
}) => {
  return (
    <View pointerEvents="box-none" style={styles.host}>
      <View pointerEvents="auto" style={styles.bar}>
        {isArmed && (
          <>
            <View
              style={[
                styles.dot,
                isListening && styles.dotListening,
                isArmed && styles.dotArmed,
                isSpeaking && styles.dotSpeaking,
              ]}
            />
            <Text style={styles.status}>{isArmed ? 'Aktif' : 'Siaga'}</Text>
            <Text style={styles.transcript} numberOfLines={1}>
              {transcript || '...'}
            </Text>
          </>
        )}

        <Pressable
          style={[styles.button, isEnabled && styles.buttonActive]}
          onPress={onToggle}
        >
          <Text style={styles.buttonText}>{isArmed ? 'Matikan' : 'Nyalakan'}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
  bar: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '98%',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#9CA3AF',
    flexShrink: 0,
  },
  dotListening: {
    backgroundColor: Colors.primary,
  },
  dotArmed: {
    backgroundColor: '#F59E0B',
  },
  dotSpeaking: {
    backgroundColor: '#22C55E',
    transform: [{ scale: 1.3 }],
  },
  status: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    flexShrink: 0,
  },
  transcript: {
    flex: 1,
    fontSize: 12,
    color: '#111827',
    fontWeight: '600',
  },
  button: {
    backgroundColor: '#111827',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    flexShrink: 0,
  },
  buttonActive: {
    backgroundColor: Colors.primary,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default VoiceFloatingOverlay;
