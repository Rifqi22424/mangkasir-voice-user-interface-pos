import { useCallback, useEffect, useRef, useState } from 'react';
import { detectVoiceConfirmation } from '../utils/voiceInteraction';

export type PendingVoiceConfirmation<T> = {
  kind: string;
  payload: T;
};

type UseVoiceConfirmationOptions<T> = {
  transcript: string;
  transcriptVersion: number;
  onConfirm: (kind: string, payload: T) => void;
  onCancel?: (kind: string, payload: T) => void;
};

// Gates a destructive voice action behind a spoken yes/no answer.
// Call `requestConfirmation(kind, payload)` instead of running the action
// immediately; the action only fires once the next transcript says
// "iya"/"ya"/"oke", and is dropped on "ga"/"ngga"/"nggak".
export const useVoiceConfirmation = <T = undefined>({
  transcript,
  transcriptVersion,
  onConfirm,
  onCancel,
}: UseVoiceConfirmationOptions<T>) => {
  const [pending, setPending] = useState<PendingVoiceConfirmation<T> | null>(null);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const versionRef = useRef(-1);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  const requestConfirmation = useCallback((kind: string, payload: T) => {
    setPending({ kind, payload });
  }, []);

  const clearConfirmation = useCallback(() => setPending(null), []);

  useEffect(() => {
    if (!pendingRef.current) return;
    if (!transcript || transcript === '...') return;
    if (transcriptVersion === versionRef.current) return;
    versionRef.current = transcriptVersion;

    const answer = detectVoiceConfirmation(transcript);
    if (answer === 'confirm') {
      const current = pendingRef.current;
      setPending(null);
      if (current) onConfirmRef.current(current.kind, current.payload);
    } else if (answer === 'cancel') {
      const current = pendingRef.current;
      setPending(null);
      if (current) onCancelRef.current?.(current.kind, current.payload);
    }
  }, [transcript, transcriptVersion]);

  return { pendingConfirmation: pending, requestConfirmation, clearConfirmation };
};
