/**
 * In-memory stand-in for expo-file-system's File/Directory API, modelling the Android
 * behaviour the storage backends depend on (read from expo-file-system 57's Kotlin sources):
 * - copy(Directory) creates a child named after the source and refuses an existing name;
 * - copy(File, { overwrite: true }) onto a SAF document deletes it first, so the write then fails.
 */
type Node = { kind: 'file' | 'dir'; content: string };

export const store = new Map<string, Node>();
export const failures = { nextCopy: null as Error | null, renameNextCreate: null as string | null };
export const stats = { listCalls: new Map<string, number>() };
export const picker = { next: null as string | null, lastInitialUri: null as string | null };

const join = (base: string, part: string) =>
  base.startsWith('content://') ? `${base}/${encodeURIComponent(part)}` : `${base.replace(/\/$/, '')}/${part}`;
const partsToUri = (parts: (string | { uri: string })[]) =>
  parts.map((p) => (typeof p === 'string' ? p : p.uri)).reduce((a, b) => join(a, b));

export class File {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = partsToUri(parts);
  }
  get name() {
    return decodeURIComponent(this.uri.split('/').pop()!);
  }
  get exists() {
    return store.get(this.uri)?.kind === 'file';
  }
  get size() {
    return store.get(this.uri)?.content.length ?? 0;
  }
  create() {
    if (this.exists) throw new Error('Unable to create file or directory: it already exists');
    store.set(this.uri, { kind: 'file', content: '' });
  }
  write(text: string, _options?: { encoding?: string }) {
    const existing = store.get(this.uri);
    // SAF opens documents with mode "w", which doesn't truncate: a shorter write leaves the old tail.
    const tail = this.uri.startsWith('content://') && existing ? existing.content.slice(text.length) : '';
    store.set(this.uri, { kind: 'file', content: text + tail });
  }
  textSync() {
    return store.get(this.uri)!.content;
  }
  delete() {
    if (!this.exists) throw new Error(`Unable to delete file or directory: uri '${this.uri}' does not exist`);
    store.delete(this.uri);
  }
  async copy(dest: File | Directory, options: { overwrite?: boolean } = {}) {
    if (!this.exists) throw new Error('Unable to copy file or directory: source does not exist');
    const content = store.get(this.uri)!.content;
    let target: string;
    if (dest instanceof Directory) {
      target = join(dest.uri, this.name);
      if (store.has(target)) throw new Error('Destination already exists');
    } else {
      target = dest.uri;
      if (store.has(target)) {
        if (!options.overwrite) throw new Error('Destination already exists');
        store.delete(target);
        if (target.startsWith('content://')) {
          // SAF: the document was deleted, so opening it for writing fails.
          throw new Error(`Unable to copy file or directory: open failed for ${target}`);
        }
      }
    }
    if (failures.nextCopy) {
      const e = failures.nextCopy;
      failures.nextCopy = null;
  failures.renameNextCreate = null;
  stats.listCalls.clear();
      store.set(target, { kind: 'file', content: content.slice(0, 1) }); // half-written
      throw e;
    }
    store.set(target, { kind: 'file', content });
  }
  async move(dest: File) {
    await this.copy(dest);
    store.delete(this.uri);
    this.uri = dest.uri;
  }
}

export class Directory {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) {
    this.uri = partsToUri(parts);
  }
  get name() {
    return decodeURIComponent(this.uri.replace(/\/$/, '').split('/').pop()!);
  }
  get exists() {
    return store.get(this.uri)?.kind === 'dir';
  }
  create() {
    store.set(this.uri, { kind: 'dir', content: '' });
  }
  list() {
    stats.listCalls.set(this.uri, (stats.listCalls.get(this.uri) ?? 0) + 1);
    const prefix = this.uri.startsWith('content://') ? `${this.uri}/` : `${this.uri.replace(/\/$/, '')}/`;
    return [...store.keys()]
      .filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
      .map((k) => (store.get(k)!.kind === 'file' ? new File(k) : new Directory(k)));
  }
  createFile(name: string, _mime: string | null) {
    // Some document providers pick their own name (e.g. append an extension).
    const finalName = failures.renameNextCreate ?? name;
    failures.renameNextCreate = null;
    const f = new File(this, finalName);
    f.create();
    return f;
  }
  createDirectory(name: string) {
    const d = new Directory(this, name);
    if (d.exists) throw new Error('Unable to create file or directory: it already exists');
    d.create();
    return d;
  }
  delete() {
    for (const k of [...store.keys()]) if (k === this.uri || k.startsWith(`${this.uri}/`)) store.delete(k);
  }
  /** Renames in place, like the native Directory.rename: the contents move with it. */
  rename(newName: string) {
    const dest = `${this.uri.replace(/\/$/, '').split('/').slice(0, -1).join('/')}/${newName}`;
    if (store.has(dest)) throw new Error('Unable to rename: destination already exists');
    for (const k of [...store.keys()]) {
      if (k === this.uri || k.startsWith(`${this.uri}/`)) {
        store.set(dest + k.slice(this.uri.length), store.get(k)!);
        store.delete(k);
      }
    }
    this.uri = dest;
  }
  static async pickDirectoryAsync(initialUri?: string) {
    picker.lastInitialUri = initialUri ?? null;
    if (!picker.next) throw new Error('cancelled');
    return new Directory(picker.next);
  }
}

export const Paths = {
  document: new Directory('file:///docs'),
  cache: new Directory('file:///cache'),
};

export function reset() {
  store.clear();
  failures.nextCopy = null;
  picker.next = null;
  picker.lastInitialUri = null;
  store.set('file:///docs', { kind: 'dir', content: '' });
  store.set('file:///cache', { kind: 'dir', content: '' });
}
