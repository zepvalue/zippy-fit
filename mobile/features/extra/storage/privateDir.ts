import { Directory, Paths } from 'expo-file-system';

const FOLDER = '.zippyfit-extra';

/** App-private data. Dot-prefixed so the iOS Files app hides it. Never inside the media folder. */
export function privateDir(...segments: string[]): Directory {
  const dir = new Directory(Paths.document, FOLDER, ...segments);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}
