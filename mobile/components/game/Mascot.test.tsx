import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Mascot, { CELEBRATE_MS, TAP_MS } from './Mascot';

test.each([
  ['SAFE', 'Zippy is happy'],
  ['AT_RISK', 'Zippy is worried'],
  ['SLEEPING', 'Zippy is sleepy'],
] as const)('status %s shows %s', async (status, label) => {
  await render(<Mascot status={status} completed={false} />);
  expect(screen.getByLabelText(label)).toBeOnTheScreen();
});

test('completing the challenge makes Zippy celebrate, then shows the status mood', async () => {
  jest.useFakeTimers();
  const { rerender } = await render(<Mascot status="AT_RISK" completed={false} />);

  await rerender(<Mascot status="SAFE" completed />);
  expect(screen.getByLabelText('Zippy is celebrating')).toBeOnTheScreen();

  await act(() => jest.advanceTimersByTime(CELEBRATE_MS));
  expect(screen.getByLabelText('Zippy is happy')).toBeOnTheScreen();
  jest.useRealTimers();
});

test('a challenge that was already complete on load does not celebrate', async () => {
  await render(<Mascot status="SAFE" completed />);
  expect(screen.queryByLabelText('Zippy is celebrating')).toBeNull();
  expect(screen.getByLabelText('Zippy is happy')).toBeOnTheScreen();
});

test('tapping Zippy makes him wave, then shows the status mood again', async () => {
  jest.useFakeTimers();
  await render(<Mascot status="AT_RISK" completed={false} />);

  await fireEvent.press(screen.getByLabelText('Zippy is worried'));
  expect(screen.getByLabelText('Zippy is waving')).toBeOnTheScreen();

  await act(() => jest.advanceTimersByTime(TAP_MS));
  expect(screen.getByLabelText('Zippy is worried')).toBeOnTheScreen();
  jest.useRealTimers();
});
