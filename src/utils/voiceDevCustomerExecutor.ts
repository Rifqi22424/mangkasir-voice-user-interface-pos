import type { ParsedVoiceCommand } from './parseIntent';
import { normalizeVoiceText } from './normalizeVoiceText';

type CustomerTab = {
  id: number;
  name?: string;
};

type CustomerExecutorHandlers = {
  tabs: CustomerTab[];
  allCustomers?: any[];
  selectedCustomer?: CustomerTab | null;
  handleSelectCustomer: (customer: any) => void;
  handleEditName: (tab: any) => void;
  removeTab?: (id: number) => void;
  addWalkIn?: () => void;
  openAddCustomer?: () => void;
  showAllCustomer?: () => void;
  addCustomerDirectly?: (name: string, phone?: string, address?: string) => Promise<void>;
  addCustomerFromExisting?: (customer: any) => Promise<void>;
  editCustomerDirectly?: (tabId: number, name: string, phone?: string, address?: string) => Promise<void>;
  setTabName?: (name: string) => void;
  setTabPhone?: (phone: string) => void;
  setTabAddress?: (address: string) => void;
  onCustomerNotFound?: (name: string) => void;
};

const toNormalized = (value?: string) => normalizeVoiceText(value || '');

const findTabByName = (tabs: CustomerTab[], name?: string): CustomerTab | null => {
  const normalizedName = toNormalized(name);
  if (!normalizedName) return null;

  const exact = tabs.find(tab => toNormalized(tab?.name) === normalizedName);
  if (exact) return exact;

  const partial = tabs.find(tab => {
    const normalizedTabName = toNormalized(tab?.name);
    return (
      normalizedTabName.includes(normalizedName) ||
      normalizedName.includes(normalizedTabName)
    );
  });

  return partial || null;
};

export const executeCustomerVoiceCommands = (
  commands: ParsedVoiceCommand[],
  handlers: CustomerExecutorHandlers,
) => {
  const customerCommands = commands.filter(command =>
    [
      'search_customer',
      'add_walkin',
      'create_customer',
      'delete_tab',
      'edit_customer',
      'upgrade_walkin',
    ].includes(command.intent),
  );

  customerCommands.forEach(command => {
    if (command.intent === 'add_walkin') {
      handlers.addWalkIn?.();
      return;
    }

    if (command.intent === 'create_customer') {
      const name = command.slots?.name;
      const phone = command.slots?.phone;
      const address = command.slots?.address;
      if (name) {
        handlers.setTabName?.(String(name));
        handlers.setTabPhone?.(String(phone || ''));
        handlers.setTabAddress?.(String(address || ''));
        handlers.addCustomerDirectly?.(String(name), String(phone || ''), String(address || ''));
      } else {
        handlers.openAddCustomer?.();
      }
      return;
    }

    if (command.intent === 'search_customer') {
      const targetName =
        (typeof command.slots?.customer === 'string' && command.slots.customer) ||
        (typeof command.slots?.name === 'string' && command.slots.name) ||
        undefined;
      if (targetName) {
        const tab = findTabByName(handlers.tabs, targetName);
        if (tab) {
          handlers.handleSelectCustomer(tab);
        } else {
          const existingCustomer = findTabByName(handlers.allCustomers || [], targetName);
          if (existingCustomer) {
            handlers.addCustomerFromExisting?.(existingCustomer);
          } else {
            handlers.setTabName?.(targetName);
            handlers.addCustomerDirectly?.(targetName, '', '');
          }
        }
      } else {
        handlers.showAllCustomer?.();
      }
      return;
    }

    if (command.intent === 'delete_tab') {
      const targetName =
        (typeof command.slots?.tabName === 'string' && command.slots.tabName) ||
        (typeof command.slots?.customer === 'string' && command.slots.customer) ||
        undefined;

      const targetTab = findTabByName(handlers.tabs, targetName) || handlers.selectedCustomer || null;
      if (targetTab?.id != null) {
        handlers.removeTab?.(targetTab.id);
      }
      return;
    }

    if (command.intent === 'edit_customer' || command.intent === 'upgrade_walkin') {
      const targetName =
        (typeof command.slots?.currentName === 'string' && command.slots.currentName) ||
        (typeof command.slots?.tabName === 'string' && command.slots.tabName) ||
        (typeof command.slots?.customer === 'string' && command.slots.customer) ||
        undefined;

      const targetTab = findTabByName(handlers.tabs, targetName) || handlers.selectedCustomer || null;
      if (targetTab) {
        const name = typeof command.slots?.name === 'string' ? command.slots.name : undefined;
        const phone = typeof command.slots?.phone === 'string' ? command.slots.phone : undefined;
        const address = typeof command.slots?.address === 'string' ? command.slots.address : undefined;

        if (name || phone || address) {
          handlers.editCustomerDirectly?.(targetTab.id, name || '', phone, address);
        } else {
          handlers.handleEditName(targetTab);
        }
      }
    }
  });
};
