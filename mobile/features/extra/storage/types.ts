export type MediaKind = 'photo' | 'video';

export interface MediaItem {
  /** The file name, e.g. RC_20260928_230405.jpg (unique within its event). */
  id: string;
  uri: string;
  kind: MediaKind;
  createdAt: number;
  event: string;
}

export interface FolderEntry {
  name: string;
  uri: string;
}

export interface PendingEntry extends FolderEntry {
  event: string;
}

export type SaveResult =
  | { status: 'saved'; item: MediaItem }
  | { status: 'pending'; name: string; event: string; error?: string };

/**
 * The media folder on this platform. An "event" is a subfolder of it; Zippy Fit uses one
 * (SHOTS_FOLDER in MediaProvider).
 */
export interface FolderBackend {
  isReady(): Promise<boolean>;
  setup(): Promise<boolean>;
  /** Creates the event subfolder if missing. */
  ensureEvent(name: string): Promise<void>;
  /** Files in the event subfolder (the root when `event` is undefined). Missing event → []. Throws if unavailable. */
  list(event?: string): Promise<FolderEntry[]>;
  /** Copies sourceUri into the event subfolder (root when undefined) as `name`. Never deletes the source. */
  importFile(sourceUri: string, name: string, mimeType: string, event?: string): Promise<string>;
  remove(uri: string): Promise<void>;
  /** A file:// uri the system share sheet can read. */
  toShareable(uri: string): Promise<string>;
}

/** App-private holding area for captures not yet in their event folder. */
export interface PendingStore {
  /** Moves tempUri into the holding area as `name` under `event`; returns the pending uri. */
  add(tempUri: string, name: string, event: string): Promise<string>;
  list(): Promise<PendingEntry[]>;
  remove(uri: string): Promise<void>;
}

export interface MediaStorage {
  isReady(): Promise<boolean>;
  setup(): Promise<boolean>;
  save(tempUri: string, kind: MediaKind, event: string): Promise<SaveResult>;
  /** Moves held captures into their event folders; returns how many were saved. */
  flushPending(): Promise<number>;
  pendingCount(): Promise<number>;
  /** Newest first. */
  list(event: string): Promise<MediaItem[]>;
  delete(event: string, ids: string[]): Promise<void>;
  getShareUri(event: string, id: string): Promise<string>;
}
