import { formatDuration } from '../format';

test('formatDuration', () => {
  expect(formatDuration(0)).toBe('0:00');
  expect(formatDuration(7.6)).toBe('0:07');
  expect(formatDuration(65)).toBe('1:05');
  expect(formatDuration(3723)).toBe('1:02:03');
});
