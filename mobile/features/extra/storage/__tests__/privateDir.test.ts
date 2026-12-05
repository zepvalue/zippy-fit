import * as fs from '../backends/testing/fakeExpoFileSystem';
import { privateDir } from '../privateDir';

jest.mock('expo-file-system', () => jest.requireActual('../backends/testing/fakeExpoFileSystem'));

beforeEach(() => fs.reset());

test('lives in Documents/.zippyfit-extra', () => {
  expect(privateDir('pending').uri).toBe('file:///docs/.zippyfit-extra/pending');
});
