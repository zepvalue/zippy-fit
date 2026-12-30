import { act, fireEvent, render, screen } from '@testing-library/react-native';
import Zippy, { CELEBRATE_MS, WAVE_MS } from './Zippy';

const zippy = (cheers: number) => (
  <Zippy mood="sleepy" cheers={cheers} width={60} height={100} onPress={() => {}} />
);
const doing = () => screen.getByRole('button', { name: 'Zippy' }).props.accessibilityValue.text;
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('waves when you tap, then goes back to his mood', async () => {
  await render(zippy(0));
  expect(doing()).toBe('sleepy');
  await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
  expect(doing()).toBe('waving');
  await wait(WAVE_MS);
  expect(doing()).toBe('sleepy');
});

test('celebrates once when you finish, and a tap does not stop it', async () => {
  await render(zippy(0));
  await screen.rerender(zippy(1));
  expect(doing()).toBe('celebrating');
  await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
  expect(doing()).toBe('celebrating');
  await wait(CELEBRATE_MS);
  expect(doing()).toBe('sleepy');
});

test('does not celebrate a workout from earlier today', async () => {
  await render(zippy(1));
  expect(doing()).toBe('sleepy');
});

test('celebrates again when there is one more thing to cheer for', async () => {
  await render(zippy(1));
  await screen.rerender(zippy(2));
  expect(doing()).toBe('celebrating');
});

test('works without a tap handler', async () => {
  await render(<Zippy mood="happy" width={60} height={100} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Zippy' }));
  expect(doing()).toBe('waving');
});

type Shown = { props?: { source?: unknown }; children?: (Shown | string)[] | null };
const picture = (node: Shown | string | null): unknown =>
  !node || typeof node === 'string'
    ? undefined
    : (node.props?.source ?? node.children?.map(picture).find((source) => source !== undefined));

test('every mood has its own clip', async () => {
  const moods = ['happy', 'worried', 'sleepy', 'sad', 'proud', 'cheering', 'frozen'] as const;
  const clips = new Set<string>();
  for (const mood of moods) {
    const view = await render(<Zippy mood={mood} width={60} height={100} />);
    const source = picture(view.toJSON() as Shown);
    expect(source).toBeDefined();
    clips.add(JSON.stringify(source));
    await view.unmount();
  }
  expect(clips.size).toBe(moods.length);
});
