import { bracketColor, flashLabel, formatTimecode, VISOR_RED, VISOR_AMBER } from '../visor';

const GiB = 1024 ** 3;

test('flash button reads like a pro camera', () => {
  expect(flashLabel('off')).toBe('FLASH OFF');
  expect(flashLabel('on')).toBe('FLASH ON');
  expect(flashLabel('auto')).toBe('FLASH AUTO');
});

test('recording timecode is hh:mm:ss', () => {
  expect(formatTimecode(0)).toBe('00:00:00');
  expect(formatTimecode(65.9)).toBe('00:01:05');
  expect(formatTimecode(3723)).toBe('01:02:03');
});

test('brackets: accent color normally, red while recording, amber when storage is low', () => {
  expect(bracketColor({ accent: '#ff2bd6', recording: false, freeBytes: 20 * GiB })).toBe('#ff2bd6');
  expect(bracketColor({ accent: '#ff2bd6', recording: false, freeBytes: GiB })).toBe(VISOR_AMBER);
  expect(bracketColor({ accent: '#ff2bd6', recording: true, freeBytes: GiB })).toBe(VISOR_RED);
});
