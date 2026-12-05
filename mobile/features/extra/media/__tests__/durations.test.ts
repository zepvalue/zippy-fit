import { createDurationStore } from '../durations';
import { memoryTextIO } from '../../storage/testing/fakes';

describe('durationStore', () => {
  test('set persists and get reads back', () => {
    const io = memoryTextIO();
    const store = createDurationStore(io);
    store.set('RC_20260928_230405.mp4', 12.4);
    expect(store.get('RC_20260928_230405.mp4')).toBe(12.4);
    expect(createDurationStore(io).get('RC_20260928_230405.mp4')).toBe(12.4);
  });

  test('corrupt or missing file behaves as empty', () => {
    expect(createDurationStore(memoryTextIO('{not json')).get('x')).toBeUndefined();
    expect(createDurationStore(memoryTextIO(null)).get('x')).toBeUndefined();
  });
});

test('forget drops specific keys', () => {
  const io = memoryTextIO();
  const store = createDurationStore(io);
  store.set('Party/a.mp4', 1);
  store.set('Party/b.mp4', 2);
  store.forget(['Party/a.mp4', 'missing']);
  expect(JSON.parse(io.value()!)).toEqual({ 'Party/b.mp4': 2 });
});
