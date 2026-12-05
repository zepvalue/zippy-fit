import type { File } from 'expo-file-system';

export interface TextIO {
  read(): string | null;
  write(text: string): void;
}

/** Video durations by media id, kept in an app-private sidecar file. */
export interface DurationStore {
  get(id: string): number | undefined;
  set(id: string, seconds: number): void;
  forget(keys: string[]): void;
}

export function createDurationStore(io: TextIO): DurationStore {
  let cache: Record<string, number> | null = null;

  function load(): Record<string, number> {
    if (cache) return cache;
    try {
      const parsed = JSON.parse(io.read() ?? '{}');
      cache = parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      cache = {};
    }
    return cache!;
  }

  function persist() {
    io.write(JSON.stringify(load()));
  }

  return {
    get: (id) => load()[id],
    set(id, seconds) {
      load()[id] = seconds;
      persist();
    },
    forget(keys) {
      const data = load();
      let changed = false;
      for (const key of keys) {
        if (key in data) {
          delete data[key];
          changed = true;
        }
      }
      if (changed) persist();
    },
  };
}

export function fileTextIO(file: File): TextIO {
  return {
    read: () => (file.exists ? file.textSync() : null),
    write: (text) => {
      if (!file.exists) file.create();
      file.write(text);
    },
  };
}
