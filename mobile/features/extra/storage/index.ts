import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { createDurationStore, fileTextIO, type DurationStore } from '../media/durations';
import { createAndroidSafFolder } from './backends/androidSafFolder';
import { createIosFolder } from './backends/iosFolder';
import { createLocalPending } from './backends/localPending';
import { createMediaStorage } from './mediaStorage';
import { privateDir } from './privateDir';
import type { MediaStorage } from './types';

let stores: { mediaStorage: MediaStorage; durationStore: DurationStore } | null = null;

/** Made on first use, not at import: nothing touches the file system until Extra is opened. */
export function extraStores() {
  stores ??= {
    mediaStorage: createMediaStorage({
      folder: Platform.OS === 'android' ? createAndroidSafFolder() : createIosFolder(),
      pending: createLocalPending(),
    }),
    durationStore: createDurationStore(fileTextIO(new File(privateDir(), 'durations.json'))),
  };
  return stores;
}
