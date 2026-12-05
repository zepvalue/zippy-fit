import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ProfileModal from './ProfileModal';

const mockDeleteAccount = jest.fn();
const mockSignOut = jest.fn();

jest.mock('convex/react', () => ({
  useQuery: () => ({ email: 'ana@example.com' }),
  useMutation: () => mockDeleteAccount,
}));

jest.mock('@convex-dev/auth/react', () => ({
  useAuthActions: () => ({ signOut: mockSignOut }),
}));

// Pull the destructive button out of the Alert spy and press it.
function confirmDeletion() {
  const [, , buttons] = (Alert.alert as jest.Mock).mock.calls.at(-1);
  const destructive = buttons.find((b: { style?: string }) => b.style === 'destructive');
  expect(destructive).toBeDefined();
  return destructive.onPress();
}

async function renderModal(overrides = {}) {
  const onClose = jest.fn();
  const utils = await render(
    <ProfileModal
      visible
      onClose={onClose}
      code="AB12"
      onReplayTutorial={jest.fn()}
      {...overrides}
    />
  );
  return { ...utils, onClose };
}

describe('ProfileModal — account deletion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockDeleteAccount.mockResolvedValue({ success: true });
    mockSignOut.mockResolvedValue(undefined);
  });

  it('offers a delete account control', async () => {
    const { getByText } = await renderModal();
    expect(getByText('DELETE ACCOUNT')).toBeTruthy();
  });

  it('does not delete on the first tap — it asks first', async () => {
    const { getByText } = await renderModal();
    await fireEvent.press(getByText('DELETE ACCOUNT'));

    expect(Alert.alert).toHaveBeenCalled();
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });

  it('warns that deletion is permanent', async () => {
    const { getByText } = await renderModal();
    await fireEvent.press(getByText('DELETE ACCOUNT'));

    const [title, message] = (Alert.alert as jest.Mock).mock.calls.at(-1);
    expect(`${title} ${message}`.toLowerCase()).toMatch(/permanent|cannot be undone/);
  });

  it('deletes and signs out once confirmed', async () => {
    const { getByText, onClose } = await renderModal();
    await fireEvent.press(getByText('DELETE ACCOUNT'));
    await confirmDeletion();

    await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalledTimes(1));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();
  });

  it('does not sign out if the deletion fails', async () => {
    mockDeleteAccount.mockRejectedValue(new Error('convex exploded'));
    const { getByText } = await renderModal();
    await fireEvent.press(getByText('DELETE ACCOUNT'));
    await confirmDeletion();

    await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalled());
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('never surfaces the raw backend error to the user', async () => {
    mockDeleteAccount.mockRejectedValue(new Error('convex exploded: table users'));
    const { getByText } = await renderModal();
    await fireEvent.press(getByText('DELETE ACCOUNT'));
    await confirmDeletion();

    await waitFor(() => {
      const shown = (Alert.alert as jest.Mock).mock.calls.map((c) => c.join(' ')).join(' ');
      expect(shown).not.toMatch(/convex exploded/);
    });
  });

  it('cannot be re-triggered while a deletion is in flight', async () => {
    let resolve: (v: unknown) => void = () => {};
    mockDeleteAccount.mockReturnValue(new Promise((r) => { resolve = r; }));

    const { getByText, queryByText } = await renderModal();
    await fireEvent.press(getByText('DELETE ACCOUNT'));
    const pending = confirmDeletion();

    // The label is swapped for a spinner, so there is nothing left to tap.
    await waitFor(() => expect(queryByText('DELETE ACCOUNT')).toBeNull());
    expect(mockDeleteAccount).toHaveBeenCalledTimes(1);

    resolve({ success: true });
    await pending;
  });
});
