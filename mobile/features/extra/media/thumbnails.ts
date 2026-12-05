import * as VideoThumbnails from 'expo-video-thumbnails';
import { useEffect, useState } from 'react';

const cache = new Map<string, Promise<string | null>>();

/** Thumbnails land in the app cache directory, never in the Zippy Fit folder. */
export function getVideoThumbnail(uri: string): Promise<string | null> {
  let pending = cache.get(uri);
  if (!pending) {
    pending = VideoThumbnails.getThumbnailAsync(uri, { time: 0, quality: 0.5 })
      .then((r) => r.uri)
      .catch(() => null);
    cache.set(uri, pending);
  }
  return pending;
}

export function useVideoThumbnail(uri: string | undefined): string | null {
  const [loaded, setLoaded] = useState<{ uri: string; thumb: string | null } | null>(null);
  useEffect(() => {
    if (!uri) return;
    let alive = true;
    getVideoThumbnail(uri).then((thumb) => {
      if (alive) setLoaded({ uri, thumb });
    });
    return () => {
      alive = false;
    };
  }, [uri]);
  return loaded && loaded.uri === uri ? loaded.thumb : null;
}
