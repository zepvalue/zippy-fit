import React from 'react';
import { Alert } from 'react-native';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import MeScreen from './MeScreen';

const mockDeleteAccount = jest.fn();
const mockSignOut = jest.fn();
const mockNudge = jest.fn();
const mockQueries: Record<string, unknown> = {
  'users:current': { email: 'ana@example.com' },
  'dashboard:get': { code: 'K7QP', member_count: 2, freezes_available: 2, partner_completed_today: false },
};

jest.mock('convex/react', () => {
  const { getFunctionName } = jest.requireActual('convex/server');
  return {
    useQuery: (ref: unknown) => mockQueries[getFunctionName(ref)],
    useMutation: (ref: unknown) => (getFunctionName(ref) === 'teams:nudge' ? mockNudge : mockDeleteAccount),
  };
});

jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }), Stack: { Screen: () => null } }));

jest.mock('@convex-dev/auth/react', () => ({
  useAuthActions: () => ({ signOut: mockSignOut }),
}));

// Pull the destructive button out of the Alert spy and press it.
function confirmDeletion() {
  const [, , buttons] = (Alert.alert as jest.Mock).mock.calls.at(-1);
  const destructive = buttons.find((b: { style?: string }) => b.style === 'destructive');
  expect(destructive).toBeDefined();
  return destructive.onPress() as Promise<void>;
}

const renderScreen = async () => await render(<MeScreen />);

describe('MeScreen', () => {
  it('shows the invite code and the number of freezes', async () => {
    const { getByText, getByLabelText } = await renderScreen();
    expect(getByText('K7QP')).toBeTruthy();
    expect(getByLabelText('Streak freezes: 2')).toBeTruthy();
  });

  it("shows Zippy in the duo's mood", async () => {
    const before = mockQueries['dashboard:get'];
    mockQueries['dashboard:get'] = {
      code: 'K7QP', member_count: 2, freezes_available: 2, partner_completed_today: false, status: 'AT_RISK',
      today: '2026-01-10', last_miss: { day: '2026-01-09', outcome: 'heart' },
    };
    const { getByRole } = await renderScreen();
    mockQueries['dashboard:get'] = before;
    expect(getByRole('button', { name: 'Zippy' }).props.accessibilityValue.text).toBe('worried');
  });

  it('nudges the partner', async () => {
    mockNudge.mockResolvedValue({});
    const { getByText, findByText } = await renderScreen();
    await fireEvent.press(getByText('Nudge partner'));
    expect(mockNudge).toHaveBeenCalledTimes(1);
    expect(await findByText('Sent')).toBeTruthy();
  });

  it('replays the tutorial', async () => {
    const { getByText } = await renderScreen();
    await fireEvent.press(getByText('How to play'));
    expect(getByText('Welcome to ZippyFit')).toBeTruthy();
  });
});

describe('MeScreen account deletion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockDeleteAccount.mockResolvedValue({ success: true });
    mockSignOut.mockResolvedValue(undefined);
  });

  it('offers a delete account control', async () => {
    const { getByText } = await renderScreen();
    expect(getByText('Delete account')).toBeTruthy();
  });

  it('does not delete on the first tap — it asks first', async () => {
    const { getByText } = await renderScreen();
    await fireEvent.press(getByText('Delete account'));

    expect(Alert.alert).toHaveBeenCalled();
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });

  it('warns that deletion is permanent', async () => {
    const { getByText } = await renderScreen();
    await fireEvent.press(getByText('Delete account'));

    const [title, message] = (Alert.alert as jest.Mock).mock.calls.at(-1);
    expect(`${title} ${message}`.toLowerCase()).toMatch(/permanent|cannot be undone/);
  });

  it('deletes and signs out once confirmed', async () => {
    const { getByText } = await renderScreen();
    await fireEvent.press(getByText('Delete account'));
    await act(confirmDeletion);

    await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalledTimes(1));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('does not sign out if the deletion fails', async () => {
    mockDeleteAccount.mockRejectedValue(new Error('convex exploded'));
    const { getByText } = await renderScreen();
    await fireEvent.press(getByText('Delete account'));
    await act(confirmDeletion);

    await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalled());
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('never surfaces the raw backend error to the user', async () => {
    mockDeleteAccount.mockRejectedValue(new Error('convex exploded: table users'));
    const { getByText } = await renderScreen();
    await fireEvent.press(getByText('Delete account'));
    await act(confirmDeletion);

    await waitFor(() => {
      const shown = (Alert.alert as jest.Mock).mock.calls.map((c) => c.join(' ')).join(' ');
      expect(shown).not.toMatch(/convex exploded/);
    });
  });

  it('cannot be re-triggered while a deletion is in flight', async () => {
    let resolve: (v: unknown) => void = () => {};
    mockDeleteAccount.mockReturnValue(new Promise((r) => { resolve = r; }));

    const { getByText, queryByText } = await renderScreen();
    await fireEvent.press(getByText('Delete account'));
    let pending: Promise<void> = Promise.resolve();
    await act(async () => { pending = confirmDeletion(); });

    // The label is swapped for a spinner, so there is nothing left to tap.
    await waitFor(() => expect(queryByText('Delete account')).toBeNull());
    expect(mockDeleteAccount).toHaveBeenCalledTimes(1);

    resolve({ success: true });
    await act(() => pending);
  });
});
