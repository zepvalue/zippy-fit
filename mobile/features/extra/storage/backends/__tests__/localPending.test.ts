import * as fs from '../testing/fakeExpoFileSystem';
import { createLocalPending } from '../localPending';

jest.mock('expo-file-system', () => jest.requireActual('../testing/fakeExpoFileSystem'));

beforeEach(() => fs.reset());

test('held shots are kept per event and listed with their event', async () => {
  const pending = createLocalPending();
  fs.store.set('file:///cache/cam.jpg', { kind: 'file', content: 'DATA' });
  const uri = await pending.add('file:///cache/cam.jpg', 'RC_20260928_230405.jpg', 'Warehouse Party');
  expect(uri).toBe('file:///docs/.zippyfit-extra/pending/Warehouse Party/RC_20260928_230405.jpg');
  expect(fs.store.has('file:///cache/cam.jpg')).toBe(false);
  expect(await pending.list()).toEqual([{ name: 'RC_20260928_230405.jpg', uri, event: 'Warehouse Party' }]);
});
