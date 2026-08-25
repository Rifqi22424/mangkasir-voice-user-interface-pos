import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVoiceInput } from './useVoiceInput';
import { ensureOfflineModel } from '../utils/voiceOffline';

type UseContinuousVoiceModeOptions = {
  locale?: string;
};

// ─── Module-level persistence — survives component unmount/remount ──────
//     Voice detection listens by default (for the wake word) across tab
//     changes, transaction completion, and cart resets. It only turns off
//     when the user explicitly taps the mic off.
let persistedVoiceEnabled = true;

// ─── Cross-app-restart persistence ───────────────────────────────────────
//     The module-level flag above only survives while the JS process is
//     alive. Mirror the user's explicit on/off choice to disk so it also
//     survives a full app kill/restart, and read it back once at startup.
const MIC_ENABLED_STORAGE_KEY = 'voice_mic_enabled';

let hydrationPromise: Promise<void> | null = null;

const hydratePersistedVoiceEnabled = (): Promise<void> => {
  if (!hydrationPromise) {
    hydrationPromise = AsyncStorage.getItem(MIC_ENABLED_STORAGE_KEY)
      .then(stored => {
        if (stored === 'true' || stored === 'false') {
          persistedVoiceEnabled = stored === 'true';
        }
      })
      .catch(() => {});
  }
  return hydrationPromise;
};

const persistVoiceEnabled = (value: boolean) => {
  AsyncStorage.setItem(MIC_ENABLED_STORAGE_KEY, value ? 'true' : 'false').catch(() => {});
};

/**
 * Minimum Android version that supports the seamless segmented continuous
 * session (EXTRA_AUDIO_SOURCE + EXTRA_SEGMENTED_SESSION via
 * ExpoSpeechService). Below this we fall back to a tuned restart loop.
 */
const ANDROID_CONTINUOUS_MIN_API = 33; // TIRAMISU (Android 13)

// Errors that are recoverable — we should retry starting the session.
const RECOVERABLE_ERRORS = new Set([
  'network',
  'busy',
  'no-speech',
  'speech-timeout',
  'audio-capture',
]);

// Errors that mean we must stop trying — retrying won't help.
const FATAL_ERRORS = new Set([
  'not-allowed',
  'service-not-allowed',
  'language-not-supported',
]);

// RMS threshold (rough) above which we consider the user to be speaking.
// Used only for UI/VAD assist, never for segmentation.
const SPEAKING_VOLUME_THRESHOLD = 0.5;

// How long we tolerate zero recognition activity (no `result`/`volumechange`)
// while `isListening` claims the session is alive. The native recognizer can
// be silently reclaimed by the OS (audio focus loss, service unbinding under
// resource pressure) without ever firing a bridged `end`/`error` event —
// this happens more often the longer a session sits idle. When that occurs,
// `isListening` gets stuck `true` forever and the normal restart-on-end
// effect never runs, permanently freezing the executor. This watchdog
// detects the silent death and forces a fresh session.
const WATCHDOG_SILENCE_TIMEOUT_MS = 10000;
const WATCHDOG_CHECK_INTERVAL_MS = 3000;

