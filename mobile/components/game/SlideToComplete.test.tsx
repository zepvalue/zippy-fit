import { fireEvent, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import SlideToComplete from './SlideToComplete';

async function slideBy(distance: number, onComplete: jest.Mock) {
  await render(<SlideToComplete busy={false} onComplete={onComplete} />);
  await fireEvent(screen.getByRole('button'), 'layout', { nativeEvent: { layout: { width: 300, height: 68 } } });
  fireGestureHandler(getByGestureTestId('slide-to-complete'), [
    { state: State.BEGAN, translationX: 0 },
    { state: State.ACTIVE, translationX: 10 },
    { translationX: distance },
    { state: State.END, translationX: distance },
  ]);
}

test('a full slide completes the workout', async () => {
  const onComplete = jest.fn();
  await slideBy(230, onComplete);
  expect(onComplete).toHaveBeenCalledTimes(1);
});

test('a short slide does nothing', async () => {
  const onComplete = jest.fn();
  await slideBy(80, onComplete);
  expect(onComplete).not.toHaveBeenCalled();
});
