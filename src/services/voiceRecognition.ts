export type VoiceRecognitionState = 'idle' | 'listening' | 'parsing' | 'confirming' | 'executing' | 'feedback';

export type VoiceRecognitionResult = {
  transcript: string;
  isFinal: boolean;
};

export const initialVoiceState: VoiceRecognitionState = 'idle';
