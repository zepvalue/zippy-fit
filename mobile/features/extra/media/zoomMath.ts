export const MIN_SCALE = 1;
export const MAX_SCALE = 5;

export function clampScale(scale: number): number {
  'worklet';
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** Largest pan offset that keeps the zoomed content's edge from moving past the viewport edge. */
export function clampOffset(offset: number, scale: number, size: number): number {
  'worklet';
  const max = (size * (scale - 1)) / 2;
  return Math.min(max, Math.max(-max, offset)) || 0;
}
