import { VOICE_FALLBACK_SUGGESTIONS } from '../contants/voice';

export const getVoiceFallback = () => {
  return {
    message: 'Maaf, saya tidak mengerti. Coba ulangi.',
    suggestions: VOICE_FALLBACK_SUGGESTIONS,
  };
};
