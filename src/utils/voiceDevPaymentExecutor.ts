import type { ParsedVoiceCommand } from './parseIntent';
import { normalizeVoiceText } from './normalizeVoiceText';

type DiscountItem = {
  key?: string;
  value: string;
};

type PaymentExecutorHandlers = {
  setSelectedPaymentMethod: (id: number) => void;
  setSelectedDiscount: (id: string | undefined) => void;
  setNominalDiscount: (value: number) => void;
  setTotalInputValue: (value: string) => void;
  setPaymentAmount: (value: string) => void;
  setTransactionDate: (date: Date) => void;
  handleDiscountReset: () => void;
  handleClearCart: () => void;
  formatCurrencyInput: (value: string) => string;
  totalAmountWithOutTaxDiscount: number;
  totalAmount: number;
  discountData?: DiscountItem[];
};

const parseDateFromSlot = (slot?: string): Date | null => {
  if (!slot) return null;
  const normalized = normalizeVoiceText(slot);
  const now = new Date();

  // if (normalized.includes('hari ini')) return now;
  // if (normalized.includes('kemarin')) {
  //   const d = new Date(now);
  //   d.setDate(d.getDate() - 1);
  //   return d;
  // }
  // if (normalized.includes('besok')) {
  //   const d = new Date(now);
  //   d.setDate(d.getDate() + 1);
  //   return d;
  // }

  const parts = slot.split('-').map(part => Number(part));
  if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    const [day, month, year] = parts;
    const fullYear = Number.isFinite(year) ? year : now.getFullYear();
    const parsed = new Date(fullYear, Math.max(month - 1, 0), day);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  return null;
};

const PAYMENT_METHOD_ID: Record<string, number> = {
  cash: 1,
  qris: 2,
  transfer: 3,
};

const getDiscountName = (value: string) =>
  value.split('-')[0].trim();

const findDiscountIdByLabel = (
  discountData: DiscountItem[] | undefined,
  label?: string,
): string | null => {
  if (!label || !discountData?.length) return null;

  const normalizedLabel = normalizeVoiceText(label);

  const match = discountData.find(item => {
    const discountName = normalizeVoiceText(
      getDiscountName(item.value),
    );

    return (
      discountName === normalizedLabel ||
      discountName.includes(normalizedLabel) ||
      normalizedLabel.includes(discountName)
    );
  });

  return match?.key ?? null;
};

const findDiscountValueById = (
  discountData: DiscountItem[] | undefined,
  discountId?: string,
): number | null => {
  if (!discountId || !discountData?.length) return null;

  const match = discountData.find(item => item.key === discountId);

  if (!match) return null;

  const discountPart = match.value.split('-')[1]?.trim();

  const value = Number(discountPart?.replace('%', ''));

  return Number.isNaN(value) ? null : value;
}

export const executePaymentVoiceCommands = (
  commands: ParsedVoiceCommand[],
  handlers: PaymentExecutorHandlers,
) => {
  const paymentCommands = commands.filter(command =>
    [
      'change_payment_method',
      'add_discount',
      'remove_discount',
      'change_total_payment',
      'add_nominal_payment',
      'clear_cart',
      'change_tx_date',
    ].includes(command.intent),
  );
  console.log("f1 ", commands);

  let pendingDiscount = 0;

  paymentCommands.forEach(command => {
    console.log("paymentCommands f1", paymentCommands);
    if (command.intent === 'change_payment_method') {
      const method =
        typeof command.slots?.method === 'string' ? command.slots.method.toLowerCase() : '';
      const nextId = PAYMENT_METHOD_ID[method];
      if (nextId) handlers.setSelectedPaymentMethod(nextId);
      return;
    }

    if (command.intent === 'remove_discount') {
      handlers.setNominalDiscount(0);
      handlers.setTotalInputValue('');
      handlers.handleDiscountReset();
      pendingDiscount = 0;
      return;
    }

    if (command.intent === 'add_discount') {
      const discountId =
        typeof command.slots?.discount_id === 'string'
          ? command.slots.discount_id
          : findDiscountIdByLabel(
              handlers.discountData,
              typeof command.slots?.label === 'string' ? command.slots.label : undefined,
            );

      console.log("discountId ", discountId);

      if (discountId) {
        handlers.setNominalDiscount(0);
        handlers.setTotalInputValue('');
        handlers.setSelectedDiscount(discountId);

        const discountValue = findDiscountValueById(handlers.discountData, discountId);
        if (discountValue) {
          pendingDiscount = discountValue;
        }
        return;
      }

      const nominal =
        typeof command.slots?.nominal === 'number'
          ? command.slots.nominal
          : typeof command.slots?.nominal === 'string'
            ? Number(command.slots.nominal)
            : NaN;

      if (Number.isFinite(nominal) && nominal > 0) {
        handlers.setSelectedDiscount(undefined);
        handlers.setNominalDiscount(nominal);
        return;
      }
      return;
    }

    if (command.intent === 'change_total_payment') {
      const amount =
        typeof command.slots?.amount === 'number'
          ? command.slots.amount
          : typeof command.slots?.amount === 'string'
            ? Number(command.slots.amount)
            : NaN;

      if (Number.isFinite(amount) && amount >= 0) {
        const nominalDiscount = Math.max(0, handlers.totalAmountWithOutTaxDiscount - amount);
        handlers.setSelectedDiscount(undefined);
        handlers.setNominalDiscount(nominalDiscount);
        handlers.setTotalInputValue(handlers.formatCurrencyInput(String(Math.round(amount))));
      }
      return;
    }

    if (command.intent === 'add_nominal_payment') {
      const amountSlot = command.slots?.amount;
      if (amountSlot === 'exact') {
        console.log("pendingDiscount ", pendingDiscount);
        handlers.setPaymentAmount(handlers.formatCurrencyInput(String(Math.round(handlers.totalAmount  - (handlers.totalAmount * (pendingDiscount / 100))))));
        return;
      }

      const amount =
        typeof amountSlot === 'number'
          ? amountSlot
          : typeof amountSlot === 'string'
            ? Number(amountSlot)
            : NaN;

      if (Number.isFinite(amount) && amount >= 0) {
        handlers.setPaymentAmount(handlers.formatCurrencyInput(String(Math.round(amount))));
      }
      return;
    }

    if (command.intent === 'clear_cart') {
      handlers.handleClearCart();
      return;
    }

    if (command.intent === 'change_tx_date') {
      const dateValue =
        typeof command.slots?.date === 'string' ? command.slots.date : undefined;
      console.log("dateValue f1 ", dateValue);
      const parsedDate = parseDateFromSlot(dateValue);
      console.log("parsedDate f1", parsedDate);
      if (parsedDate) handlers.setTransactionDate(parsedDate);
    }
  });
};
