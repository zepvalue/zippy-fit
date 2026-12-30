import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';
import TabsLayout from '../app/(tabs)/_layout';

jest.mock('./SignedInGate', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('expo-status-bar', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { StatusBar: ({ style }: { style: string }) => <MockText>{`status bar ${style}`}</MockText>, setStatusBarStyle: jest.fn() };
});

const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>;
  };

test('has four tabs, and Extra opens the camera over them', async () => {
  await renderRouter({
    '(tabs)/_layout': TabsLayout,
    '(tabs)/index': page('map'),
    '(tabs)/grimoire': page('scrolls'),
    '(tabs)/camera': page('camera tab'),
    '(tabs)/me': page('settings'),
    'extra/index': page('camera'),
  });
  for (const name of ['Today', 'Grimoire', 'Extra', 'Me']) expect(screen.getByText(name)).toBeTruthy();
  await fireEvent.press(screen.getByText('Extra'));
  expect(await screen.findByText('camera')).toBeTruthy();
});

test('the clock is light on the map and dark on the pale tabs', async () => {
  await renderRouter({
    '(tabs)/_layout': TabsLayout,
    '(tabs)/index': page('map'),
    '(tabs)/grimoire': page('scrolls'),
    '(tabs)/camera': page('camera tab'),
    '(tabs)/me': page('settings'),
  });
  expect(screen.getByText('status bar light')).toBeTruthy();
  await fireEvent.press(screen.getByText('Me'));
  expect(await screen.findByText('status bar dark')).toBeTruthy();
});
