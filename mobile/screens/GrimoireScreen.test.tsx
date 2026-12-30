import { render, screen } from '@testing-library/react-native';
import GrimoireScreen from './GrimoireScreen';

let mockFacts: unknown;
jest.mock('convex/react', () => ({ useQuery: () => mockFacts }));

test('lists the scrolls you unlocked', async () => {
  mockFacts = [{ id: '1', title: 'Sleep', text: 'Muscles grow at rest.' }];
  await render(<GrimoireScreen />);
  expect(screen.getByText('Muscles grow at rest.')).toBeTruthy();
});

test('an empty Grimoire says how to open the first scroll', async () => {
  mockFacts = [];
  await render(<GrimoireScreen />);
  expect(screen.getByText(/finish a challenge/i)).toBeTruthy();
});

test('does not say it is empty while it loads', async () => {
  mockFacts = undefined;
  await render(<GrimoireScreen />);
  expect(screen.queryByText(/finish a challenge/i)).toBeNull();
});
