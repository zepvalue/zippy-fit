import { INSTANCE_SIZE, buildDayMarkers, buildScenery, buildTape, paint, type Colour, type Instances } from './trackMesh';
import { trackPoint } from './trackPath';

const colours = (items: Instances): Colour[] =>
  Array.from({ length: items.length / INSTANCE_SIZE }, (_, i) => {
    const at = i * INSTANCE_SIZE + 4;
    return [items[at], items[at + 1], items[at + 2]];
  });
const same = (a: Colour, b: Colour) => a.forEach((part, i) => expect(part).toBeCloseTo(b[i]));

test.each([
  [{ mine: false, partner: false }, paint.cream, paint.cream],
  [{ mine: false, partner: true }, paint.green, paint.cream],
  [{ mine: true, partner: false }, paint.cream, paint.green],
])('each arch post turns green when that person trains: %o', (arch, partner, mine) => {
  const posts = colours(buildDayMarkers([], 0, arch).post);
  same(posts[0], partner);
  same(posts[1], mine);
});

test('the tape hangs in two halves, swings open, and is gone', () => {
  const [whole, half] = [buildTape(0, 0), buildTape(0, 0.5)];
  expect(whole.length).toBe(2 * INSTANCE_SIZE);
  expect(half[1]).toBeLessThan(whole[1]);
  expect(half[7]).not.toBeCloseTo(whole[7]);
  expect(buildTape(0, 1).length).toBe(0);
});

test('a day you both trained has two gold flags, and today has none', () => {
  const { flag } = buildDayMarkers(
    [{ day: -1, number: 9, look: 'both' }, { day: 0, number: 10, look: 'today' }],
    0,
    { mine: false, partner: false },
  );
  const flags = colours(flag);
  expect(flags).toHaveLength(2);
  flags.forEach((c) => same(c, paint.gold));
});

test('no tree or stone stands on the track', () => {
  for (const items of Object.values(buildScenery())) {
    for (let i = 0; i < items.length; i += INSTANCE_SIZE) {
      expect(Math.abs(items[i] - trackPoint(0, items[i + 2])[0])).toBeGreaterThan(1.8);
    }
  }
});
