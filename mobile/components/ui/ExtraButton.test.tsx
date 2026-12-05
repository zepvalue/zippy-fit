import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import ExtraButton from './ExtraButton';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

test('a button called Extra opens the Extra camera', async () => {
  await render(<ExtraButton />);
  await fireEvent.press(screen.getByRole('button', { name: 'Extra' }));
  expect(router.push).toHaveBeenCalledWith('/extra');
});
