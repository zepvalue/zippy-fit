export type Point = { x: number; y: number };

export const PATH_BEND = 0.6;

export function pathThrough(points: Point[]): string {
  return points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const bend = (p.y - prev.y) * PATH_BEND;
      return `C ${prev.x} ${prev.y + bend} ${p.x} ${p.y - bend} ${p.x} ${p.y}`;
    })
    .join(' ');
}
