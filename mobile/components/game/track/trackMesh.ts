import { DAY_LENGTH, LAP_LENGTH, heading, landPoint, trackPoint, unit, type Vec3 } from './trackPath';

export type Colour = Vec3;
/** Vertices are position, normal, colour and paint. Paint 1 takes its colour from the instance; 2 also waves in the wind. */
export type Mesh = { vertices: Float32Array; indices: Uint16Array };
/** Instances are position, size, colour and turn. */
export type Instances = Float32Array;

export const VERTEX_SIZE = 10;
export const INSTANCE_SIZE = 8;

/** Screen colours are not linear. Light must be added up in linear colour. */
export const colour = (hex: string): Colour => {
  const part = (i: number) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2);
  return [part(1), part(3), part(5)];
};

export const paint = {
  white: colour('#FFFFFF'),
  cream: colour('#FFE9CF'),
  line: colour('#FFF3E2'),
  gold: colour('#FFC91F'),
  green: colour('#5CC414'),
  coral: colour('#FF6A45'),
  orange: colour('#FF7A14'),
  missed: colour('#A83212'),
  red: colour('#E03A1E'),
  track: colour('#E2502A'),
  brown: colour('#8E3E14'),
  blue: colour('#2F86EE'),
} as const;

type Point = { at: Vec3; normal: Vec3 };

class Builder {
  private vertices: number[] = [];
  private indices: number[] = [];

  private add({ at, normal }: Point, c: Colour, painted: number) {
    this.vertices.push(...at, ...normal, ...c, painted);
  }

  /** A sheet of `across` by `along` squares. */
  sheet(across: number, along: number, point: (u: number, v: number) => Point, c: Colour | ((u: number, v: number) => Colour), painted = 0) {
    const first = this.vertices.length / VERTEX_SIZE;
    for (let i = 0; i <= across; i++) {
      for (let j = 0; j <= along; j++) {
        const [u, v] = [i / across, j / along];
        this.add(point(u, v), typeof c === 'function' ? c(u, v) : c, painted);
      }
    }
    const row = along + 1;
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < along; j++) {
        const a = first + i * row + j;
        this.indices.push(a, a + row, a + row + 1, a, a + row + 1, a + 1);
      }
    }
    return this;
  }

  ball([x, y, z]: Vec3, [a, b, c]: Vec3, tint: Colour, painted = 0, sides = 12) {
    return this.sheet(sides, Math.ceil(sides / 2), (u, v) => {
      const [turn, tilt] = [u * 2 * Math.PI, v * Math.PI];
      const n: Vec3 = [Math.sin(tilt) * Math.cos(turn), Math.cos(tilt), Math.sin(tilt) * Math.sin(turn)];
      return { at: [x + n[0] * a, y + n[1] * b, z + n[2] * c], normal: unit([n[0] / a, n[1] / b, n[2] / c]) };
    }, tint, painted);
  }

  /** A post or, with a small top, a cone. */
  post([x, y, z]: Vec3, bottom: number, top: number, tall: number, tint: Colour, painted = 0, sides = 12) {
    return this.sheet(sides, 1, (u, v) => {
      const turn = u * 2 * Math.PI;
      const r = bottom + (top - bottom) * v;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      return { at: [x + cos * r, y + tall * v, z + sin * r], normal: unit([cos, (bottom - top) / tall, sin]) };
    }, tint, painted);
  }

  box([x, y, z]: Vec3, [a, b, c]: Vec3, tint: Colour, painted = 0) {
    const faces: [Vec3, Vec3, Vec3][] = [
      [[0, 0, -c], [a, 0, 0], [0, b, 0]],
      [[0, 0, c], [a, 0, 0], [0, b, 0]],
      [[0, b, 0], [a, 0, 0], [0, 0, c]],
      [[0, -b, 0], [a, 0, 0], [0, 0, c]],
      [[a, 0, 0], [0, b, 0], [0, 0, c]],
      [[-a, 0, 0], [0, b, 0], [0, 0, c]],
    ];
    for (const [out, s, t] of faces) {
      const normal = unit(out);
      this.sheet(1, 1, (u, v) => {
        const [p, q] = [u * 2 - 1, v * 2 - 1];
        return { at: [x + out[0] + s[0] * p + t[0] * q, y + out[1] + s[1] * p + t[1] * q, z + out[2] + s[2] * p + t[2] * q], normal };
      }, tint, painted);
    }
    return this;
  }

  build(): Mesh {
    return { vertices: new Float32Array(this.vertices), indices: new Uint16Array(this.indices) };
  }
}

