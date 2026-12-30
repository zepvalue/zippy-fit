import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import SignedInGate from './SignedInGate';

let mockAuth = { isLoading: false, isAuthenticated: true };
let mockDashboard: unknown;
jest.mock('convex/react', () => ({ useConvexAuth: () => mockAuth, useQuery: () => mockDashboard }));
jest.mock('../screens/AuthScreen', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { __esModule: true, default: () => <MockText>auth</MockText> };
});
jest.mock('../screens/TutorialScreen', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { __esModule: true, default: () => <MockText>tutorial</MockText> };
});

const show = () => render(<SignedInGate><Text>app</Text></SignedInGate>);

test('asks a signed-out person to sign in', async () => {
  mockAuth = { isLoading: false, isAuthenticated: false };
  await show();
  expect(screen.getByText('auth')).toBeTruthy();
});

test('sends a person without a duo to the tutorial', async () => {
  mockAuth = { isLoading: false, isAuthenticated: true };
  mockDashboard = { has_team: false };
  await show();
  expect(screen.getByText('tutorial')).toBeTruthy();
});

test('does not show the tutorial while the duo loads', async () => {
  mockDashboard = null;
  await show();
  expect(screen.queryByText('tutorial')).toBeNull();
});

test('opens the app for a person in a duo', async () => {
  mockDashboard = { has_team: true };
  await show();
  expect(screen.getByText('app')).toBeTruthy();
});

test('Zippy waits with you while the duo loads', async () => {
  mockAuth = { isLoading: false, isAuthenticated: true };
  mockDashboard = null;
  await show();
  expect(screen.getByRole('button', { name: 'Zippy' })).toBeTruthy();
});
