import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { HaloBrackets } from '../HaloBrackets';
import { HexShutter } from '../HexShutter';
import { VisorTopBar } from '../VisorTopBar';

const base = {
  title: 'Extra',
  accent: '#ff2bd6',
  photos: 42,
  videos: 7,
  held: 0,
  recording: false,
  elapsed: 0,
  flash: 'off' as const,
  onFlash: jest.fn(),
  onHeld: jest.fn(),
  onExit: jest.fn(),
};

describe('VisorTopBar', () => {
  test('a centered IMG / VID readout with the title below', async () => {
    await render(<VisorTopBar {...base} />);
    expect(screen.getByLabelText('42 photos, 7 videos')).toBeTruthy();
    for (const text of ['IMG', 'VID', '42', '7']) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByText('Extra')).toHaveStyle({ color: '#ff2bd6', fontFamily: 'Orbitron_700Bold' });
  });

  test('the flash is a text button', async () => {
    const onFlash = jest.fn();
    await render(<VisorTopBar {...base} flash="auto" onFlash={onFlash} />);
    await fireEvent.press(screen.getByText('FLASH AUTO'));
    expect(onFlash).toHaveBeenCalled();
  });

  test('the exit button closes the camera', async () => {
    const onExit = jest.fn();
    await render(<VisorTopBar {...base} onExit={onExit} />);
    await fireEvent.press(screen.getByLabelText('Close camera'));
    expect(onExit).toHaveBeenCalled();
  });

  test('recording shows a red REC timecode, dims the stats and locks the exit', async () => {
    const onExit = jest.fn();
    await render(<VisorTopBar {...base} recording elapsed={65} onExit={onExit} />);
    expect(screen.getByText('● REC 00:01:05')).toBeTruthy();
    expect(screen.queryByText('Extra')).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('visor-stats').props.style).opacity).toBeLessThan(1);
    await fireEvent.press(screen.getByLabelText('Close camera'));
    expect(onExit).not.toHaveBeenCalled();
  });

  test('held shots appear only when there are some, and explain themselves', async () => {
    const onHeld = jest.fn();
    const { rerender } = await render(<VisorTopBar {...base} />);
    expect(screen.queryByText(/HELD/)).toBeNull();
    await rerender(<VisorTopBar {...base} held={2} onHeld={onHeld} />);
    await fireEvent.press(screen.getByText('HELD 2'));
    expect(onHeld).toHaveBeenCalled();
  });
});

describe('HaloBrackets', () => {
  test('four corners on the window edge, matching its radius, in the given color, never blocking taps', async () => {
    await render(<HaloBrackets color="#18e0ff" radius={16} />);
    expect(screen.getByTestId('halo-brackets').props.pointerEvents).toBe('none');
    for (const corner of ['tl', 'tr', 'bl', 'br']) {
      const style = StyleSheet.flatten(screen.getByTestId(`halo-${corner}`).props.style);
      expect(style.borderColor).toBe('#18e0ff');
    }
    expect(StyleSheet.flatten(screen.getByTestId('halo-tl').props.style).borderTopLeftRadius).toBe(16);
    expect(StyleSheet.flatten(screen.getByTestId('halo-br').props.style).borderBottomRightRadius).toBe(16);
  });
});

test('every corner (glow and line) is positioned against the window itself, not a zero-size wrapper', async () => {
  await render(<HaloBrackets color="#18e0ff" radius={16} />);
  const container = screen.getByTestId('halo-brackets');
  for (const corner of ['tl', 'tr', 'bl', 'br']) {
    expect(screen.getByTestId(`halo-${corner}`).parent).toBe(container);
    expect(screen.getByTestId(`halo-${corner}-glow`).parent).toBe(container);
  }
  expect(StyleSheet.flatten(screen.getByTestId('halo-br').props.style)).toMatchObject({ bottom: 0, right: 0 });
  expect(StyleSheet.flatten(screen.getByTestId('halo-bl').props.style)).toMatchObject({ bottom: 0, left: 0 });
});

describe('HexShutter', () => {
  test('tap/hold handlers are wired and the label follows the state', async () => {
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const { rerender } = await render(<HexShutter accent="#ff2bd6" recording={false} progress={0} onPressIn={onPressIn} onPressOut={onPressOut} />);
    const button = screen.getByLabelText('Shutter: tap for a photo, hold for a video');
    await fireEvent(button, 'pressIn');
    await fireEvent(button, 'pressOut');
    expect(onPressIn).toHaveBeenCalled();
    expect(onPressOut).toHaveBeenCalled();
    await rerender(<HexShutter accent="#ff2bd6" recording progress={0.3} onPressIn={onPressIn} onPressOut={onPressOut} />);
    expect(screen.getByLabelText('Stop recording')).toBeTruthy();
  });
});
