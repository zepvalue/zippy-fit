import type { Id } from '../../../convex/_generated/dataModel';
import { SITUATION_LINES, type Situation } from '../../zippy/lines';
import { homeState } from '../homeState';

const duo: Parameters<typeof homeState>[0] = {
  member_count: 2,
  team_id: 'team1' as Id<'teams'>,
  status: 'AT_RISK',
  streak: 12,
  user_completed_today: false,
  partner_completed_today: false,
  spot_requested_by: null,
  nudged_by_partner: false,
  last_miss: null,
  today: '2026-01-10',
};

const linesFor = (situation: Situation, streak = duo.streak) =>
  SITUATION_LINES[situation].map((line) => line.replace('{streak}', String(streak)));

test('a normal day asks you to slide', () => {
  const state = homeState(duo);
  expect(state).toMatchObject({ action: 'slide', mood: 'happy' });
  expect(linesFor('greeting')).toContain(state.says);
});

test('after you train, the action is to wake up your partner', () => {
  const state = homeState({ ...duo, user_completed_today: true });
  expect(state).toMatchObject({ action: 'nudge', mood: 'sleepy' });
  expect(linesFor('partnerAsleep')).toContain(state.says);
});

test('a complete day shows the new streak', () => {
  const state = homeState({ ...duo, user_completed_today: true, status: 'SAFE', streak: 13 });
  expect(state).toMatchObject({ action: 'done', mood: 'happy' });
  expect(state.says).toMatch(/13/);
});

test('the first complete day does not say "1 days"', () => {
  const state = homeState({ ...duo, user_completed_today: true, status: 'SAFE', streak: 1 });
  expect(linesFor('doneDayOne')).toContain(state.says);
});

test.each([3, 7, 14, 30, 50, 100, 200])('Zippy is proud on milestone day %i', (streak) => {
  const state = homeState({ ...duo, user_completed_today: true, status: 'SAFE', streak });
  expect(state).toMatchObject({ action: 'done', mood: 'proud' });
  expect(linesFor('milestone', streak)).toContain(state.says);
});

test('Zippy is proud on a day that earns a freeze', () => {
  const state = homeState({ ...duo, user_completed_today: true, status: 'SAFE', streak: 20 });
  expect(state).toMatchObject({ action: 'done', mood: 'proud' });
  expect(linesFor('freezeEarned', 20)).toContain(state.says);
});

test('a milestone is not shown before the day is complete', () => {
  expect(homeState({ ...duo, streak: 7 }).mood).toBe('happy');
});

test('without a partner the action is to invite', () => {
  const state = homeState({ ...duo, member_count: 1, user_completed_today: true });
  expect(state).toMatchObject({ action: 'invite', mood: 'happy' });
  expect(linesFor('invite')).toContain(state.says);
});

test.each([
  ['heart', 'worried', 'lostHeart'],
  ['reset', 'sad', 'reset'],
  ['freeze', 'frozen', 'freezeSaved'],
] as const)('after a missed day (%s) Zippy is %s and says what happened', (outcome, mood, situation) => {
  const state = homeState({ ...duo, last_miss: { day: '2026-01-09', outcome } });
  expect(state).toMatchObject({ action: 'slide', mood });
  expect(linesFor(situation)).toContain(state.says);
});

test("a partner's spot request comes before other messages", () => {
  const state = homeState({
    ...duo,
    spot_requested_by: 'partner',
    nudged_by_partner: true,
    partner_completed_today: true,
    last_miss: { day: '2026-01-09', outcome: 'heart' },
  });
  expect(linesFor('spotForTwo')).toContain(state.says);
});

test('your own spot request tells you that your partner was asked', () => {
  expect(linesFor('spotAsked')).toContain(homeState({ ...duo, spot_requested_by: 'me' }).says);
});

test('Zippy cheers when your partner nudges you', () => {
  const state = homeState({ ...duo, nudged_by_partner: true, partner_completed_today: true });
  expect(state).toMatchObject({ action: 'slide', mood: 'cheering' });
  expect(linesFor('nudged')).toContain(state.says);
});

test('Zippy cheers when your partner trained and you have not', () => {
  const state = homeState({ ...duo, partner_completed_today: true });
  expect(state).toMatchObject({ action: 'slide', mood: 'cheering' });
  expect(linesFor('partnerDone')).toContain(state.says);
});

test("today's news from your partner comes before yesterday's miss", () => {
  const state = homeState({
    ...duo,
    partner_completed_today: true,
    last_miss: { day: '2026-01-09', outcome: 'heart' },
  });
  expect(state.mood).toBe('cheering');
});
