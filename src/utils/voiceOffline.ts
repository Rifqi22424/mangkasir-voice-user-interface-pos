import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Platform } from 'react-native';

/**
 * Status of the on-device (offline) speech model for a locale.
 *
 * - `ready`         — model is installed; strict offline recognition is possible.
 * - `downloading`   — model is supported but not installed; a download was triggered.
 * - `unsupported`   — locale is not supported on this device/service.
 * - `unavailable`   — on-device recognition isn't available on this platform/OS.
 * - `error`         — check failed unexpectedly; recognition may still proceed best-effort.
 */
export type OfflineModelStatus =
  | 'ready'
  | 'downloading'
  | 'unsupported'
  | 'unavailable'
  | 'error';

/**
 * Ensures the on-device (offline) speech model for `locale` is present.
 *
 * On Android 13+ this can verify and trigger a download. On older Android (and
 * where on-device isn't available) we report `unavailable` so callers can fall
 * back to network/best-effort recognition and message the user accordingly.
 *
 * This never throws — voice recognition can still start without it.
 */
export const ensureOfflineModel = async (
  locale: string,
): Promise<OfflineModelStatus> => {
  try {
    console.log("ensure")
    if (Platform.OS !== 'android') {
      // On iOS on-device is controlled per-request via requiresOnDeviceRecognition;
      // nothing to pre-check here.
      return 'ready';
    }

    if (!ExpoSpeechRecognitionModule.supportsOnDeviceRecognition?.()) {
      return 'unavailable';
    }

    const { locales, installedLocales } = await ExpoSpeechRecognitionModule.getSupportedLocales({});

    if (!locales?.includes(locale)) {
      return 'unsupported';
    }

    if (installedLocales?.includes(locale)) {
      return 'ready';
    }

    // Supported but not installed — ask the OS to download it (Android 13+).
    if (!ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload) {
      // Method not exposed on this Android version/expo-speech-recognition build.
      console.log("unavailable w1");
      return 'unavailable';
    }

    try {
      await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale });
      // Android 13: opens a dialog the user must confirm.
      // Android 14+: silently schedules or completes the download.
      console.log("downloading w1");
      return 'downloading';
    } catch (err) {
      console.warn('[voiceOffline] androidTriggerOfflineModelDownload failed: w1', err);
      return 'error';
    }
  } catch {
    return 'error';
  }
};
