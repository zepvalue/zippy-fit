export type Vec3 = [number, number, number];
export type Screen = { width: number; height: number };
export type Camera = { eye: Vec3; matrix: Float32Array };
export type ScreenPoint = { x: number; y: number; distance: number };

export const DAY_LENGTH = 6;
export const DAYS_PER_LAP = 10;
export const LAP_LENGTH = DAY_LENGTH * DAYS_PER_LAP;

// The land far from the camera bends up, so the track climbs the screen like a map. The shader uses the same values.
export const BEND = 0.0062;
export const BEND_START = 9;

const TURN = (2 * Math.PI) / LAP_LENGTH;
const FIELD_OF_VIEW = 0.8;
const NEAR = 1;
const FAR = 140;
const DAY_MS = 86_400_000;

const centre = (z: number) => 1.9 * Math.sin(TURN * z + 0.5) + 0.5 * Math.sin(2 * TURN * z);
const height = (z: number) => 0.55 * Math.sin(2 * TURN * z + 1);

export const heading = (z: number) => Math.atan2(centre(z + 0.1) - centre(z - 0.1), 0.2);

/** A place on the track: `across` from the middle, `z` along it, `up` above it. */
export function trackPoint(across: number, z: number, up = 0): Vec3 {
  const turn = heading(z);
  return [centre(z) + across * Math.cos(turn), height(z) + up, z - across * Math.sin(turn)];
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** A place on the land beside the track. It is flat next to the track and hilly further out. */
export function landPoint(across: number, z: number): Vec3 {
  const hills = 1.5 + 1.3 * Math.sin(across * 0.45 + 2 * TURN * z) + 0.9 * Math.sin(4 * TURN * z - across * 0.2);
  return [centre(z) + across, height(z) - 0.06 + smooth(2.1, 8, Math.abs(across)) * hills, z];
}

/** Where a calendar day is on the track. The scenery repeats, so small numbers are enough. */
export function dayZ(date: string): number {
  const days = Math.floor(Date.parse(date) / DAY_MS);
  return (days % DAYS_PER_LAP) * DAY_LENGTH;
}

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

// Matrices are column by column, as OpenGL reads them.
export function multiply(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4; k++) out[column * 4 + row] += a[k * 4 + row] * b[column * 4 + k];
    }
  }
  return out;
}

export function lookAt(eye: Vec3, target: Vec3): Float32Array {
  const forward = unit(minus(target, eye));
  const right = unit(cross([0, 1, 0], forward));
  const up = cross(forward, right);
  return new Float32Array([
    right[0], up[0], -forward[0], 0,
    right[1], up[1], -forward[1], 0,
    right[2], up[2], -forward[2], 0,
    -dot(right, eye), -dot(up, eye), dot(forward, eye), 1,
  ]);
}

function perspective({ width, height: tall }: Screen): Float32Array {
  const zoom = 1 / Math.tan(FIELD_OF_VIEW / 2);
  const depth = NEAR - FAR;
  return new Float32Array([
    (zoom * tall) / width, 0, 0, 0,
    0, zoom, 0, 0,
    0, 0, (FAR + NEAR) / depth, -1,
    0, 0, (2 * FAR * NEAR) / depth, 0,
  ]);
}

/** The camera that shows the day at `z`. `sway` moves it a little to the side. */
export function cameraAt(z: number, screen: Screen, sway = 0): Camera {
  const near = z - 3.3;
  const eye: Vec3 = [centre(near - 9) * 0.55 + centre(near) * 0.45 + sway, height(near) + 8, near - 11.6];
  const target: Vec3 = [centre(near + 4) * 0.6 + centre(near) * 0.4, height(near) + 1.7, near + 4.5];
  return { eye, matrix: multiply(perspective(screen), lookAt(eye, target)) };
}

/** Where a place in the world is on the screen. */
export function project({ eye, matrix: m }: Camera, [x, y, z]: Vec3, screen: Screen): ScreenPoint {
  const far = Math.max(0, z - eye[2] - BEND_START);
  const bent = y + BEND * far * far;
  const along = (row: number) => m[row] * x + m[4 + row] * bent + m[8 + row] * z + m[12 + row];
  const distance = along(3);
  return {
    x: ((along(0) / distance) * 0.5 + 0.5) * screen.width,
    y: (0.5 - (along(1) / distance) * 0.5) * screen.height,
    distance,
  };
}

const TOP_EDGE = 0.12;

/** The days you can see, counted from today, when the camera is at `cameraDay`. */
export function visibleDays(todayZ: number, cameraDay: number, screen: Screen): (ScreenPoint & { day: number })[] {
  const camera = cameraAt(todayZ + cameraDay * DAY_LENGTH, screen);
  const first = Math.round(cameraDay) - 2;
  return Array.from({ length: 9 }, (_, i) => first + i)
    .map((day) => ({ day, ...project(camera, trackPoint(0, todayZ + day * DAY_LENGTH), screen) }))
    .filter(({ x, y, distance }) => {
      if (distance <= NEAR) return false;
      return y > screen.height * TOP_EDGE && y < screen.height && x > 0 && x < screen.width;
    });
}
