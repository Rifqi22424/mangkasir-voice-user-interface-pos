import { ParsedVoiceCommand } from '../utils/parseIntent';
import { DispatchResult } from './voiceDispatcher';

export type VoiceLogEvent = {
  timestamp: number;
  transcript: string;
  intent: string;
  confidence: number;
  status?: string;
  errorReason?: string;
};

export const buildVoiceLogEvent = (
  command: ParsedVoiceCommand,
  result?: DispatchResult,
  errorReason?: string,
): VoiceLogEvent => {
  return {
    timestamp: Date.now(),
    transcript: command.raw,
    intent: command.intent,
    confidence: command.confidence,
    status: result?.status,
    errorReason,
  };
};

export const logVoiceEvent = async (_event: VoiceLogEvent): Promise<void> => {
  // TODO: Replace with storage/analytics integration.
  return Promise.resolve();
};
