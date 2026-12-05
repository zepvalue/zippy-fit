import type { MediaItem } from '../storage/types';
import { isLowSpace } from './capture';

export const LOW_SPACE_WARN_BYTES = 2 * 1024 ** 3;

export function spaceLevel(bytes: number): 'ok' | 'low' | 'critical' {
  if (isLowSpace(bytes)) return 'critical';
  if (bytes < LOW_SPACE_WARN_BYTES) return 'low';
  return 'ok';
}

export function countKinds(items: MediaItem[]): { photos: number; videos: number } {
  let photos = 0;
  for (const item of items) if (item.kind === 'photo') photos++;
  return { photos, videos: items.length - photos };
}
