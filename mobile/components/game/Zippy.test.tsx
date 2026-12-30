import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Zippy, { CELEBRATE_MS, WAVE_MS } from './Zippy';

const zippy = (celebrate: boolean) => (
  <Zippy mood="sleepy" celebrate={celebrate} width={60} height={100} onPress={() => {}} />
);
const doing = () => screen.getByRole('button', { name: 'Zippy' }).props.accessibilityValue.text;
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('waves when you tap, then goes back to his mood', async () => {
  await render(zippy(false));
  expect(doing()).toBe('sleepy');
  await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
  expect(doing()).toBe('waving');
  await wait(WAVE_MS);
  expect(doing()).toBe('sleepy');
});

test('celebrates once when you finish, and a tap does not stop it', async () => {
  await render(zippy(false));
  await screen.rerender(zippy(true));
  expect(doing()).toBe('celebrating');
  await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
  expect(doing()).toBe('celebrating');
  await wait(CELEBRATE_MS);
  expect(doing()).toBe('sleepy');
});

test('does not celebrate a workout from earlier today', async () => {
  await render(zippy(true));
  expect(doing()).toBe('sleepy');
});

test('works without a tap handler', async () => {
  await render(<Zippy mood="happy" width={60} height={100} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
  expect(doing()).toBe('waving');
});
