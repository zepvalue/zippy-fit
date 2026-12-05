import { compareNewestFirst, mimeFor, parseName, uniqueName } from './naming';
import type { FolderBackend, MediaItem, MediaKind, MediaStorage, PendingEntry, PendingStore, SaveResult } from './types';

export interface MediaStorageDeps {
  folder: FolderBackend;
  pending: PendingStore;
  now?: () => Date;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function createMediaStorage({ folder, pending, now = () => new Date() }: MediaStorageDeps): MediaStorage {
  // Writes run one at a time: two imports of the same pending shot could otherwise race, and a failing
  // copy's cleanup would delete the file the other one just wrote.
  let queue: Promise<unknown> = Promise.resolve();
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
  }

  async function folderNames(event: string): Promise<Set<string>> {
    try {
      return new Set((await folder.list(event)).map((e) => e.name));
    } catch {
      return new Set();
    }
  }

  async function pendingNames(event: string): Promise<Set<string>> {
    return new Set((await pending.list()).filter((e) => e.event === event).map((e) => e.name));
  }

  async function listItems(event: string): Promise<MediaItem[]> {
    const items: MediaItem[] = [];
    for (const entry of await folder.list(event)) {
      const parsed = parseName(entry.name);
      if (parsed) items.push({ id: entry.name, uri: entry.uri, kind: parsed.kind, createdAt: parsed.createdAt, event });
    }
    return items.sort((a, b) => compareNewestFirst(a.id, b.id));
  }

  async function tryImport(entry: PendingEntry, known?: Set<string>): Promise<SaveResult> {
    const { name, event } = entry;
    const parsed = parseName(name);
    if (!parsed) throw new Error(`Not a Zippy Fit file name: ${name}`);
    if (!(await folder.isReady())) return { status: 'pending', name, event };

    try {
      // The event folder may have been deleted or renamed in the Files app meanwhile.
      await folder.ensureEvent(event);
      let target = name;
      const existing = known ?? (await folderNames(event));
      if (existing.has(target)) {
        const taken = new Set([...existing, ...(await pendingNames(event))]);
        target = uniqueName(new Date(parsed.createdAt), parsed.kind, taken);
      }
      const uri = await folder.importFile(entry.uri, target, mimeFor(parsed.kind), event);
      await pending.remove(entry.uri);
      const saved = parseName(target)!;
      return { status: 'saved', item: { id: target, uri, kind: saved.kind, createdAt: saved.createdAt, event } };
    } catch (error) {
      return { status: 'pending', name, event, error: message(error) };
    }
  }

  async function flushAll(): Promise<number> {
    let saved = 0;
    for (const entry of await pending.list()) {
      if (!parseName(entry.name)) continue;
      if (!(await folder.isReady())) break;
      if ((await tryImport(entry)).status === 'saved') saved++;
    }
    return saved;
  }

  return {
    isReady: () => folder.isReady(),
    setup: () => folder.setup(),

    save: (tempUri: string, kind: MediaKind, event: string) =>
      serial(async () => {
        const inFolder = await folderNames(event);
        const name = uniqueName(now(), kind, new Set([...inFolder, ...(await pendingNames(event))]));
        // Park the capture somewhere durable first, so no failure below can lose it.
        const pendingUri = await pending.add(tempUri, name, event);
        return tryImport({ uri: pendingUri, name, event }, inFolder);
      }),

    flushPending: () => serial(flushAll),

    async pendingCount() {
      return (await pending.list()).filter((e) => parseName(e.name)).length;
    },

    list: (event: string) => listItems(event),

    delete: (event: string, ids: string[]) =>
      serial(async () => {
        const byName = new Map((await folder.list(event)).map((e) => [e.name, e.uri]));
        for (const id of ids) {
          if (!parseName(id)) continue;
          const uri = byName.get(id);
          if (uri) await folder.remove(uri);
        }
      }),

    async getShareUri(event: string, id: string) {
      const entry = (await folder.list(event)).find((e) => e.name === id);
      if (!entry) throw new Error(`Not found: ${id}`);
      return folder.toShareable(entry.uri);
    },
  };
}