const LAND_WIDTH = 46;
const mix = (a: Colour, b: Colour, t: number): Colour => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function landMesh(): Mesh {
  const [low, high, deep] = [colour('#F46A16'), colour('#FFBE55'), colour('#D9480F')];
  const place = (u: number, v: number): [number, number] => [(u - 0.5) * LAND_WIDTH, v * LAP_LENGTH];
  return new Builder()
    .sheet(84, 104, (u, v) => {
      const [across, z] = place(u, v);
      const at = landPoint(across, z);
      const [side, along] = [landPoint(across + 0.1, z), landPoint(across, z + 0.1)];
      const slope = (at[1] - side[1]) / 0.1;
      return { at, normal: unit([slope, 1, (at[1] - along[1] - slope * (along[0] - at[0])) / 0.1]) };
    }, (u, v) => {
      const [across, z] = place(u, v);
      const up = Math.max(0, Math.min(1, (landPoint(across, z)[1] - trackPoint(0, z)[1] + 0.4) / 3.6));
      return mix(mix(low, high, up), deep, 0.125 + 0.125 * Math.sin((2 * Math.PI * z) / LAP_LENGTH + across * 0.11));
    })
    .build();
}

function trackMesh(): Mesh {
  const track = new Builder();
  const strip = (from: number, to: number, up: number, z0: number, z1: number, tint: Colour) => {
    const steps = Math.max(1, Math.round((z1 - z0) * 1.6));
    track.sheet(1, steps, (u, v) => {
      const z = z0 + (z1 - z0) * v;
      const rise = (trackPoint(0, z + 0.1)[1] - trackPoint(0, z - 0.1)[1]) / 0.2;
      return { at: trackPoint(from + (to - from) * u, z, up), normal: unit([0, 1, -rise]) };
    }, tint);
  };
  const KERB = 0.8;
  for (let i = 0; i < LAP_LENGTH / KERB; i++) {
    strip(-1.62, 1.62, 0, i * KERB, (i + 1) * KERB, i % 2 ? paint.line : paint.red);
  }
  strip(-1.45, 1.45, 0.012, 0, LAP_LENGTH, paint.track);
  for (const line of [-1.4, -0.47, 0.47, 1.4]) strip(line - 0.035, line + 0.035, 0.024, 0, LAP_LENGTH, paint.line);
  return track.build();
}

const O: Vec3 = [0, 0, 0];
const TAPE_HALF = 1.8;
const ARCH_OFFSET = 0.4;

export const buildMeshes = () => ({
  land: landMesh(),
  track: trackMesh(),
  roundTree: new Builder()
    .post([0, -0.2, 0], 0.13, 0.1, 1, paint.brown, 0, 8)
    .ball([0, 1.35, 0], [0.72, 0.8, 0.72], paint.white, 1)
    .ball([0.4, 1.05, -0.2], [0.42, 0.42, 0.42], paint.white, 1, 10)
    .build(),
  pineTree: new Builder()
    .post([0, -0.2, 0], 0.13, 0.1, 1, paint.brown, 0, 8)
    .post([0, 0.55, 0], 0.75, 0.02, 1.1, paint.white, 1, 14)
    .post([0, 1.15, 0], 0.58, 0.01, 1, paint.white, 1, 14)
    .build(),
  stone: new Builder().ball(O, [0.2, 0.14, 0.2], paint.white, 1, 8).build(),
  flag: new Builder()
    .post([0, -0.2, 0], 0.05, 0.05, 1.5, paint.cream, 0, 8)
    .sheet(6, 1, (u, v) => ({ at: [0.05 + u * 0.6, 0.92 + v * 0.36, 0], normal: [0, 0, -1] }), paint.white, 2)
    .build(),
  post: new Builder()
    .post([0, -0.3, 0], 0.2, 0.2, 3.5, paint.white, 1, 18)
    .post([0, -0.1, 0], 0.36, 0.32, 0.4, paint.cream, 0, 18)
    .ball([0, 3.75, 0], [0.3, 0.3, 0.3], paint.gold, 0, 16)
    .build(),
  banner: new Builder().box([0, 3.05, 0], [2.25, 0.48, 0.2], paint.orange).build(),
  tape: new Builder().box([TAPE_HALF / 2, 1.05, 0], [TAPE_HALF / 2, 0.11, 0.03], paint.white).build(),
});

export type MeshName = keyof ReturnType<typeof buildMeshes>;

/** The same "random" numbers every time, so the scenery never jumps. */
function dice(seed: number) {
  let value = seed;
  return (from: number, to: number) => {
    value = (value * 16807) % 2147483647;
    return from + ((to - from) * value) / 2147483647;
  };
}

