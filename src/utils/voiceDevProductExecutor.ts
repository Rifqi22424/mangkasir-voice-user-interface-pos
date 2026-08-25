import type { Product } from '../types/ProductInterface';
import type { ParsedVoiceCommand } from './parseIntent';
import { normalizeVoiceText } from './normalizeVoiceText';

type CartItem = {
  item: Product;
  quantity: number;
  tabId: number;
};

type ApplyProductVoiceCommandsInput = {
  prevCart: CartItem[];
  commands: ParsedVoiceCommand[];
  products: Product[];
  tabId: number;
};

const resolveQty = (value: unknown, fallback = 1): number => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }

  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.round(parsed));
    }
  }

  return fallback;
};

const findProductByVoiceName = (products: Product[], spokenName?: string): Product | null => {
  if (!spokenName || products.length === 0) return null;

  const normalizedSpoken = normalizeVoiceText(spokenName);
  if (!normalizedSpoken) return null;

  const exact = products.find(product => {
    const candidate = normalizeVoiceText(product?.name || '');
    return candidate === normalizedSpoken;
  });
  if (exact) return exact;

  const partial = products.find(product => {
    const candidate = normalizeVoiceText(product?.name || '');
    return candidate.includes(normalizedSpoken) || normalizedSpoken.includes(candidate);
  });

  return partial || null;
};

export const applyProductVoiceCommands = ({
  prevCart,
  commands,
  products,
  tabId,
}: ApplyProductVoiceCommandsInput): CartItem[] => {
  const productCommands = commands.filter(
    command =>
      command.intent === 'add_product' ||
      command.intent === 'edit_quantity' ||
      command.intent === 'decrease_product' ||
      command.intent === 'delete_product',
  );

  if (productCommands.length === 0) return prevCart;

  let nextCart = [...prevCart];

  productCommands.forEach(command => {
    const spokenName =
      typeof command.slots?.product_name === 'string'
        ? command.slots.product_name
        : undefined;

    const product = findProductByVoiceName(products, spokenName);
    if (!product) return;

    const index = nextCart.findIndex(
      cartItem =>
        cartItem.tabId === tabId &&
        (cartItem.item.guid === product.guid || cartItem.item.id === product.id),
    );

    if (command.intent === 'add_product') {
      const qtyToAdd = resolveQty(command.slots?.qty, 1);
      if (qtyToAdd <= 0) return;

      if (index >= 0) {
        nextCart[index] = {
          ...nextCart[index],
          quantity: nextCart[index].quantity + qtyToAdd,
        };
      } else {
        nextCart.push({ item: product, quantity: qtyToAdd, tabId });
      }
      return;
    }

    if (command.intent === 'edit_quantity') {
      const nextQty = resolveQty(command.slots?.qty, 1);

      if (index >= 0) {
        if (nextQty <= 0) {
          nextCart = nextCart.filter((_, itemIndex) => itemIndex !== index);
        } else {
          nextCart[index] = {
            ...nextCart[index],
            quantity: nextQty,
          };
        }
      } else if (nextQty > 0) {
        nextCart.push({ item: product, quantity: nextQty, tabId });
      }
      return;
    }

    if (command.intent === 'decrease_product') {
      const decreaseBy = resolveQty(command.slots?.qty, 1);
      if (decreaseBy <= 0 || index < 0) return;

      const newQty = nextCart[index].quantity - decreaseBy;
      if (newQty <= 0) {
        nextCart = nextCart.filter((_, itemIndex) => itemIndex !== index);
      } else {
        nextCart[index] = { ...nextCart[index], quantity: newQty };
      }
      return;
    }

    if (command.intent === 'delete_product') {
      if (index < 0) return;
      nextCart = nextCart.filter((_, itemIndex) => itemIndex !== index);
    }
  });

  return nextCart;
};
