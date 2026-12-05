import { canSalvage, heldMessage, isLowSpace, LOW_SPACE_BYTES, nextFlash, toFileUri } from '../capture';

test('toFileUri adds the scheme only when missing', () => {
  expect(toFileUri('/private/var/tmp/a.jpg')).toBe('file:///private/var/tmp/a.jpg');
  expect(toFileUri('file:///data/a.mp4')).toBe('file:///data/a.mp4');
});

test('photo flash cycles off → on → auto → off', () => {
  expect(nextFlash('photo', 'off')).toBe('on');
  expect(nextFlash('photo', 'on')).toBe('auto');
  expect(nextFlash('photo', 'auto')).toBe('off');
});

test('video flash (torch) cycles off ↔ on and never auto', () => {
  expect(nextFlash('video', 'off')).toBe('on');
  expect(nextFlash('video', 'on')).toBe('off');
  expect(nextFlash('video', 'auto')).toBe('off');
});

test('low space threshold', () => {
  expect(isLowSpace(LOW_SPACE_BYTES - 1)).toBe(true);
  expect(isLowSpace(LOW_SPACE_BYTES)).toBe(false);
});

test('an interrupted recording is kept only if it left a non-empty file', () => {
  expect(canSalvage({ exists: true, size: 1024 })).toBe(true);
  expect(canSalvage({ exists: true, size: 0 })).toBe(false);
  expect(canSalvage({ exists: false, size: 0 })).toBe(false);
});

test('a held shot explains the real reason when the copy failed', () => {
  expect(heldMessage({ status: 'pending', name: 'RC_1.jpg', error: 'ENOSPC: no space left' })).toEqual({
    title: 'Not saved to the Zippy Fit folder yet',
    message:
      'Copying into the folder failed: ENOSPC: no space left\n\nYour shot is kept safely inside Zippy Fit and will be moved into the folder automatically next time you open the app.',
  });
});

test('a held shot without an error means the folder is not reachable', () => {
  expect(heldMessage({ status: 'pending', name: 'RC_1.jpg' }).message).toBe(
    'Zippy Fit can’t reach its folder right now (it may have been moved, renamed or deleted).\n\nYour shot is kept safely inside Zippy Fit and will be moved into the folder once you choose the folder again.',
  );
});
