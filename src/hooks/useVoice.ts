import { useEffect, useMemo, useState } from 'react';
import { parseIntentStream, ParsedVoiceCommand } from '../utils/parseIntent';
import {
  parsePaymentMethodStream,
  type DiscountOption,
} from '../utils/parsePaymentMethod';
import { parseCustomerSelectionStream } from '../utils/parseCustomerSelection';
import { parsePostPayment, parsePostPaymentStream } from '../utils/parsePostPayment';
import {
  dispatchVoiceCommands,
  VoiceActionHandlers,
} from '../services/voiceDispatcher';

export type VoiceTestMode =
  | 'product_selection'
  | 'payment_method'
  | 'customer_selection'
  | 'post_payment';

type UseVoiceOptions = {
  productNames?: string[];
  discountOptions?: DiscountOption[];
  activeMode?: VoiceTestMode;
};

export const useVoice = (
  handlers: VoiceActionHandlers,
  options?: UseVoiceOptions,
) => {
  const [lastCommands, setLastCommands] = useState<ParsedVoiceCommand[]>([]);
  const productNames = options?.productNames;
  const discountOptions = options?.discountOptions;
  const activeMode = options?.activeMode ?? 'product_selection';

  useEffect(() => {
    setLastCommands([]);
  }, [activeMode, productNames, discountOptions]);

  const parseTranscript = (text: string, names?: string[]) => {
    switch (activeMode) {
      case 'payment_method':
        return parsePaymentMethodStream(text, { discountOptions });
      case 'customer_selection':
        return parseCustomerSelectionStream(text);
      case 'post_payment':
        return parsePostPaymentStream(text);
      case 'product_selection':
      default:
        return parseIntentStream(text, names);
    }
  };

  const handleTranscript = async (text: string) => {
    console.log("input: ", text);
    const parsedResult = parseTranscript(text, productNames);
    const parsed = Array.isArray(parsedResult) ? parsedResult : [parsedResult];
    // console.log(parsed);
    setLastCommands(parsed);
    return dispatchVoiceCommands(parsed, handlers);
  };

  return useMemo(
    () => ({
      lastCommands,
      handleTranscript,
    }),
    [handleTranscript, lastCommands],
  );
};
