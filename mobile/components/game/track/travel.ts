export type Limits = { first: number; last: number };

const COAST_SECONDS = 0.3;
const PULL = 7;
const CLOSE_ENOUGH = 0.004;
const TAPE_SECONDS = 0.7;

const clampDay = (day: number, { first, last }: Limits) => Math.max(first, Math.min(last, day));

/** The day where the camera stops after you let go. `speed` is in days per second. */
export const landing = (day: number, speed: number, limits: Limits) =>
  Math.round(clampDay(day + speed * COAST_SECONDS, limits));

/** The next place of the camera on its way to `target`. */
export function glide(day: number, target: number, step: number): number {
  const next = day + (target - day) * (1 - Math.exp(-PULL * step));
  return Math.abs(target - next) < CLOSE_ENOUGH ? target : next;
}

/** Where the camera is, and where it goes. It moves on every picture, so it lives outside React. */
export function createTraveller(tapeBroken: boolean) {
  let day = 0;
  let target = 0;
  let dragFrom = 0;
  let seconds = 0;
  let tape = tapeBroken ? 1 : 0;

  return {
    startDrag() {
      dragFrom = day;
    },
    drag(days: number, limits: Limits) {
      target = clampDay(dragFrom + days, limits);
    },
    release(speed: number, limits: Limits) {
      target = landing(target, speed, limits);
      return target;
    },
    travelTo(next: number, limits: Limits) {
      target = clampDay(next, limits);
      return target;
    },
    /** `still` is for people who asked their phone for less motion. */
    advance(step: number, { still, trained }: { still: boolean; trained: boolean }) {
      const moving = day !== target;
      day = still ? target : glide(day, target, step);
      if (!still) seconds += step;
      const breaking = trained && tape < 1;
      if (trained) tape = still ? 1 : Math.min(1, tape + step / TAPE_SECONDS);
      else tape = 0;
      return { day, seconds, tape, calm: !moving && !breaking };
    },
  };
}
