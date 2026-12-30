import { homeState } from '../homeState';

const duo: Parameters<typeof homeState>[0] = {
  member_count: 2,
  status: 'AT_RISK',
  streak: 12,
  user_completed_today: false,
  spot_requested_by: null,
  nudged_by_partner: false,
  last_miss: null,
  today: '2026-01-10',
};

test('a normal day asks you to slide', () => {
  expect(homeState(duo)).toMatchObject({ action: 'slide', mood: 'happy' });
});

test('after you train, the action is to wake up your partner', () => {
  expect(homeState({ ...duo, user_completed_today: true })).toMatchObject({ action: 'nudge', mood: 'sleepy' });
});

test('a complete day shows the new streak', () => {
  const state = homeState({ ...duo, user_completed_today: true, status: 'SAFE', streak: 13 });
  expect(state).toMatchObject({ action: 'done', mood: 'happy' });
  expect(state.says).toMatch(/13 days/);
});

test('without a partner the action is to invite', () => {
  expect(homeState({ ...duo, member_count: 1, user_completed_today: true })).toMatchObject({ action: 'invite' });
});

test.each([
  ['heart', 'worried', /lost a heart/i],
  ['reset', 'worried', /start again/i],
  ['freeze', 'happy', /freeze saved/i],
] as const)('after a missed day (%s) Zippy says what happened', (outcome, mood, says) => {
  const state = homeState({ ...duo, last_miss: { day: '2026-01-09', outcome } });
  expect(state).toMatchObject({ action: 'slide', mood });
  expect(state.says).toMatch(says);
});

test("a partner's spot request comes before other messages", () => {
  const state = homeState({
    ...duo,
    spot_requested_by: 'partner',
    nudged_by_partner: true,
    last_miss: { day: '2026-01-09', outcome: 'heart' },
  });
  expect(state.says).toMatch(/for two/i);
});

test('your own spot request tells you that your partner was asked', () => {
  expect(homeState({ ...duo, spot_requested_by: 'me' }).says).toMatch(/asked your partner/i);
});

test('a nudge from your partner is shown', () => {
  expect(homeState({ ...duo, nudged_by_partner: true }).says).toMatch(/partner is waiting/i);
});
