import { useEffect, type ReactNode } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** A heartbeat: two quick beats, then a rest. */
export default function Beat({ children }: { children: ReactNode }) {
  const scale = useSharedValue(1);

  useEffect(() => {
    scale.set(
      withRepeat(
        withSequence(
          withDelay(900, withTiming(1.18, { duration: 130 })),
          withTiming(1, { duration: 130 }),
          withTiming(1.12, { duration: 130 }),
          withTiming(1, { duration: 220 }),
        ),
        -1,
      ),
    );
  }, [scale]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
