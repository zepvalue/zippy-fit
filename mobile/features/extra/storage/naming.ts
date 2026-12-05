import type { MediaKind } from './types';

export interface ParsedName {
  kind: MediaKind;
  createdAt: number;
  seq: number;
}

const NAME_RE = /^RC_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})(?:_(\d+))?\.(jpg|mp4)$/;

const pad = (n: number) => String(n).padStart(2, '0');

export function extFor(kind: MediaKind): 'jpg' | 'mp4' {
  return kind === 'photo' ? 'jpg' : 'mp4';
}

export function mimeFor(kind: MediaKind): string {
  return kind === 'photo' ? 'image/jpeg' : 'video/mp4';
}

export function baseName(date: Date): string {
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `RC_${day}_${time}`;
}

export function uniqueName(date: Date, kind: MediaKind, taken: ReadonlySet<string>): string {
  const base = baseName(date);
  const ext = extFor(kind);
  let name = `${base}.${ext}`;
  for (let seq = 1; taken.has(name); seq++) name = `${base}_${seq}.${ext}`;
  return name;
}

export function parseName(name: string): ParsedName | null {
  const m = NAME_RE.exec(name);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, seq, ext] = m;
  return {
    kind: ext === 'jpg' ? 'photo' : 'video',
    createdAt: new Date(+y, +mo - 1, +d, +h, +mi, +s).getTime(),
    seq: seq ? Number(seq) : 0,
  };
}

export function compareNewestFirst(a: string, b: string): number {
  const pa = parseName(a);
  const pb = parseName(b);
  if (!pa || !pb) return 0;
  return pb.createdAt - pa.createdAt || pb.seq - pa.seq;
}
