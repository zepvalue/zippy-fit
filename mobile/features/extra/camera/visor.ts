import type { FlashSetting } from './capture';
import { spaceLevel } from './hud';

export const VISOR_RED = '#ff453a';
export const VISOR_AMBER = '#ffb020';
/** The HUD accent: title, shutter fill, brackets and the capture flash. */
export const VISOR_ACCENT = '#18e0ff';

const pad = (n: number) => String(n).padStart(2, '0');

export function flashLabel(flash: FlashSetting): string {
  return `FLASH ${flash.toUpperCase()}`;
}

/** hh:mm:ss, like a camera's timecode. */
export function formatTimecode(seconds: number): string {
  const total = Math.floor(seconds);
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** The halo brackets: accent color, red while recording, amber when storage runs low. */
export function bracketColor({ accent, recording, freeBytes }: { accent: string; recording: boolean; freeBytes: number }): string {
  if (recording) return VISOR_RED;
  if (spaceLevel(freeBytes) !== 'ok') return VISOR_AMBER;
  return accent;
}
