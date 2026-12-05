import { clampOffset, clampScale, MAX_SCALE } from '../zoomMath';

test('scale stays between 1x and the max zoom', () => {
  expect(clampScale(0.4)).toBe(1);
  expect(clampScale(2.5)).toBe(2.5);
  expect(clampScale(50)).toBe(MAX_SCALE);
});

test('pan offset keeps the zoomed image edge on screen', () => {
  // 400px wide at 2x: the image overhangs 200px each side.
  expect(clampOffset(150, 2, 400)).toBe(150);
  expect(clampOffset(500, 2, 400)).toBe(200);
  expect(clampOffset(-500, 2, 400)).toBe(-200);
});

test('no panning at 1x', () => {
  expect(clampOffset(80, 1, 400)).toBe(0);
  expect(clampOffset(-80, 1, 400)).toBe(0);
});
