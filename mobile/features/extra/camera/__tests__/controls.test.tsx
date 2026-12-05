import { fireEvent, render, screen } from '@testing-library/react-native';
import { PermissionScreen } from '../PermissionScreen';

test('PermissionScreen offers retry and settings', async () => {
  const onRequest = jest.fn();
  const onOpenSettings = jest.fn();
  await render(<PermissionScreen onRequest={onRequest} onOpenSettings={onOpenSettings} />);
  await fireEvent.press(screen.getByText('Allow camera'));
  await fireEvent.press(screen.getByText('Open Settings'));
  expect(onRequest).toHaveBeenCalled();
  expect(onOpenSettings).toHaveBeenCalled();
});
