import { VoiceIntent, CONFIRMATION_REQUIRED } from '../contants/voice';

export const requiresConfirmation = (intent: VoiceIntent): boolean => {
  return CONFIRMATION_REQUIRED.includes(intent);
};
