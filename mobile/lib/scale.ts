import { useWindowDimensions } from 'react-native';

const DESIGN = { width: 393, height: 852 };
// At 0.85 a 52 point button is still 44 points tall, the smallest comfortable tap size.
const MIN = 0.85;
const MAX = 1.4;

export function screenScale({ width, height }: { width: number; height: number }): number {
  return Math.min(Math.max(Math.min(width / DESIGN.width, height / DESIGN.height), MIN), MAX);
}

/** Turns a size from the design into a size for this screen. */
export function useScale(): (size: number) => number {
  const scale = screenScale(useWindowDimensions());
  return (size) => size * scale;
}
