import { VoiceIntent, VoiceSlots, CONFIRMATION_REQUIRED } from '../contants/voice';
import { ParsedVoiceCommand } from '../utils/parseIntent';

export type VoiceActionHandlers = {
  add_product?: (slots: VoiceSlots) => Promise<void> | void;
  edit_quantity?: (slots: VoiceSlots) => Promise<void> | void;
  change_price?: (slots: VoiceSlots) => Promise<void> | void;
  delete_product?: (slots: VoiceSlots) => Promise<void> | void;
  add_discount?: (slots: VoiceSlots) => Promise<void> | void;
  remove_discount?: (slots: VoiceSlots) => Promise<void> | void;
};

export type DispatchResult = {
  status: 'executed' | 'needs_confirmation' | 'unsupported' | 'invalid';
  intent: VoiceIntent;
  slots: VoiceSlots;
  confirmationRequired?: boolean;
  message?: string;
};

export type DispatchSequenceResult = {
  status: 'executed' | 'stopped';
  results: DispatchResult[];
  stoppedAt?: number;
};

export const dispatchVoiceCommand = async (
  command: ParsedVoiceCommand,
  handlers: VoiceActionHandlers,
): Promise<DispatchResult> => {
  const { intent, slots } = command;

  if (intent === 'unknown') {
    return { status: 'invalid', intent, slots, message: 'unknown_intent' };
  }

  if (CONFIRMATION_REQUIRED.includes(intent)) {
    return {
      status: 'needs_confirmation',
      intent,
      slots,
      confirmationRequired: true,
    };
  }

  const handler = handlers[intent as keyof VoiceActionHandlers];
  if (!handler) {
    return { status: 'unsupported', intent, slots };
  }

  await handler(slots);
  return { status: 'executed', intent, slots };
};

export const dispatchVoiceCommands = async (
  commands: ParsedVoiceCommand[],
  handlers: VoiceActionHandlers,
): Promise<DispatchSequenceResult> => {
  const results: DispatchResult[] = [];

  for (let i = 0; i < commands.length; i += 1) {
    const result = await dispatchVoiceCommand(commands[i], handlers);
    results.push(result);
    if (result.status !== 'executed') {
      return { status: 'stopped', results, stoppedAt: i };
    }
  }

  return { status: 'executed', results };
};