export const useContinuousVoiceMode = ({
  locale = 'id-ID',
}: UseContinuousVoiceModeOptions = {}) => {
  const [isEnabled, setIsEnabled] = useState(persistedVoiceEnabled);
  const [lastSpeech, setLastSpeech] = useState('...');
  const [speechVersion, setSpeechVersion] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSpokeAtRef = useRef<number>(0);
  // Last time we observed any sign of life from the native session
  // (a result or a volumechange tick, which fires continuously ~every
  // 100ms while a real session is alive). Powers the watchdog below.
  const lastHeartbeatAtRef = useRef<number>(Date.now());

  // Whether the device supports the seamless persistent segmented session.
  const supportsContinuous = Platform.OS === 'android' && Platform.Version >= ANDROID_CONTINUOUS_MIN_API;

  const clearRestartTimer = useCallback(() => {
    if (!restartTimerRef.current) return;
    clearTimeout(restartTimerRef.current);
    restartTimerRef.current = null;
  }, []);

  // Memoize callbacks to prevent useVoiceInput from recreating start/stop on every render
  const handleResult = useCallback((text: string) => {
    lastHeartbeatAtRef.current = Date.now();
    setLastSpeech(text);
    setSpeechVersion(prev => prev + 1);
    setLastError(null);
  }, []);

  const handleError = useCallback((message: string) => {
    setLastError(message);
  }, []);

  const handleVolume = useCallback((value: number) => {
    const now = Date.now();
    lastHeartbeatAtRef.current = now;
    if (value > SPEAKING_VOLUME_THRESHOLD) {
      lastSpokeAtRef.current = now;
      setIsSpeaking(true);
      return;
    }
    // Keep isSpeaking high for a short grace period after the level drops,
    // so brief mid-speech dips don't flicker the indicator.
    if (now - lastSpokeAtRef.current > 250) {
      setIsSpeaking(false);
    }
  }, []);

  const { isListening, partialText, volume, start, stop } = useVoiceInput({
    locale,
    continuous: supportsContinuous,
    requiresOnDeviceRecognition: true, // strict offline (Android 13+ on-device; <13 best-effort EXTRA_PREFER_OFFLINE)
    volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
    androidIntentOptions: supportsContinuous
      ? {
          // ~3s of silence ends the current segment (the recognizer's endpointer).
          EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 3000,
          EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 1500,
          EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 500,
        }
      : undefined,
    onResult: handleResult,
    onError: handleError,
    onVolumeChange: handleVolume,
  });

  const enable = useCallback(() => {
    persistedVoiceEnabled = true;
    setIsEnabled(true);
    setLastSpeech('...');
    setLastError(null);
    start();
    persistVoiceEnabled(true);
  }, [start]);

  const disable = useCallback(() => {
    persistedVoiceEnabled = false;
    setIsEnabled(false);
    setLastError(null);
    setIsSpeaking(false);
    clearRestartTimer();
    stop();
    persistVoiceEnabled(false);
  }, [clearRestartTimer, stop]);

  const toggle = useCallback(() => {
    setIsEnabled(prev => {
      const next = !prev;
      persistedVoiceEnabled = next;
      persistVoiceEnabled(next);
      return next;
    });
  }, []);

  // Restore the user's last on/off choice from a previous app session.
  useEffect(() => {
    let cancelled = false;
    hydratePersistedVoiceEnabled().then(() => {
      if (!cancelled) setIsEnabled(persistedVoiceEnabled);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Strict-on-device guarantee: whenever voice detection turns on (including
  // the always-on default at mount), ensure the offline model is present.
  // Surface a hint if it isn't, but don't block recognition.
  useEffect(() => {
    if (!isEnabled) return;
    let cancelled = false;

    ensureOfflineModel(locale)
      .then(status => {
        if (cancelled) return;
        if (status === 'unsupported') {
          setLastError('Model bahasa offline tidak tersedia di perangkat ini');
        } else if (status === 'downloading') {
          setLastError('Model bahasa offline sedang diunduh, menggunakan mode terbaik');
        } else if (status === 'error') {
          setLastError('Gagal mengunduh model bahasa offline, menggunakan mode terbaik');
        }
        // 'unavailable' (older Android): on-device isn't possible — recognition
        // falls back to the network/best-effort path. Don't alarm the user.
      })
      .catch(() => {
        // Non-fatal: let recognition try regardless.
      });

    return () => {
      cancelled = true;
    };
  }, [isEnabled, locale]);

  // Session lifecycle.
  useEffect(() => {
    if (!isEnabled) {
      clearRestartTimer();
      stop();
      return;
    }

    if (isListening) {
      // Session is alive — clear any pending restart. In continuous mode this
      // is the steady state: we do NOT restart on each segment result.
      clearRestartTimer();
      lastHeartbeatAtRef.current = Date.now();
      return;
    }

    // Session ended (or hasn't started). Decide whether to retry.
    // Fatal errors should not loop forever.
    const lowerError = lastError?.toLowerCase() ?? '';
    const isFatal = [...FATAL_ERRORS].some(code => lowerError.includes(code));
    if (isFatal) {
      persistedVoiceEnabled = false;
      setIsEnabled(false);
      return;
    }

    clearRestartTimer();

    const isRecoverable =
      !lastError || [...RECOVERABLE_ERRORS].some(code => lowerError.includes(code));

    if (!isRecoverable) {
      // Unknown error — give it one cautious retry.
      restartTimerRef.current = setTimeout(() => {
        start();
      }, 600);
      return;
    }

    // Persistent path: short retry after unexpected teardown.
    // Fallback path: this is the main restart-on-end behavior for <Android 13.
    const delay = supportsContinuous ? 400 : 160;
    restartTimerRef.current = setTimeout(() => {
      start();
    }, delay);

    return clearRestartTimer;
  }, [clearRestartTimer, isEnabled, isListening, lastError, start, stop, supportsContinuous]);

  useEffect(() => {
    return clearRestartTimer;
  }, [clearRestartTimer]);

  // Watchdog: recover from a silently-dead native session. `isListening` is
  // driven purely by bridged `start`/`end`/`error` events (see useVoiceInput);
  // if the OS reclaims the recognizer without firing one of those — more
  // likely the longer a session sits idle — `isListening` stays stuck `true`
  // forever and the session-lifecycle effect above never gets a chance to
  // restart it, since it only acts when `isListening` is false. Detect the
  // silence and force a restart directly.
  useEffect(() => {
    if (!isEnabled) return;

    const interval = setInterval(() => {
      if (!isListening) return; // the lifecycle effect above already handles this case
      const idleFor = Date.now() - lastHeartbeatAtRef.current;
      if (idleFor < WATCHDOG_SILENCE_TIMEOUT_MS) return;

      lastHeartbeatAtRef.current = Date.now();
      stop();
      clearRestartTimer();
      restartTimerRef.current = setTimeout(() => {
        start({ force: true });
      }, 300);
    }, WATCHDOG_CHECK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [clearRestartTimer, isEnabled, isListening, start, stop]);

  useEffect(() => {
    if (!isEnabled) {
      setLastSpeech('...');
    }
  }, [isEnabled]);

  // Reset the speaking flag when voice is disabled entirely.
  useEffect(() => {
    if (!isEnabled) {
      setIsSpeaking(false);
    }
  }, [isEnabled]);

  return {
    isEnabled,
    isListening,
    partialText,
    lastSpeech,
    speechVersion,
    lastError,
    isSpeaking,
    volume,
    enable,
    disable,
    toggle,
  };
};
