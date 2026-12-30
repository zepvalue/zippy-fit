import { render, screen } from '@testing-library/react-native';
import SpotSheet from './SpotSheet';

test('Zippy is on the sheet, and he is not sad about it', async () => {
  await render(<SpotSheet onAsk={() => {}} onClose={() => {}} />);
  expect(screen.getByRole('button', { name: 'Zippy' }).props.accessibilityValue.text).toBe('happy');
});
