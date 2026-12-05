import * as fs from '../testing/fakeExpoFileSystem';
import { createIosFolder } from '../iosFolder';

jest.mock('expo-file-system', () => jest.requireActual('../testing/fakeExpoFileSystem'));

beforeEach(() => fs.reset());

function pendingFile(name: string) {
  fs.store.set('file:///docs/.zippyfit-extra', { kind: 'dir', content: '' });
  fs.store.set('file:///docs/.zippyfit-extra/pending', { kind: 'dir', content: '' });
  fs.store.set(`file:///docs/.zippyfit-extra/pending/${name}`, { kind: 'file', content: 'DATA' });
  return `file:///docs/.zippyfit-extra/pending/${name}`;
}

test('imports into the event folder and keeps the root separate', async () => {
  const folder = createIosFolder();
  await folder.ensureEvent('Party');
  const uri = await folder.importFile(pendingFile('RC_20260928_230405.jpg'), 'RC_20260928_230405.jpg', 'image/jpeg', 'Party');
  expect(uri).toBe('file:///docs/ZippyFit/Party/RC_20260928_230405.jpg');
  expect((await folder.list('Party')).map((e) => e.name)).toEqual(['RC_20260928_230405.jpg']);
  expect(await folder.list()).toEqual([]);
  expect(await folder.list('Missing')).toEqual([]);
});

test('importing into a missing event folder fails', async () => {
  const folder = createIosFolder();
  await expect(folder.importFile(pendingFile('RC_1.jpg'), 'RC_1.jpg', 'image/jpeg', 'Gone')).rejects.toThrow('Gone');
});
