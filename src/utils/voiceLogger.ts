import RNFS from 'react-native-fs';

const LOG_PATH = `${RNFS.DocumentDirectoryPath}/voice_interaction_log.json`;

type VoiceLogEntry = {
  timestamp: string;
  input: string;
  result: unknown;
};

export const logVoiceInteraction = async (
  input: string,
  result: unknown,
): Promise<void> => {
  try {
    const entry: VoiceLogEntry = {
      timestamp: new Date().toISOString(),
      input,
      result,
    };

    let entries: VoiceLogEntry[] = [];

    const exists = await RNFS.exists(LOG_PATH);
    if (exists) {
      const raw = await RNFS.readFile(LOG_PATH, 'utf8');
      try {
        entries = JSON.parse(raw);
      } catch {
        entries = [];
      }
    }

    entries.push(entry);
    await RNFS.writeFile(LOG_PATH, JSON.stringify(entries, null, 2), 'utf8');
  } catch (err) {
    console.warn('[voiceLogger] Failed to write log:', err);
  }
};

export const getVoiceLogPath = (): string => LOG_PATH;

export const readVoiceLogFormatted = async (): Promise<string> => {
  try {
    const exists = await RNFS.exists(LOG_PATH);
    if (!exists) return 'Belum ada log.';

    const raw = await RNFS.readFile(LOG_PATH, 'utf8');
    const entries: VoiceLogEntry[] = JSON.parse(raw);

    if (entries.length === 0) return 'Belum ada log.';

    return entries
      .map((e, i) => {
        const result = e.result as Record<string, unknown> | null;
        const commands = Array.isArray(result?.commands) ? result.commands : [];
        const message = typeof result?.message === 'string' ? result.message : '';
        const cmdText =
          commands.length > 0
            ? (commands as Array<{ intent?: string; slots?: unknown }>)
                .map(c => `  • ${c.intent ?? '?'} ${JSON.stringify(c.slots ?? {})}`)
                .join('\n')
            : '  • (no commands)';

        return [
          `#${i + 1} [${e.timestamp}]`,
          `Input   : ${e.input}`,
          `Commands:\n${cmdText}`,
          message ? `Message : ${message}` : null,
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n---\n');
  } catch (err) {
    return `Gagal membaca log: ${err}`;
  }
};

export const clearVoiceLog = async (): Promise<void> => {
  try {
    await RNFS.writeFile(LOG_PATH, '[]', 'utf8');
  } catch (err) {
    console.warn('[voiceLogger] Failed to clear log:', err);
  }
};
