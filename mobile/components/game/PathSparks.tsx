import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { PATH_BEND, type Point } from './mapPath';

// Uneven gaps, so the lights never all hide behind a circle at the same time.
const SPARKS = [0, 0.22, 0.6];

type SparkProps = { points: Point[]; size: number; progress: SharedValue<number>; offset: number };

function Spark({ points, size, progress, offset }: SparkProps) {
  const style = useAnimatedStyle(() => {
    const t = (progress.get() + offset) % 1;
    const along = t * (points.length - 1);
    const i = Math.min(Math.floor(along), points.length - 2);
    const u = along - i;
    const from = points[i];
    const to = points[i + 1];
    const bend = (to.y - from.y) * PATH_BEND;
    const a = (1 - u) ** 3;
    const b = 3 * (1 - u) ** 2 * u;
    const c = 3 * (1 - u) * u ** 2;
    const d = u ** 3;
    return {
      opacity: Math.min(t * 5, 1),
      transform: [
        { translateX: (a + b) * from.x + (c + d) * to.x - size / 2 },
        { translateY: a * from.y + b * (from.y + bend) + c * (to.y - bend) + d * to.y - size / 2 },
      ],
    };
  });
  return <Animated.View style={[styles.spark, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

/** Lights that run along the path to today's circle. The points go from the oldest day to today. */
export default function PathSparks({ points, size }: { points: Point[]; size: number }) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(withRepeat(withTiming(1, { duration: 5400, easing: Easing.linear }), -1, false));
  }, [progress]);

  if (reduceMotion) return null;
  return SPARKS.map((offset) => <Spark key={offset} points={points} size={size} progress={progress} offset={offset} />);
}

const styles = StyleSheet.create({
  spark: {
    position: 'absolute',
    left: 0,
    top: 0,
    pointerEvents: 'none',
    backgroundColor: '#FFE45C',
    boxShadow: '0 0 10px 3px rgba(255,228,92,0.8)',
  },
});
