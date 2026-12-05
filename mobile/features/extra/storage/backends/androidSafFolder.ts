import { Directory, File, Paths } from 'expo-file-system';
import { privateDir } from '../privateDir';
import { isPathBasedTreeUri, topLevelFolderOf } from '../safUri';
import type { FolderBackend } from '../types';

/** Where the first-run folder picker opens (the user creates Zippy Fit inside it). */
export const ANDROID_DOCUMENTS_URI = 'content://com.android.externalstorage.documents/document/primary%3ADocuments';

function settingsFile(): File {
  return new File(privateDir(), 'saf-folder.json');
}

function loadUri(): string | null {
  const f = settingsFile();
  if (!f.exists) return null;
  try {
    return JSON.parse(f.textSync()).uri ?? null;
  } catch {
    return null;
  }
}

function saveUri(uri: string) {
  const f = settingsFile();
  if (!f.exists) f.create();
  f.write(JSON.stringify({ uri }));
}

function files(d: Directory): File[] {
  return d.list().filter((e): e is File => e instanceof File);
}

/** Keeps gallery apps (Google Photos etc.) from indexing the folder. */
function ensureNomedia(d: Directory) {
  if (!files(d).some((f) => f.name === '.nomedia')) d.createFile('.nomedia', 'application/octet-stream');
}

/** Cleanup must never replace the error that caused it. */
function deleteQuietly(entry: { exists: boolean; delete(): void } | undefined) {
  try {
    if (entry?.exists) entry.delete();
  } catch {
    // ignore
  }
}

function requireDir(): Directory {
  const uri = loadUri();
  if (!uri) throw new Error('No Zippy Fit folder chosen');
  return new Directory(uri);
}

function subdirs(d: Directory): Directory[] {
  return d.list().filter((e): e is Directory => e instanceof Directory);
}

// Event folders by name, so repeated reads list the media folder once.
let eventDirCache: { root: string; dirs: Map<string, Directory> } | null = null;

function cacheEventDirs(d: Directory): Directory[] {
  const dirs = subdirs(d);
  eventDirCache = { root: d.uri, dirs: new Map(dirs.map((s) => [s.name, s])) };
  return dirs;
}

function targetDir(event?: string): Directory | undefined {
  const d = requireDir();
  if (!event) return d;
  const cached = eventDirCache?.root === d.uri ? eventDirCache.dirs.get(event) : undefined;
  if (cached?.exists) return cached;
  return cacheEventDirs(d).find((s) => s.name === event);
}


/** A user-picked Storage Access Framework folder, e.g. Documents/ZippyFit. */
export function createAndroidSafFolder(): FolderBackend {
  return {
    async isReady() {
      const uri = loadUri();
      // Folders saved by older builds via the Downloads shortcut can't be written reliably: ask again.
      if (!uri || !isPathBasedTreeUri(uri)) return false;
      try {
        // A single document query; false once the folder is moved, deleted or access is revoked.
        return new Directory(uri).exists;
      } catch {
        return false;
      }
    },

    async setup() {
      let picked: Directory;
      try {
        // The picker takes a persistable permission, so access survives restarts.
        picked = await Directory.pickDirectoryAsync(ANDROID_DOCUMENTS_URI);
      } catch {
        return false; // cancelled
      }
      if (!picked) return false;
      if (!isPathBasedTreeUri(picked.uri)) {
        throw new Error(
          'Zippy Fit can’t save into folders opened through the “Downloads” shortcut or another app. ' +
            'Tap Choose folder again, open the ☰ menu, pick your phone’s storage (shown with your phone’s name), ' +
            'then go to Download → your folder.',
        );
      }
      const topLevel = topLevelFolderOf(picked.uri);
      if (topLevel) {
        throw new Error(
          `Pick or create a folder inside ${topLevel} (for example ${topLevel}/ZippyFit), not ${topLevel} itself.`,
        );
      }
      ensureNomedia(picked);
      // Some providers (Downloads, cloud apps) don't expose real file names, which Zippy Fit relies on.
      if (!files(picked).some((f) => f.name === '.nomedia')) {
        throw new Error('This folder can’t be used. Pick one on your phone’s internal storage, e.g. Documents/ZippyFit.');
      }
      saveUri(picked.uri);
      return true;
    },

    async ensureEvent(name) {
      if (targetDir(name)) return;
      const d = requireDir();
      const created = d.createDirectory(name);
      if (created.name !== name) {
        deleteQuietly(created);
        throw new Error(`Could not create the folder "${name}"`);
      }
      eventDirCache?.dirs.set(name, created);
    },

    async list(event) {
      const d = targetDir(event);
      return d ? files(d).map((f) => ({ name: f.name, uri: f.uri })) : [];
    },

    async importFile(sourceUri, name, _mime, event) {
      const d = targetDir(event);
      if (!d) throw new Error(`The folder "${event}" is missing`);
      let source = new File(sourceUri);
      let staged: File | null = null;
      // Copying into a SAF directory names the new document after the source file, so stage under
      // the target name when they differ. (Copying onto a pre-created document with overwrite doesn't
      // work: expo-file-system deletes the destination first, then fails to open it for writing.)
      if (source.name !== name) {
        staged = new File(Paths.cache, name);
        if (staged.exists) staged.delete();
        await source.copy(staged);
        source = staged;
      }
      try {
        await source.copy(d);
      } catch (error) {
        deleteQuietly(files(d).find((f) => f.name === name)); // our own half-written copy
        throw error;
      } finally {
        if (staged) deleteQuietly(staged);
      }
      const created = files(d).find((f) => f.name === name);
      if (!created) throw new Error(`Copy finished but ${name} is missing from the folder`);
      return created.uri;
    },

    async remove(uri) {
      new File(uri).delete();
    },

    async toShareable(uri) {
      const source = new File(uri);
      const shareDir = new Directory(Paths.cache, 'share');
      if (!shareDir.exists) shareDir.create({ intermediates: true });
      const dest = new File(shareDir, source.name);
      if (dest.exists) dest.delete();
      await source.copy(dest);
      return dest.uri;
    },
  };
}
