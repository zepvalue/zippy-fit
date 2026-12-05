const EXTERNAL_STORAGE_TREE = 'content://com.android.externalstorage.documents/tree/';

/**
 * Zippy Fit reads file names from document ids, which only works when those ids are paths
 * ("primary:Download/Zippy Fit/RC_….jpg"). That holds for folders picked through the phone's
 * own storage, not for the Downloads shortcut (ids like "msf:1000") or cloud providers.
 */
export function isPathBasedTreeUri(uri: string): boolean {
  return uri.startsWith(EXTERNAL_STORAGE_TREE);
}

/**
 * The top-level folder (e.g. "Documents") when `uri` is a storage root or a folder directly under it,
 * which Zippy Fit must not take over (its .nomedia would hide every other app's media there).
 */
export function topLevelFolderOf(uri: string): string | null {
  if (!isPathBasedTreeUri(uri)) return null;
  const docId = decodeURIComponent(uri.slice(EXTERNAL_STORAGE_TREE.length).split('/')[0]);
  const path = docId.slice(docId.indexOf(':') + 1);
  if (path.includes('/')) return null;
  return path || 'your phone’s storage';
}
