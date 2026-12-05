import { act, render, renderHook, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet, Text } from 'react-native';
import { BounceOnChange } from '../BounceOnChange';
import { ShutterFlash } from '../ShutterFlash';
import { useCaptureFeedback } from '../useCaptureFeedback';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(Haptics.impactAsync).mockClear();
});
afterEach(() => jest.useRealTimers());

describe('ShutterFlash', () => {
  test('is invisible until triggered, flashes in the given color, then fades, never blocking taps', async () => {
    const { rerender } = await render(<ShutterFlash color="#ff2bd6" trigger={0} />);
    const flash = screen.getByTestId('shutter-flash');
    expect(flash.props.pointerEvents).toBe('none');
    expect(flash).toHaveStyle({ backgroundColor: '#ff2bd6', opacity: 0 });

    await rerender(<ShutterFlash color="#ff2bd6" trigger={1} />);
    expect(screen.getByTestId('shutter-flash')).toHaveStyle({ opacity: 0.85 });

    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('shutter-flash')).toHaveStyle({ opacity: 0 });
  });
});

describe('BounceOnChange', () => {
  const scale = () => (StyleSheet.flatten(screen.getByTestId('bounce').props.style).transform as { scale: number }[])[0].scale;

  test('does not bounce on first show, bounces when a new shot lands', async () => {
    const { rerender } = await render(
      <BounceOnChange testID="bounce" trigger="RC_1.jpg">
        <Text>thumb</Text>
      </BounceOnChange>,
    );
    expect(scale()).toBe(1);
    await rerender(
      <BounceOnChange testID="bounce" trigger="RC_2.jpg">
        <Text>thumb</Text>
      </BounceOnChange>,
    );
    expect(scale()).toBeGreaterThan(1);
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(scale()).toBe(1);
  });
});

describe('useCaptureFeedback', () => {
  test('a captured photo flashes once and vibrates once', async () => {
    const { result } = await renderHook(() => useCaptureFeedback());
    expect(result.current.flashKey).toBe(0);
    await act(async () => {
      result.current.photoCaptured();
    });
    expect(result.current.flashKey).toBe(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('medium');
  });

  test('starting or stopping a video only vibrates', async () => {
    const { result } = await renderHook(() => useCaptureFeedback());
    await act(async () => {
      result.current.recordingToggled();
    });
    expect(result.current.flashKey).toBe(0);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  });
});
