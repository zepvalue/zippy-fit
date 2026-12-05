import { Directory, File } from 'expo-file-system';
import { privateDir } from '../privateDir';
import type { PendingEntry, PendingStore } from '../types';

export function createLocalPending(): PendingStore {
  return {
    async add(tempUri, name, event) {
      const dest = new File(privateDir('pending', event), name);
      await new File(tempUri).move(dest);
      return dest.uri;
    },
    async list() {
      const entries: PendingEntry[] = [];
      for (const entry of privateDir('pending').list()) {
        if (!(entry instanceof Directory)) continue;
        for (const f of entry.list()) {
          if (f instanceof File) entries.push({ name: f.name, uri: f.uri, event: entry.name });
        }
      }
      return entries;
    },
    async remove(uri) {
      const f = new File(uri);
      if (f.exists) f.delete();
    },
  };
}
