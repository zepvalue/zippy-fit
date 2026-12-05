export type CaptureMode = 'photo' | 'video';
export type FlashSetting = 'off' | 'on' | 'auto';

export const LOW_SPACE_BYTES = 500 * 1024 * 1024;

export function toFileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`;
}

/** Photo: off → on → auto. Video uses the torch, which has no auto. */
export function nextFlash(mode: CaptureMode, current: FlashSetting): FlashSetting {
  const cycle: FlashSetting[] = mode === 'photo' ? ['off', 'on', 'auto'] : ['off', 'on'];
  return cycle[(cycle.indexOf(current) + 1) % cycle.length];
}

export function isLowSpace(freeBytes: number): boolean {
  return freeBytes < LOW_SPACE_BYTES;
}

/** A recording that ended in an error (call, lock, full disk) often still leaves a playable file. */
export function canSalvage(file: { exists: boolean; size: number | null }): boolean {
  return file.exists && (file.size ?? 0) > 0;
}

/** What to tell the user when a shot went to the holding area instead of the folder. */
export function heldMessage(result: { status: 'pending'; name: string; error?: string }): { title: string; message: string } {
  const title = 'Not saved to the Zippy Fit folder yet';
  if (result.error) {
    return {
      title,
      message: `Copying into the folder failed: ${result.error}\n\nYour shot is kept safely inside Zippy Fit and will be moved into the folder automatically next time you open the app.`,
    };
  }
  return {
    title,
    message:
      'Zippy Fit can’t reach its folder right now (it may have been moved, renamed or deleted).\n\nYour shot is kept safely inside Zippy Fit and will be moved into the folder once you choose the folder again.',
  };
}
