import { act, renderHook } from '@testing-library/react-native';
import { useSelection } from '../useSelection';

test('long-press starts selection, taps toggle, clear exits', async () => {
  const { result } = await renderHook(() => useSelection());
  expect(result.current.active).toBe(false);

  await act(() => result.current.start('a'));
  await act(() => result.current.toggle('b'));
  expect([...result.current.selected].sort()).toEqual(['a', 'b']);
  expect(result.current.active).toBe(true);

  await act(() => result.current.toggle('a'));
  expect([...result.current.selected]).toEqual(['b']);

  await act(() => result.current.clear());
  expect(result.current.active).toBe(false);
});

test('deselecting the last item exits selection mode', async () => {
  const { result } = await renderHook(() => useSelection());
  await act(() => result.current.start('a'));
  await act(() => result.current.toggle('a'));
  expect(result.current.active).toBe(false);
});

test('retain drops ids that no longer exist (e.g. after delete)', async () => {
  const { result } = await renderHook(() => useSelection());
  await act(() => result.current.start('a'));
  await act(() => result.current.toggle('b'));
  await act(() => result.current.retain(['b', 'c']));
  expect([...result.current.selected]).toEqual(['b']);
});
