import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const SHAPES = ['basketball', 'dumbbell', 'shoe-sneaker', 'jump-rope', 'bike', 'kettlebell', 'trophy-variant', 'tennis'] as const;

type Point = { x: number; y: number };

/** Soft sport shapes that float in the empty sides of the path. */
export default function MapScenery({ points, size }: { points: Point[]; size: number }) {
  const float = useSharedValue(0);

  useEffect(() => {
    float.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [float]);

  const up = useAnimatedStyle(() => ({ transform: [{ translateY: float.get() * -8 }] }));
  const down = useAnimatedStyle(() => ({ transform: [{ translateY: float.get() * 8 }] }));

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {points.map(({ x, y }, i) => (
        <Animated.View key={y} style={[styles.shape, { left: x - size / 2, top: y - size / 2 }, i % 2 ? up : down]}>
          <MaterialCommunityIcons
            name={SHAPES[i % SHAPES.length]}
            size={size}
            color="rgba(255,255,255,0.28)"
            style={{ transform: [{ rotate: i % 2 ? '14deg' : '-14deg' }] }}
          />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ shape: { position: 'absolute' } });
