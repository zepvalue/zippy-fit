import { createTraveller, glide, landing } from './travel';

const limits = { first: -5, last: 2 };

test('a drag comes to rest on a whole day', () => {
  expect(landing(-1.3, 0, limits)).toBe(-1);
});

test('a fast swipe travels further', () => {
  expect(landing(-1.3, -6, limits)).toBeLessThan(-2);
});

test('you cannot travel past the first or the last day', () => {
  expect(landing(-4.8, -50, limits)).toBe(-5);
  expect(landing(1.9, 50, limits)).toBe(2);
});

test('the camera arrives exactly, and does not pass the day', () => {
  let day = 0;
  for (let i = 0; i < 120; i++) {
    day = glide(day, -3, 1 / 60);
    expect(day).toBeGreaterThanOrEqual(-3);
  }
  expect(day).toBe(-3);
});

test('a slow phone gets the same trip', () => {
  const after = (frames: number) => {
    let day = 0;
    for (let i = 0; i < frames; i++) day = glide(day, -3, 0.3 / frames);
    return day;
  };
  expect(after(9)).toBeCloseTo(after(18));
});

const moving = { still: false, trained: false };

test('the tape breaks once, when you train', () => {
  const traveller = createTraveller(false);
  expect(traveller.advance(0.1, moving).tape).toBe(0);
  const first = traveller.advance(0.1, { still: false, trained: true });
  expect(first.tape).toBeGreaterThan(0);
  expect(first.tape).toBeLessThan(1);
  for (let i = 0; i < 20; i++) traveller.advance(0.1, { still: false, trained: true });
  expect(traveller.advance(0.1, { still: false, trained: true })).toMatchObject({ tape: 1, calm: true });
});

test('if you trained earlier today, the tape is already gone', () => {
  expect(createTraveller(true).advance(0.01, { still: false, trained: true }).tape).toBe(1);
});

test('with less motion, the camera goes there at once and nothing sways', () => {
  const traveller = createTraveller(false);
  traveller.travelTo(-3, limits);
  expect(traveller.advance(0.01, { still: true, trained: true })).toMatchObject({ day: -3, seconds: 0, tape: 1 });
});
