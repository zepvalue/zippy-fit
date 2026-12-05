import { countKinds, spaceLevel } from '../hud';

const GiB = 1024 ** 3;
const MiB = 1024 ** 2;

test('space level thresholds: amber under 2 GB, red under 500 MB', () => {
  expect(spaceLevel(2 * GiB)).toBe('ok');
  expect(spaceLevel(2 * GiB - 1)).toBe('low');
  expect(spaceLevel(500 * MiB - 1)).toBe('critical');
});

test('counts photos and videos', () => {
  const item = (kind: 'photo' | 'video') => ({ id: 'x', uri: 'x', kind, createdAt: 0, event: 'E' });
  expect(countKinds([item('photo'), item('video'), item('photo')])).toEqual({ photos: 2, videos: 1 });
});

