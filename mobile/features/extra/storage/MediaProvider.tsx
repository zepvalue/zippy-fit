import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { DurationStore } from '../media/durations';
import type { MediaItem, MediaKind, MediaStorage, SaveResult } from './types';

/** The one subfolder of the media folder that holds every shot. */
export const SHOTS_FOLDER = 'Extra';

export interface MediaContextValue {
  ready: boolean | null;
  items: MediaItem[];
  pendingCount: number;
  refresh(): Promise<void>;
  setup(): Promise<boolean>;
  save(tempUri: string, kind: MediaKind, durationSec?: number): Promise<SaveResult>;
  remove(ids: string[]): Promise<void>;
  getShareUri(id: string): Promise<string>;
  durationOf(id: string): number | undefined;
}

const MediaContext = createContext<MediaContextValue | null>(null);

export function MediaProvider({
  storage,
  durations,
  children,
}: {
  storage: MediaStorage;
  durations: DurationStore;
  children: ReactNode;
}) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  // Every user action that changes what's shown bumps this, so a slower refresh that started earlier
  // can't overwrite newer state (e.g. drop a just-saved shot).
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const gen = ++generation.current;
    const stale = () => gen !== generation.current;

    let isReady = await storage.isReady().catch(() => false);
    let list: MediaItem[] = [];
    if (isReady) {
      // Tidying up must never keep the camera from opening; it retries on the next refresh.
      await storage.flushPending().catch(() => 0);
      try {
        list = await storage.list(SHOTS_FOLDER);
      } catch {
        isReady = false; // folder unreadable (e.g. access revoked): back to folder setup
      }
    }
    const pending = await storage.pendingCount().catch(() => 0);
    if (stale()) return;
    setItems(list);
    setPendingCount(pending);
    setReady(isReady);
  }, [storage]);

  useEffect(() => {
    refresh();
    // Re-check on foreground: the user may have moved, renamed or deleted the folder meanwhile.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const save = useCallback(
    async (tempUri: string, kind: MediaKind, durationSec?: number) => {
      generation.current++;
      const result = await storage.save(tempUri, kind, SHOTS_FOLDER);
      const id = result.status === 'saved' ? result.item.id : result.name;
      if (durationSec !== undefined) durations.set(id, durationSec);
      if (result.status === 'saved') {
        setItems((prev) => [result.item, ...prev]);
      } else {
        setPendingCount(await storage.pendingCount());
        setReady(await storage.isReady());
      }
      return result;
    },
    [storage, durations],
  );

  const setup = useCallback(async () => {
    const ok = await storage.setup();
    await refresh();
    return ok;
  }, [storage, refresh]);

  const remove = useCallback(
    async (ids: string[]) => {
      generation.current++;
      await storage.delete(SHOTS_FOLDER, ids);
      durations.forget(ids);
      const gone = new Set(ids);
      setItems((prev) => prev.filter((i) => !gone.has(i.id)));
    },
    [storage, durations],
  );

  const value = useMemo<MediaContextValue>(
    () => ({
      ready,
      items,
      pendingCount,
      refresh,
      setup,
      save,
      remove,
      getShareUri: (id) => storage.getShareUri(SHOTS_FOLDER, id),
      durationOf: (id) => durations.get(id),
    }),
    [ready, items, pendingCount, refresh, setup, save, remove, storage, durations],
  );

  return <MediaContext.Provider value={value}>{children}</MediaContext.Provider>;
}

export function useMedia(): MediaContextValue {
  const value = useContext(MediaContext);
  if (!value) throw new Error('useMedia must be used inside MediaProvider');
  return value;
}
