import type { FolderBackend, PendingStore } from '../types';

/** Keys are "<event>/<name>" (or "<name>" at the folder root). */
export function createMemoryFolder(
  opts: {
    ready?: boolean;
    setupResult?: boolean;
    /** setup() rejects with this message, like a backend refusing an unusable folder. */
    setupError?: string;
    /** Makes importFile yield before writing, so concurrent calls can interleave like the native async copy. */
    async?: boolean;
    /** Mirrors a backend that deletes the destination when a copy fails. */
    destructiveCleanup?: boolean;
    events?: string[];
  } = {},
) {
  let ready = opts.ready ?? true;
  const setupResult = opts.setupResult ?? true;
  let listCalls = 0;
  let nextImportError: Error | null = null;
  let nextEnsureError: Error | null = null;
  const files = new Map<string, string>();
  const events = new Set<string>(opts.events ?? []);
  const key = (name: string, event?: string) => (event ? `${event}/${name}` : name);

  const backend: FolderBackend & {
    files: Map<string, string>;
    events: Set<string>;
    listCalls(): number;
    setReady(v: boolean): void;
    failNextImport(e: Error): void;
    failNextEnsure(e: Error): void;
  } = {
    files,
    events,
    listCalls: () => listCalls,
    setReady: (v) => {
      ready = v;
    },
    failNextImport: (e) => {
      nextImportError = e;
    },
    failNextEnsure: (e) => {
      nextEnsureError = e;
    },
    async isReady() {
      return ready;
    },
    async setup() {
      if (opts.setupError) throw new Error(opts.setupError);
      if (setupResult) ready = true;
      return setupResult;
    },
    async ensureEvent(name) {
      if (!ready) throw new Error('folder unavailable');
      if (nextEnsureError) {
        const e = nextEnsureError;
        nextEnsureError = null;
        throw e;
      }
      events.add(name);
    },
    async list(event) {
      listCalls++;
      if (!ready) throw new Error('folder unavailable');
      if (event && !events.has(event)) return [];
      const prefix = event ? `${event}/` : '';
      return [...files.keys()]
        .filter((k) => (event ? k.startsWith(prefix) : !k.includes('/')))
        .map((k) => ({ name: k.slice(prefix.length), uri: `folder://${k}` }));
    },
    async importFile(sourceUri, name, _mime, event) {
      if (!ready) throw new Error('folder unavailable');
      if (event && !events.has(event)) throw new Error(`event folder missing: ${event}`);
      if (opts.async) await new Promise((resolve) => setTimeout(resolve, 0));
      const k = key(name, event);
      if (nextImportError) {
        const e = nextImportError;
        nextImportError = null;
        throw e;
      }
      if (files.has(k)) {
        if (opts.destructiveCleanup) files.delete(k);
        throw new Error(`already exists: ${k}`);
      }
      files.set(k, sourceUri);
      return `folder://${k}`;
    },
    async remove(uri) {
      files.delete(uri.replace('folder://', ''));
    },
    async toShareable(uri) {
      return `share://${uri.replace('folder://', '')}`;
    },
  };
  return backend;
}

/** Keys are "<event>/<name>". */
export function createMemoryPending() {
  const files = new Map<string, string>(); // key -> original temp uri
  const store: PendingStore & { files: Map<string, string> } = {
    files,
    async add(tempUri, name, event) {
      files.set(`${event}/${name}`, tempUri);
      return `pending://${event}/${name}`;
    },
    async list() {
      return [...files.keys()].map((k) => {
        const [event, name] = k.split('/');
        return { name, event, uri: `pending://${k}` };
      });
    },
    async remove(uri) {
      files.delete(uri.replace('pending://', ''));
    },
  };
  return store;
}

export function memoryTextIO(initial: string | null = null) {
  let text = initial;
  return {
    read: () => text,
    write: (t: string) => {
      text = t;
    },
    value: () => text,
  };
}
