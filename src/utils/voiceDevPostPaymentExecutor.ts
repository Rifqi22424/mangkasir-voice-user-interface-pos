import type { ParsedVoiceCommand } from './parseIntent';

export type PostPaymentVoiceAction =
  | 'print_receipt'
  | 'share_receipt'
  | 'cancel_transaction'
  | 'finish'
  | null;

export type VoicePostAction = 'print_receipt' | 'share_receipt';

export const pickPostPaymentVoiceAction = (
  commands: ParsedVoiceCommand[],
): PostPaymentVoiceAction => {
  if (!commands.length) {
    return null;
  }

  if (commands.some(command => command.intent === 'cancel_transaction')) {
    return 'cancel_transaction';
  }

  if (commands.some(command => command.intent === 'print_receipt')) {
    return 'print_receipt';
  }

  if (commands.some(command => command.intent === 'share_receipt')) {
    return 'share_receipt';
  }

  if (commands.some(command => command.intent === 'finish')) {
    return 'finish';
  }

  return null;
};

// ---------------------------------------------------------------------------
// Executor – dispatches post-payment voice commands to handler callbacks.
// ---------------------------------------------------------------------------

type PostPaymentHandlers = {
  handlePrint: () => void;
  handleShare: () => void;
  handleCancel: (reason?: string) => void;
  handleFinish: () => void;
};

export const executePostPaymentVoiceCommands = (
  commands: ParsedVoiceCommand[],
  handlers: PostPaymentHandlers,
): void => {
  const postPaymentIntents = [
    'print_receipt',
    'share_receipt',
    'cancel_transaction',
    'finish',
  ];

  const relevant = commands.filter(cmd =>
    postPaymentIntents.includes(cmd.intent),
  );

  if (relevant.length === 0) return;

  // Execute in priority order (cancel > share > print > finish) — only one.
  for (const command of relevant) {
    if (command.intent === 'cancel_transaction') {
      const reason =
        typeof command.slots?.reason === 'string'
          ? command.slots.reason
          : undefined;
      handlers.handleCancel(reason);
      return;
    }

    if (command.intent === 'print_receipt') {
      handlers.handlePrint();
      return;
    }

    if (command.intent === 'share_receipt') {
      handlers.handleShare();
      return;
    }

    if (command.intent === 'finish') {
      handlers.handleFinish();
      return;
    }
  }
};
