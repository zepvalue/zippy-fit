import { Directory, File, Paths } from 'expo-file-system';
import type { FolderBackend } from '../types';

const FOLDER = 'ZippyFit';

/** <Documents>/ZippyFit/<event>/ — visible in the Files app under On My iPhone → ZippyFit. */
export function createIosFolder(): FolderBackend {
  function root(): Directory {
    const d = new Directory(Paths.document, FOLDER);
    if (!d.exists) d.create({ intermediates: true });
    return d;
  }
  const eventDir = (event: string) => new Directory(root(), event);
  const target = (event?: string) => (event ? eventDir(event) : root());

  return {
    async isReady() {
      root();
      return true;
    },
    async setup() {
      root();
      return true;
    },
    async ensureEvent(name) {
      const d = eventDir(name);
      if (!d.exists) d.create({ intermediates: true });
    },
    async list(event) {
      const d = target(event);
      if (!d.exists) return [];
      return d
        .list()
        .filter((e): e is File => e instanceof File)
        .map((f) => ({ name: f.name, uri: f.uri }));
    },
    async importFile(sourceUri, name, _mime, event) {
      const d = target(event);
      if (!d.exists) throw new Error(`The folder "${event}" is missing`);
      const dest = new File(d, name);
      // Never touch a file this call did not create.
      if (dest.exists) throw new Error(`${name} already exists in the Zippy Fit folder`);
      try {
        await new File(sourceUri).copy(dest);
      } catch (error) {
        if (dest.exists) dest.delete(); // our own half-written copy
        throw error;
      }
      return dest.uri;
    },
    async remove(uri) {
      const f = new File(uri);
      if (f.exists) f.delete();
    },
    async toShareable(uri) {
      return uri;
    },
  };
}
