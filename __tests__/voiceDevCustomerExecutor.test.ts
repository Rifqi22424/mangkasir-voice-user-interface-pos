import { executeCustomerVoiceCommands } from '../src/utils/voiceDevCustomerExecutor';

describe('voiceDevCustomerExecutor', () => {
  test('search_customer selects existing tab if found', () => {
    const handleSelectCustomer = jest.fn();
    const addCustomerDirectly = jest.fn();

    executeCustomerVoiceCommands(
      [
        {
          intent: 'search_customer',
          slots: { customer: 'budi' },
          confidence: 0.9,
          raw: 'cari budi',
          normalized: 'cari budi',
        },
      ],
      {
        tabs: [{ id: 1, name: 'budi' }],
        handleSelectCustomer,
        handleEditName: jest.fn(),
        addCustomerDirectly,
      }
    );

    expect(handleSelectCustomer).toHaveBeenCalledWith({ id: 1, name: 'budi' });
    expect(addCustomerDirectly).not.toHaveBeenCalled();
  });

  test('search_customer creates customer directly if not found in tabs/existing', () => {
    const handleSelectCustomer = jest.fn();
    const addCustomerDirectly = jest.fn();
    const setTabName = jest.fn();

    executeCustomerVoiceCommands(
      [
        {
          intent: 'search_customer',
          slots: { customer: 'budi' },
          confidence: 0.9,
          raw: 'cari budi',
          normalized: 'cari budi',
        },
      ],
      {
        tabs: [],
        allCustomers: [],
        handleSelectCustomer,
        handleEditName: jest.fn(),
        addCustomerDirectly,
        setTabName,
      }
    );

    expect(handleSelectCustomer).not.toHaveBeenCalled();
    expect(setTabName).toHaveBeenCalledWith('budi');
    expect(addCustomerDirectly).toHaveBeenCalledWith('budi', '', '');
  });

  test('edit_customer calls editCustomerDirectly if new details are specified', () => {
    const editCustomerDirectly = jest.fn();
    const handleEditName = jest.fn();

    executeCustomerVoiceCommands(
      [
        {
          intent: 'edit_customer',
          slots: { currentName: 'budi', name: 'ujang', phone: '0857' },
          confidence: 0.9,
          raw: 'ubah budi menjadi ujang wa 0857',
          normalized: 'ubah budi menjadi ujang wa 0857',
        },
      ],
      {
        tabs: [{ id: 1, name: 'budi' }],
        handleSelectCustomer: jest.fn(),
        handleEditName,
        editCustomerDirectly,
      }
    );

    expect(editCustomerDirectly).toHaveBeenCalledWith(1, 'ujang', '0857', undefined);
    expect(handleEditName).not.toHaveBeenCalled();
  });

  test('edit_customer opens edit modal if no new details are specified', () => {
    const editCustomerDirectly = jest.fn();
    const handleEditName = jest.fn();

    executeCustomerVoiceCommands(
      [
        {
          intent: 'edit_customer',
          slots: { currentName: 'budi' },
          confidence: 0.9,
          raw: 'ubah budi',
          normalized: 'ubah budi',
        },
      ],
      {
        tabs: [{ id: 1, name: 'budi' }],
        handleSelectCustomer: jest.fn(),
        handleEditName,
        editCustomerDirectly,
      }
    );

    expect(handleEditName).toHaveBeenCalledWith({ id: 1, name: 'budi' });
    expect(editCustomerDirectly).not.toHaveBeenCalled();
  });
});
