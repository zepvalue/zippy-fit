import { act, renderHook } from '@testing-library/react-native';
import { HOLD_TO_RECORD_MS, useShutterGesture } from '../useShutterGesture';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function setup(recording = false) {
  const handlers = { onPhoto: jest.fn(), onStartRecording: jest.fn(), onStopRecording: jest.fn() };
  return { handlers, hook: renderHook((props: { recording: boolean }) => useShutterGesture({ ...handlers, recording: props.recording }), { initialProps: { recording } }) };
}

test('a quick tap takes a photo', async () => {
  const { handlers, hook } = setup();
  const { result } = await hook;
  await act(async () => {
    result.current.onPressIn();
    jest.advanceTimersByTime(HOLD_TO_RECORD_MS - 50);
    result.current.onPressOut();
  });
  expect(handlers.onPhoto).toHaveBeenCalledTimes(1);
  expect(handlers.onStartRecording).not.toHaveBeenCalled();
});

test('holding starts a video and releasing stops it', async () => {
  const { handlers, hook } = setup();
  const { result, rerender } = await hook;
  await act(async () => {
    result.current.onPressIn();
    jest.advanceTimersByTime(HOLD_TO_RECORD_MS);
  });
  expect(handlers.onStartRecording).toHaveBeenCalledTimes(1);
  await rerender({ recording: true });
  await act(async () => {
    result.current.onPressOut();
  });
  expect(handlers.onStopRecording).toHaveBeenCalledTimes(1);
  expect(handlers.onPhoto).not.toHaveBeenCalled();
});

test('a tap while already recording stops the video', async () => {
  const { handlers, hook } = setup(true);
  const { result } = await hook;
  await act(async () => {
    result.current.onPressIn();
    result.current.onPressOut();
  });
  expect(handlers.onStopRecording).toHaveBeenCalledTimes(1);
  expect(handlers.onPhoto).not.toHaveBeenCalled();
});
