import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import JourneyMap from './JourneyMap';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

let mockFail: (() => void) | undefined;
jest.mock('./track/TrackView', () => ({
  __esModule: true,
  default: ({ onFail }: { onFail(): void }) => {
    mockFail = onFail;
    return null;
  },
}));

const history = [
  { date: '2026-01-07', complete: true },
  { date: '2026-01-09', complete: true },
];
const map = (says: string, days = history) => (
  <JourneyMap today="2026-01-10" days={days} todayDone={false} partnerDone={false} mood="happy" says={says} />
);

describe.each(['3D track', 'drawn map'])('%s', (kind) => {
  const show = async (says: string, days = history) => {
    await render(map(says, days));
    if (kind === 'drawn map') await act(async () => mockFail?.());
  };

  test('Zippy says something new when you tap', async () => {
    await show('Ready?');
    expect(screen.getByText('Ready?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
    expect(screen.queryByText('Ready?')).toBeNull();
  });

  test('Zippy celebrates when your partner finishes after you', async () => {
    const trained = (partnerDone: boolean) => (
      <JourneyMap today="2026-01-10" days={history} todayDone partnerDone={partnerDone} mood="sleepy" says="Hi" />
    );
    await render(trained(false));
    if (kind === 'drawn map') await act(async () => mockFail?.());
    await screen.rerender(trained(true));
    expect(screen.getByRole('button', { name: 'Zippy' }).props.accessibilityValue.text).toBe('celebrating');
  });

  test('real news replaces what Zippy said after a tap', async () => {
    await show('Ready?');
    await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
    await screen.rerender(map('We lost a heart!'));
    expect(screen.getByText('We lost a heart!')).toBeTruthy();
  });

  test('days ahead, today and trained days are described differently', async () => {
    await show('Ready?');
    expect(screen.getByLabelText('Day 11, coming up')).toBeTruthy();
    expect(screen.getByLabelText('Day 10, today')).toBeTruthy();
    expect(screen.getByLabelText('Day 9, you both trained')).toBeTruthy();
  });

  test.each([
    ['Day 9, you both trained', /we both trained/i, history],
    ['Day 9', /no workout/i, [history[0]]],
    ['Day 11, coming up', /not yet/i, history],
  ])('tapping %s makes Zippy talk about that day', async (label, line, days) => {
    await show('Ready?', days);
    await fireEvent.press(screen.getByRole('button', { name: label }));
    expect(screen.getByText(line)).toBeTruthy();
  });
});

test('a screen reader can travel to older days and come back', async () => {
  await render(map('Ready?'));
  expect(screen.queryByLabelText('Day 7, you both trained')).toBeNull();
  const travel = (actionName: string) =>
    fireEvent(screen.getByLabelText('Track'), 'accessibilityAction', { nativeEvent: { actionName } });
  for (let i = 0; i < 3; i++) await travel('decrement');
  expect(screen.getByLabelText('Day 7, you both trained')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to today' }));
  expect(screen.queryByLabelText('Day 7, you both trained')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull();
});

const drag = (translationY: number) =>
  act(async () =>
    fireGestureHandler(getByGestureTestId('drag'), [
      { state: State.BEGAN, translationY: 0, velocityY: 0 },
      { state: State.ACTIVE, translationY: 0, velocityY: 0 },
      { state: State.ACTIVE, translationY, velocityY: 0 },
      { state: State.END, translationY, velocityY: 0 },
    ]),
  );

test('pushing the track up travels back in time, and stops at the first day', async () => {
  await render(map('Ready?'));
  await drag(-5000);
  expect(screen.getByLabelText('Day 7, you both trained')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Back to today' })).toBeTruthy();
});
