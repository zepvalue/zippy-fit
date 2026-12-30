import { render, screen } from '@testing-library/react-native';
import GalleryScreen from '../app/extra/gallery';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('../features/extra/media/MediaThumb', () => ({ MediaThumb: () => null }));
jest.mock('../features/extra/media/share', () => ({ shareFiles: jest.fn() }));
jest.mock('../features/extra/storage/MediaProvider', () => ({
  useMedia: () => ({ items: [], remove: jest.fn(), getShareUri: jest.fn(), durationOf: jest.fn(), refresh: jest.fn() }),
}));

test('Zippy keeps an empty list company', async () => {
  await render(<GalleryScreen />);
  expect(screen.getByText('No shots yet')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Zippy' })).toBeTruthy();
});
