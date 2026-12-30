import { DAYS_PER_LAP, cameraAt, dayZ, project, trackPoint, visibleDays } from './trackPath';

const screen = { width: 390, height: 620 };
const at = (day: number, cameraDay = 0) => {
  const start = dayZ('2026-01-10');
  const camera = cameraAt(start + cameraDay * 6, screen);
  return project(camera, trackPoint(0, start + day * 6), screen);
};

test('the landscape repeats, so the track never ends', () => {
  const here = trackPoint(1, 3);
  const nextLap = trackPoint(1, 3 + DAYS_PER_LAP * 6);
  expect(nextLap[0]).toBeCloseTo(here[0]);
  expect(nextLap[1]).toBeCloseTo(here[1]);
});

test('each day the scenery moves on by one day', () => {
  expect(dayZ('2026-01-11') - dayZ('2026-01-10')).toBe(6);
});

test('days ahead are higher on the screen and further away', () => {
  const [yesterday, today, tomorrow] = [at(-1), at(0), at(1)];
  expect(tomorrow.y).toBeLessThan(today.y);
  expect(today.y).toBeLessThan(yesterday.y);
  expect(tomorrow.distance).toBeGreaterThan(today.distance);
});

test.each(['2026-01-10', '2026-01-13', '2026-01-16', '2026-01-19'])('today is on the screen on %s', (date) => {
  const z = dayZ(date);
  const point = project(cameraAt(z, screen), trackPoint(0, z), screen);
  expect(point.x).toBeGreaterThan(screen.width * 0.2);
  expect(point.x).toBeLessThan(screen.width * 0.8);
  expect(point.y).toBeGreaterThan(screen.height * 0.35);
  expect(point.y).toBeLessThan(screen.height * 0.75);
});

test('only days you can see can be tapped', () => {
  const start = dayZ('2026-01-10');
  const days = visibleDays(start, 0, screen).map((d) => d.day);
  expect(days).toEqual(expect.arrayContaining([-1, 0, 1, 2]));
  expect(days).not.toContain(-3);
});

test('after you travel back, older days can be tapped', () => {
  const start = dayZ('2026-01-10');
  const days = visibleDays(start, -10, screen).map((d) => d.day);
  expect(days).toContain(-10);
  expect(days).not.toContain(0);
});
