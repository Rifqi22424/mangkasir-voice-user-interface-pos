import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
  type ExpoSpeechRecognitionErrorEvent,
  type ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';

type VolumeChangeEventOptions = {
  enabled?: boolean;
  intervalMillis?: number;
};

// Android RecognizerIntent extras. Kept permissive (Partial) so callers can
// pass only the keys they care about (e.g. EXTRA_SPEECH_INPUT_*_SILENCE_*).
type AndroidIntentOptions = Record<string, boolean | number | string | string[]>;

type UseVoiceInputOptions = {
  locale?: string;
  onResult: (text: string) => void;
  onError?: (error: string) => void;
  /** When true, keep a single persistent recognition session (segmented on Android 13+). */
  continuous?: boolean;
  /** Prefer/require on-device (offline) recognition. */
  requiresOnDeviceRecognition?: boolean;
  /** Emit `onVolumeChange` (mic RMS) at the given cadence. */
  volumeChangeEventOptions?: VolumeChangeEventOptions;
  /** Extra RecognizerIntent options (Android). */
  androidIntentOptions?: AndroidIntentOptions;
  /** Mic amplitude callback for UI/VAD assist. */
  onVolumeChange?: (value: number) => void;
};

export const useVoiceInput = ({
  locale = 'id-ID',
  onResult,
  onError,
  continuous = false,
  requiresOnDeviceRecognition = false,
  volumeChangeEventOptions,
  androidIntentOptions,
  onVolumeChange,
}: UseVoiceInputOptions) => {
  const [isListening, setIsListening] = useState(false);
  const [partialText, setPartialText] = useState('');
  const [hasPermission, setHasPermission] = useState(false);
  const [volume, setVolume] = useState(0);

  // Store callbacks + options in refs so start/stop don't depend on them
  // and remain referentially stable across renders.
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const onVolumeChangeRef = useRef(onVolumeChange);
  const continuousRef = useRef(continuous);
  const requiresOnDeviceRef = useRef(requiresOnDeviceRecognition);
  const volumeOptsRef = useRef(volumeChangeEventOptions);
  const intentOptsRef = useRef(androidIntentOptions);

  useEffect(() => { onResultRef.current = onResult; }, [onResult]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { onVolumeChangeRef.current = onVolumeChange; }, [onVolumeChange]);
  useEffect(() => { continuousRef.current = continuous; }, [continuous]);
  useEffect(() => { requiresOnDeviceRef.current = requiresOnDeviceRecognition; }, [requiresOnDeviceRecognition]);
  useEffect(() => { volumeOptsRef.current = volumeChangeEventOptions; }, [volumeChangeEventOptions]);
  useEffect(() => { intentOptsRef.current = androidIntentOptions; }, [androidIntentOptions]);

  const requestPermission = useCallback(async () => {
    try {
      const granted = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      const allowed = granted.granted;
      setHasPermission(allowed);
      return allowed;
    } catch (error) {
      onErrorRef.current?.('Failed to request microphone permission');
      return false;
    }
  }, []);

  useEffect(() => {
    ExpoSpeechRecognitionModule.getPermissionsAsync()
      .then(result => setHasPermission(result.granted))
      .catch(() => setHasPermission(false));
  }, []);

  useSpeechRecognitionEvent('start', () => {
    setIsListening(true);
    setPartialText('');
  });

  useSpeechRecognitionEvent('end', () => {
    setIsListening(false);
    setPartialText('');
  });

  useSpeechRecognitionEvent('result', (event: ExpoSpeechRecognitionResultEvent) => {
    const transcript = event.results[0]?.transcript ?? '';
    if (!transcript) {
      return;
    }

    if (event.isFinal) {
      setPartialText('');
      onResultRef.current(transcript);
      return;
    }

    setPartialText(transcript);
  });

  useSpeechRecognitionEvent('error', (event: ExpoSpeechRecognitionErrorEvent) => {
    setIsListening(false);
    setPartialText('');
    onErrorRef.current?.(event.message || 'Speech recognition error');
  });

  // In continuous mode a `nomatch` just means an empty/silent segment — do NOT
  // tear down listening state. Keep the session alive and drop the empty result.
  useSpeechRecognitionEvent('nomatch', () => {
    setPartialText('');
    if (!continuousRef.current) {
      setIsListening(false);
    }
  });

  useSpeechRecognitionEvent('volumechange', (event: { value: number }) => {
    const value = event.value ?? 0;
    setVolume(value);
    onVolumeChangeRef.current?.(value);
  });

  const start = useCallback(async (options?: { force?: boolean }) => {
    // In continuous mode, never stop a live session to start another — that
    // would defeat the whole point of the persistent segmented session.
    // `force` bypasses this for the watchdog case: the native session died
    // silently (no bridged `end`/`error`) so `isListening` is stuck stale.
    if (continuousRef.current && isListening && !options?.force) {
      return;
    }

    const allowed = hasPermission || (await requestPermission());

    if (!continuousRef.current) {
      ExpoSpeechRecognitionModule.stop();
    }

    if (!allowed) {
      onErrorRef.current?.('Microphone permission denied');
      return;
    }

    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        onErrorRef.current?.('Speech recognition is not available on this device');
        return;
      }

      ExpoSpeechRecognitionModule.start({
        lang: locale,
        interimResults: true,
        maxAlternatives: 1,
        continuous: continuousRef.current,
        requiresOnDeviceRecognition: requiresOnDeviceRef.current,
        volumeChangeEventOptions: volumeOptsRef.current,
        androidIntentOptions: intentOptsRef.current,
      });
    } catch (error) {
      onErrorRef.current?.('Failed to start speech recognition');
    }
  }, [hasPermission, isListening, locale, requestPermission]);

  const stop = useCallback(async () => {
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch (error) {
      onErrorRef.current?.('Failed to stop speech recognition');
    }
  }, []);

  return {
    isListening,
    partialText,
    hasPermission,
    volume,
    start,
    stop,
  };
};
