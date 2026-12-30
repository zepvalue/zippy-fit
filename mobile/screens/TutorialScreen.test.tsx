import { fireEvent, render, screen } from '@testing-library/react-native';
import { ConvexError } from 'convex/values';
import { Alert } from 'react-native';
import TutorialScreen from './TutorialScreen';

const mockMutations: Record<string, jest.Mock> = {};
jest.mock('convex/react', () => {
  const { getFunctionName } = jest.requireActual('convex/server');
  return { useMutation: (ref: unknown) => mockMutations[getFunctionName(ref)] };
});
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: jest.fn() }), Stack: { Screen: () => null } }));

const next = () => fireEvent.press(screen.getByText('Next'));

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockMutations['teams:create'] = jest.fn().mockResolvedValue({ code: 'K7QP' });
  mockMutations['teams:join'] = jest.fn().mockResolvedValue({});
});
afterEach(() => jest.restoreAllMocks());

test('explains the real heart rule', async () => {
  await render(<TutorialScreen />);
  await next();
  expect(screen.getByText(/lose one of 3 hearts/i)).toBeTruthy();
});

test("a new duo gets the phone's time zone", async () => {
  await render(<TutorialScreen />);
  await next();
  await next();
  await fireEvent.press(screen.getByText('Create New Team'));
  expect(mockMutations['teams:create']).toHaveBeenCalledWith({
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
});

test('says why a code was refused', async () => {
  mockMutations['teams:join'].mockRejectedValue(new ConvexError('That duo is already full.'));
  await render(<TutorialScreen />);
  await next();
  await next();
  await fireEvent.changeText(screen.getByPlaceholderText('Enter Invite Code'), 'K7QP');
  await fireEvent.press(screen.getByText('Join Team'));
  expect(Alert.alert).toHaveBeenCalledWith(expect.any(String), 'That duo is already full.');
});

test('the replay ends without the create or join step', async () => {
  const onComplete = jest.fn();
  await render(<TutorialScreen asCard onComplete={onComplete} />);
  await next();
  expect(screen.queryByText('Create New Team')).toBeNull();
  await fireEvent.press(screen.getByText('Got it'));
  expect(onComplete).toHaveBeenCalled();
});

test('Zippy has a mood for each step', async () => {
  const mood = () => screen.getByRole('button', { name: 'Zippy' }).props.accessibilityValue.text;
  await render(<TutorialScreen />);
  expect(mood()).toBe('happy');
  await next();
  expect(mood()).toBe('proud');
  await next();
  expect(mood()).toBe('cheering');
});
