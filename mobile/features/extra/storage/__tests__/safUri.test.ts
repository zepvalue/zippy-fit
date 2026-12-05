import { isPathBasedTreeUri } from '../safUri';

test('folders picked through the phone’s own storage are path-based', () => {
  expect(isPathBasedTreeUri('content://com.android.externalstorage.documents/tree/primary%3ADownload%2FStashCam%20Assets')).toBe(true);
  expect(isPathBasedTreeUri('content://com.android.externalstorage.documents/tree/1A2B-3C4D%3ADCIM%2FStashCam')).toBe(true);
});

test('folders from the Downloads shortcut or other apps are not', () => {
  expect(isPathBasedTreeUri('content://com.android.providers.downloads.documents/tree/raw%3A%2Fstorage%2Femulated%2F0%2FDownload%2FStashCam%20Assets')).toBe(false);
  expect(isPathBasedTreeUri('content://com.android.providers.downloads.documents/tree/msf%3A1000')).toBe(false);
  expect(isPathBasedTreeUri('content://com.google.android.apps.docs.storage/tree/acc%3D1%3Bdoc%3Dencoded')).toBe(false);
  expect(isPathBasedTreeUri('not a uri')).toBe(false);
});
