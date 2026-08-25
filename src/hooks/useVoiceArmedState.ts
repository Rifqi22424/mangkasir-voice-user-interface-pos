import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ─── Persistence for the "armed" (Siaga/Aktif) state ─────────────────────
//     Mirrors the pattern in useContinuousVoiceMode: a module-level flag
//     keeps it in sync across component remounts within the same session,
//     and AsyncStorage mirrors it to disk so it also survives a full app
//     kill/restart — saying "Kasir" once keeps the system armed until the
//     user (or a "Hentikan"/"Matikan") explicitly disarms it again.
const VOICE_ARMED_STORAGE_KEY = 'voice_armed_enabled';

let persistedVoiceArmed = false;
let hydrationPromise: Promise<void> | null = null;

const hydratePersistedVoiceArmed = (): Promise<void> => {
  if (!hydrationPromise) {
    hydrationPromise = AsyncStorage.getItem(VOICE_ARMED_STORAGE_KEY)
      .then(stored => {
        if (stored === 'true' || stored === 'false') {
          persistedVoiceArmed = stored === 'true';
        }
      })
      .catch(() => {});
  }
  return hydrationPromise;
};

const persistVoiceArmed = (value: boolean) => {
  AsyncStorage.setItem(VOICE_ARMED_STORAGE_KEY, value ? 'true' : 'false').catch(() => {});
};

export const useVoiceArmedState = (): [boolean, (next: boolean) => void] => {
  const [isVoiceArmed, setIsVoiceArmedState] = useState(persistedVoiceArmed);

  useEffect(() => {
    let cancelled = false;
    hydratePersistedVoiceArmed().then(() => {
      if (!cancelled) setIsVoiceArmedState(persistedVoiceArmed);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setIsVoiceArmed = useCallback((next: boolean) => {
    persistedVoiceArmed = next;
    setIsVoiceArmedState(next);
    persistVoiceArmed(next);
  }, []);

  return [isVoiceArmed, setIsVoiceArmed];
};
