import { screenScale } from './scale';

test('the design size is 1', () => {
  expect(screenScale({ width: 393, height: 852 })).toBe(1);
});

test('a small phone gets smaller components, and a large phone gets larger ones', () => {
  expect(screenScale({ width: 360, height: 780 })).toBeLessThan(1);
  expect(screenScale({ width: 430, height: 932 })).toBeGreaterThan(1);
});

test('a short, wide screen follows its height, so the map still fits', () => {
  expect(screenScale({ width: 393, height: 767 })).toBeCloseTo(0.9, 2);
});

test('a 52 point button never goes below the 44 point tap size', () => {
  expect(52 * screenScale({ width: 320, height: 480 })).toBeGreaterThanOrEqual(44);
});

test('a tablet does not get giant components', () => {
  expect(screenScale({ width: 1024, height: 1366 })).toBe(1.4);
});