/** Trees and stones for one lap. */
export function buildScenery(): Pick<Record<MeshName, Instances>, 'roundTree' | 'pineTree' | 'stone'> {
  const roll = dice(12);
  const leaves = ['#FFB11F', '#FF8420', '#F0532B', '#FFD056'].map(colour);
  const stones = [paint.cream, colour('#D9521A')];
  const place = (count: number, from: number, to: number, sizes: [number, number], tints: Colour[]) =>
    new Float32Array(
      Array.from({ length: count }, () => {
        const across = roll(from, to) * (roll(0, 1) < 0.5 ? -1 : 1);
        const at = landPoint(across, roll(0, LAP_LENGTH));
        return [...at, roll(...sizes), ...tints[Math.floor(roll(0, tints.length))], roll(0, 6)];
      }).flat(),
    );
  return {
    roundTree: place(80, 3.1, 17, [0.7, 1.35], leaves),
    pineTree: place(70, 3.1, 17, [0.7, 1.35], leaves),
    stone: place(44, 2.3, 9, [0.6, 1.5], stones),
  };
}

export type DayLook = 'both' | 'one' | 'missed' | 'ahead' | 'today';
export type TrackDay = { day: number; number: number; look: DayLook };
export type Arch = { mine: boolean; partner: boolean };

const NUMBER_PAINT: Record<DayLook, Colour> = {
  both: paint.gold,
  one: colour('#FFB08A'),
  missed: paint.missed,
  ahead: paint.line,
  today: paint.line,
};

const place = (across: number, z: number, tint: Colour): number[] => [...trackPoint(across, z), 1, ...tint, heading(z)];

/** The flags beside each day, and the arch over today. */
export function buildDayMarkers(days: TrackDay[], todayZ: number, arch: Arch): Pick<Record<MeshName, Instances>, 'flag' | 'post' | 'banner'> {
  const archZ = todayZ + ARCH_OFFSET;
  const flags = days
    .filter(({ look }) => look !== 'today')
    .flatMap(({ day, look }) =>
      [-1.85, 1.85].map((side) =>
        place(side, todayZ + day * DAY_LENGTH + 1.6, look === 'ahead' ? paint.coral : NUMBER_PAINT[look]),
      ),
    );
  return {
    flag: new Float32Array(flags.flat()),
    post: new Float32Array([
      ...place(-1.95, archZ, arch.partner ? paint.green : paint.cream),
      ...place(1.95, archZ, arch.mine ? paint.green : paint.cream),
    ]),
    banner: new Float32Array(place(0, archZ, paint.white)),
  };
}

/** The tape across the arch, in two halves. `broken` goes from 0 (whole) to 1 (gone). */
export function buildTape(todayZ: number, broken: number): Instances {
  if (broken >= 1) return new Float32Array(0);
  const z = todayZ + ARCH_OFFSET;
  const half = (side: 1 | -1) => {
    const [x, y, at] = trackPoint(side * TAPE_HALF, z);
    const facing = heading(z) + (side === 1 ? Math.PI : 0);
    return [x, y - broken * broken, at, 1, ...paint.white, facing + side * broken * 1.5];
  };
  return new Float32Array([...half(-1), ...half(1)]);
}

export const LETTER_SIZE = 8;
const NUMBER_STEPS = 8;

/** Painted numbers and the word on the arch: position, place in the image, colour. */
export function buildLettering(days: TrackDay[], todayZ: number): Float32Array {
  const out: number[] = [];
  const sheet = (point: (u: number, v: number) => Vec3, [left, top, right, bottom]: number[], tint: Colour, steps: number) => {
    for (let i = 0; i < steps; i++) {
      for (const [u, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const v = (i + t) / steps;
        out.push(...point(u, v), left + (right - left) * u, bottom + (top - bottom) * v, ...tint);
      }
    }
  };
  for (const { day, number, look } of days) {
    if (look === 'today') continue;
    const [column, row] = [(number - 1) % 8, Math.floor((number - 1) / 8)];
    const z = todayZ + day * DAY_LENGTH;
    sheet(
      (u, v) => trackPoint((u - 0.5) * 2.5, z + (v - 0.5) * 2.9, 0.04),
      [column / 8, row / 5, (column + 1) / 8, (row + 1) / 5],
      NUMBER_PAINT[look],
      NUMBER_STEPS,
    );
  }
  const archZ = todayZ + ARCH_OFFSET;
  const turn = heading(archZ);
  sheet(
    (u, v) => {
      const [x, y, z] = trackPoint((u - 0.5) * 3.5, archZ, 2.62 + v * 0.86);
      return [x - 0.22 * Math.sin(turn), y, z - 0.22 * Math.cos(turn)];
    },
    [0, 0.8, 0.5, 1],
    paint.white,
    1,
  );
  return new Float32Array(out);
}
