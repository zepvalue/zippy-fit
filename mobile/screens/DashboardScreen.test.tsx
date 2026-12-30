import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ConvexError } from 'convex/values';
import { Alert, Share } from 'react-native';
import DashboardScreen from './DashboardScreen';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

const mockQueries: Record<string, unknown> = {};
const mockMutations: Record<string, jest.Mock> = {};

jest.mock('convex/react', () => {
  const { getFunctionName } = jest.requireActual('convex/server');
  return {
    useQuery: (ref: unknown) => mockQueries[getFunctionName(ref)],
    useMutation: (ref: unknown) => mockMutations[getFunctionName(ref)],
  };
});

const duo = {
  has_team: true, team_id: 't', team_name: 'Duo', code: 'K7QP', member_count: 2, hearts: 2, streak: 12,
  freezes_available: 1, status: 'AT_RISK', user_completed_today: false, partner_completed_today: false,
  spot_requested_by: null, can_request_spot: true, last_miss: null, needs_time_zone: false,
  nudged_by_partner: false, milestone_to_show: null, today: '2026-01-10',
};

async function show(changes: Partial<Record<keyof typeof duo, unknown>> = {}) {
  mockQueries['dashboard:get'] = { ...duo, ...changes };
  return await render(<DashboardScreen />);
}

const slide = () =>
  fireEvent(screen.getByRole('button', { name: 'Slide when done' }), 'accessibilityAction', {
    nativeEvent: { actionName: 'activate' },
  });

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockQueries['challenges:get'] = { text: '30 minutes of cardio' };
  mockQueries['workouts:history'] = [{ date: '2026-01-09', complete: true }];
  for (const name of ['workouts:log', 'teams:nudge', 'teams:spot', 'teams:ensureTimeZone', 'users:seeMilestone']) {
    mockMutations[name] = jest.fn().mockResolvedValue({});
  }
});
afterEach(() => jest.restoreAllMocks());

test('shows the challenge, streak and hearts', async () => {
  await show();
  expect(screen.getByText('30 minutes of cardio')).toBeTruthy();
  expect(screen.getByLabelText('Streak: 12 days')).toBeTruthy();
  expect(screen.getByLabelText('Hearts: 2 of 3')).toBeTruthy();
});

test('sliding logs the workout', async () => {
  await show();
  await slide();
  expect(mockMutations['workouts:log']).toHaveBeenCalledTimes(1);
});

test('a second slide is ignored while the first is saving', async () => {
  let finish: (value: unknown) => void = () => {};
  mockMutations['workouts:log'].mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await show();
  await slide();
  await slide();
  expect(mockMutations['workouts:log']).toHaveBeenCalledTimes(1);
  await act(async () => finish({}));
});

test('after training you can wake up your partner once', async () => {
  await show({ user_completed_today: true });
  await fireEvent.press(screen.getByRole('button', { name: 'Wake them up' }));
  expect(mockMutations['teams:nudge']).toHaveBeenCalledTimes(1);
  expect(await screen.findByText('Nudge sent')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Wake them up' })).toBeNull();
});

test('asking for a spot takes two steps', async () => {
  await show();
  await fireEvent.press(screen.getByRole('button', { name: "Can't today?" }));
  expect(mockMutations['teams:spot']).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Ask for a spot' }));
  expect(mockMutations['teams:spot']).toHaveBeenCalledTimes(1);
});

test('hides the spot link when you cannot ask', async () => {
  await show({ can_request_spot: false });
  expect(screen.queryByText("Can't today?")).toBeNull();
});

test('shows the reason when the server refuses a spot', async () => {
  mockMutations['teams:spot'].mockRejectedValue(new ConvexError('You can ask for one spot every 7 days.'));
  await show();
  await fireEvent.press(screen.getByRole('button', { name: "Can't today?" }));
  await fireEvent.press(screen.getByRole('button', { name: 'Ask for a spot' }));
  expect(Alert.alert).toHaveBeenCalledWith(expect.any(String), 'You can ask for one spot every 7 days.');
});

test('without a partner you can share the code, or train alone', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
  await show({ member_count: 1, can_request_spot: false });
  await fireEvent.press(screen.getByRole('button', { name: 'Invite my partner' }));
  expect(share.mock.calls[0][0]).toMatchObject({ message: expect.stringContaining('K7QP') });
  await fireEvent.press(screen.getByRole('button', { name: 'Train alone today' }));
  expect(screen.getByRole('button', { name: 'Slide when done' })).toBeTruthy();
});

test('an older duo sends its time zone once', async () => {
  await show({ needs_time_zone: true });
  expect(mockMutations['teams:ensureTimeZone']).toHaveBeenCalledWith({ time_zone: expect.any(String) });
});

describe('milestone screen', () => {
  const dayDone = { status: 'SAFE', user_completed_today: true, partner_completed_today: true };

  test('opens on a new milestone, and closing it saves that you saw it', async () => {
    await show({ ...dayDone, streak: 7, milestone_to_show: 7 });
    expect(screen.getByRole('header', { name: '7 day streak' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep going' }));
    expect(mockMutations['users:seeMilestone']).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('header', { name: '7 day streak' })).toBeNull();
  });

  test('names the milestone, not the streak of today', async () => {
    await show({ streak: 45, milestone_to_show: 30 });
    expect(screen.getByRole('header', { name: '30 day streak' })).toBeTruthy();
    expect(screen.queryByText(/45 days/)).toBeNull();
  });

  test('a new milestone on the same day still opens after you closed an older one', async () => {
    await show({ streak: 6, milestone_to_show: 3 });
    await fireEvent.press(screen.getByRole('button', { name: 'Keep going' }));
    mockQueries['dashboard:get'] = { ...duo, ...dayDone, streak: 7, milestone_to_show: 7 };
    await screen.rerender(<DashboardScreen />);
    expect(screen.getByRole('header', { name: '7 day streak' })).toBeTruthy();
  });

  test('closes even when the save fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockMutations['users:seeMilestone'].mockRejectedValue(new Error('offline'));
    await show({ ...dayDone, streak: 7, milestone_to_show: 7 });
    await fireEvent.press(screen.getByRole('button', { name: 'Keep going' }));
    expect(screen.queryByRole('header', { name: '7 day streak' })).toBeNull();
  });
});
