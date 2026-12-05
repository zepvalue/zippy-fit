import { baseName, compareNewestFirst, extFor, mimeFor, parseName, uniqueName } from '../naming';

const at = new Date(2026, 8, 28, 23, 4, 5); // local time 2026-09-28 23:04:05

describe('naming', () => {
  test('baseName pads every field', () => {
    expect(baseName(at)).toBe('RC_20260928_230405');
    expect(baseName(new Date(2026, 0, 2, 3, 4, 5))).toBe('RC_20260102_030405');
  });

  test('ext and mime per kind', () => {
    expect(extFor('photo')).toBe('jpg');
    expect(extFor('video')).toBe('mp4');
    expect(mimeFor('photo')).toBe('image/jpeg');
    expect(mimeFor('video')).toBe('video/mp4');
  });

  test('uniqueName returns base name when free', () => {
    expect(uniqueName(at, 'photo', new Set())).toBe('RC_20260928_230405.jpg');
  });

  test('uniqueName appends _1, _2 for shots in the same second', () => {
    const taken = new Set(['RC_20260928_230405.jpg', 'RC_20260928_230405_1.jpg']);
    expect(uniqueName(at, 'photo', taken)).toBe('RC_20260928_230405_2.jpg');
  });

  test('photo and video in the same second do not collide', () => {
    const taken = new Set(['RC_20260928_230405.jpg']);
    expect(uniqueName(at, 'video', taken)).toBe('RC_20260928_230405.mp4');
  });

  test('parseName reads kind, local timestamp and sequence', () => {
    expect(parseName('RC_20260928_230405.jpg')).toEqual({ kind: 'photo', createdAt: at.getTime(), seq: 0 });
    expect(parseName('RC_20260928_230405_3.mp4')).toEqual({ kind: 'video', createdAt: at.getTime(), seq: 3 });
  });

  test('parseName rejects anything that is not a StashCam file', () => {
    for (const name of ['.nomedia', 'IMG_0001.jpg', 'RC_20260928_230405 (1).jpg', 'RC_20260928_230405.png', 'RC_2026_1.jpg']) {
      expect(parseName(name)).toBeNull();
    }
  });

  test('compareNewestFirst orders by time then sequence, newest first', () => {
    const names = ['RC_20260928_230405.jpg', 'RC_20260928_230406.jpg', 'RC_20260928_230405_1.jpg'];
    expect([...names].sort(compareNewestFirst)).toEqual([
      'RC_20260928_230406.jpg',
      'RC_20260928_230405_1.jpg',
      'RC_20260928_230405.jpg',
    ]);
  });
});
