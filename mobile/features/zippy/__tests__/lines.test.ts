import { addDays } from '../../../convex/gameRules';
import { SITUATION_LINES, TAP_LINES, zippyLine, type Situation } from '../lines';

const situations = Object.keys(SITUATION_LINES) as Situation[];
const day = { today: '2026-01-10', team_id: 'team1' };

test.each(situations)('"%s" has 3 to 5 different lines', (situation) => {
  const lines = SITUATION_LINES[situation];
  expect(lines.length).toBeGreaterThanOrEqual(3);
  expect(lines.length).toBeLessThanOrEqual(5);
  expect(new Set(lines).size).toBe(lines.length);
});

test.each(situations)('"%s" never shows a placeholder', (situation) => {
  for (let i = 0; i < 10; i++) {
    expect(zippyLine(situation, { ...day, today: addDays(day.today, i) }, 13)).not.toMatch(/[{}]/);
  }
});

test('both partners see the same line on the same day', () => {
  expect(zippyLine('greeting', { ...day })).toBe(zippyLine('greeting', { ...day }));
});

test('the line changes over the days', () => {
  const month = Array.from({ length: 30 }, (_, i) => zippyLine('greeting', { ...day, today: addDays(day.today, i) }));
  expect(new Set(month).size).toBe(SITUATION_LINES.greeting.length);
});

test('two duos do not always get the same line', () => {
  const week = (team_id: string) =>
    Array.from({ length: 7 }, (_, i) => zippyLine('greeting', { team_id, today: addDays(day.today, i) })).join('|');
  expect(week('team1')).not.toBe(week('team2'));
});

test('a line can say the streak', () => {
  expect(zippyLine('done', day, 13)).toMatch(/13/);
});

test('Zippy has something to say on a tap in every mood', () => {
  for (const lines of Object.values(TAP_LINES)) expect(lines.length).toBeGreaterThanOrEqual(2);
});
