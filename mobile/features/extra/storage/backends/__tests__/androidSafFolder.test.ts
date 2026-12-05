import * as fs from '../testing/fakeExpoFileSystem';
import { createAndroidSafFolder } from '../androidSafFolder';

// Hoisted above the imports by babel-jest.
jest.mock('expo-file-system', () => jest.requireActual('../testing/fakeExpoFileSystem'));

const TREE = 'content://com.android.externalstorage.documents/tree/primary%3ADownload%2FZippyFit%20Assets';

async function readyFolder() {
  fs.reset();
  fs.store.set(TREE, { kind: 'dir', content: '' });
  fs.picker.next = TREE;
  const folder = createAndroidSafFolder();
  expect(await folder.setup()).toBe(true);
  return folder;
}

function pendingFile(name: string, content = 'JPEGDATA') {
  const uri = `file:///docs/.zippyfit-extra/pending/${name}`;
  fs.store.set('file:///docs/.zippyfit-extra/pending', { kind: 'dir', content: '' });
  fs.store.set(uri, { kind: 'file', content });
  return uri;
}

const folderNames = () =>
  [...fs.store.keys()].filter((k) => k.startsWith(`${TREE}/`)).map((k) => decodeURIComponent(k.split('/').pop()!));

beforeEach(() => fs.reset());

test('importFile copies the pending shot into the folder under its name and keeps the source', async () => {
  const folder = await readyFolder();
  const src = pendingFile('RC_20260928_230405.jpg');

  const uri = await folder.importFile(src, 'RC_20260928_230405.jpg', 'image/jpeg');

  expect(fs.store.get(uri)?.content).toBe('JPEGDATA');
  expect(folderNames().sort()).toEqual(['.nomedia', 'RC_20260928_230405.jpg']);
  expect(fs.store.has(src)).toBe(true);
});

test('importFile can save under a different name (collision rename) and leaves no staging files', async () => {
  const folder = await readyFolder();
  const src = pendingFile('RC_20260928_230405.jpg');

  const uri = await folder.importFile(src, 'RC_20260928_230405_1.jpg', 'image/jpeg');

  expect(fs.store.get(uri)?.content).toBe('JPEGDATA');
  expect(folderNames()).toContain('RC_20260928_230405_1.jpg');
  expect([...fs.store.keys()].filter((k) => k.startsWith('file:///cache/'))).toEqual([]);
});

test('a failed copy rethrows the real error and leaves no half-written file', async () => {
  const folder = await readyFolder();
  const src = pendingFile('RC_20260928_230405.jpg');
  fs.failures.nextCopy = new Error('ENOSPC: no space left on device');

  await expect(folder.importFile(src, 'RC_20260928_230405.jpg', 'image/jpeg')).rejects.toThrow('ENOSPC');
  expect(folderNames()).toEqual(['.nomedia']);
  expect(fs.store.has(src)).toBe(true);
});

test('the folder picker opens at Documents', async () => {
  await readyFolder();
  expect(fs.picker.lastInitialUri).toBe('content://com.android.externalstorage.documents/document/primary%3ADocuments');
});

test('imports into an event subfolder and lists it separately from the root', async () => {
  const folder = await readyFolder();
  await folder.ensureEvent('Party');
  const src = pendingFile('RC_20260928_230405.jpg');
  await folder.importFile(src, 'RC_20260928_230405.jpg', 'image/jpeg', 'Party');
  expect((await folder.list('Party')).map((e) => e.name)).toEqual(['RC_20260928_230405.jpg']);
  expect((await folder.list()).map((e) => e.name)).toEqual(['.nomedia']);
  expect(await folder.list('Missing')).toEqual([]);
});

test('importing into a missing event folder fails without touching the source', async () => {
  const folder = await readyFolder();
  const src = pendingFile('RC_20260928_230405.jpg');
  await expect(folder.importFile(src, 'RC_20260928_230405.jpg', 'image/jpeg', 'Gone')).rejects.toThrow('Gone');
  expect(fs.store.has(src)).toBe(true);
});

test('picking a top-level folder such as Documents itself is refused, and nothing is written there', async () => {
  const DOCS = 'content://com.android.externalstorage.documents/tree/primary%3ADocuments';
  fs.store.set(DOCS, { kind: 'dir', content: '' });
  fs.picker.next = DOCS;
  const folder = createAndroidSafFolder();
  await expect(folder.setup()).rejects.toThrow('inside Documents');
  expect([...fs.store.keys()].filter((k) => k.startsWith(`${DOCS}/`))).toEqual([]);
  expect(await folder.isReady()).toBe(false);
});

test('creating an event folder twice keeps one folder', async () => {
  const folder = await readyFolder();
  await folder.ensureEvent('Extra');
  await folder.ensureEvent('Extra');
  expect(folderNames().filter((name) => name === 'Extra')).toEqual(['Extra']);
});
