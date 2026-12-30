import { mapDays } from './mapDays';

const today = '2026-03-02';
const statusOf = (date: string, history: { date: string; complete: boolean }[], todayDone = false) =>
  mapDays(today, history, todayDone).find((d) => d.date === date)?.status;

test('a new duo starts today, with no missed days behind it', () => {
  expect(mapDays(today, [], false).map((d) => d.day)).toEqual([0, 1, 2]);
});

test('the map begins at the first day that somebody trained', () => {
  const days = mapDays(today, [{ date: '2026-02-27', complete: true }], false);
  expect(days[0]).toEqual({ date: '2026-02-27', day: -3, number: 27, status: 'complete' });
});

test('the map goes back 27 days at most', () => {
  expect(mapDays(today, [{ date: '2025-06-01', complete: true }], false)[0].day).toBe(-27);
});

test('each day shows who trained', () => {
  const history = [{ date: '2026-02-26', complete: true }, { date: '2026-02-28', complete: false }];
  expect(statusOf('2026-02-28', history)).toBe('trained');
  expect(statusOf('2026-02-27', history)).toBe('empty');
  expect(statusOf('2026-03-03', history)).toBe('next');
  expect(statusOf(today, history)).toBe('today');
  expect(statusOf(today, history, true)).toBe('todayDone');
});
