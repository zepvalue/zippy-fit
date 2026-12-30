import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

// Whole numbers of laps, so each ember starts again exactly where the loop ends.
const EMBERS = Array.from({ length: 12 }, (_, i) => ({
  left: ((i * 41 + 7) % 100) / 100,
  start: ((i * 29) % 100) / 100,
  laps: 1 + (i % 2),
  size: 5 + (i % 4) * 2,
}));

function Ember({ ember, progress }: { ember: (typeof EMBERS)[number]; progress: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  const style = useAnimatedStyle(() => {
    const t = (progress.get() * ember.laps + ember.start) % 1;
    return {
      opacity: Math.sin(t * Math.PI) * 0.7,
      transform: [{ translateY: height * (1 - t) }, { translateX: Math.sin(t * Math.PI * 4) * 14 }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.ember,
        { left: ember.left * width, width: ember.size, height: ember.size, borderRadius: ember.size / 2 },
        style,
      ]}
    />
  );
}

/** The orange hills, which move slowly, with warm lights that rise in front of them. */
export default function MapBackdrop() {
  const reduceMotion = useReducedMotion();
  const drift = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => {
    drift.set(withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.quad) }), -1, true));
    rise.set(withRepeat(withTiming(1, { duration: 16000, easing: Easing.linear }), -1, false));
  }, [drift, rise]);

  const hills = useAnimatedStyle(() => ({
    transform: [{ scale: 1.06 + drift.get() * 0.08 }, { translateX: (drift.get() - 0.5) * 16 }],
  }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.backdrop]}
    >
      <Animated.Image
        source={require('../../assets/images/fitness_bg.png')}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, styles.hills, hills]}
      />
      {!reduceMotion && EMBERS.map((ember, i) => <Ember key={i} ember={ember} progress={rise} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { overflow: 'hidden', pointerEvents: 'none' },
  hills: { width: '100%', height: '100%' },
  ember: { position: 'absolute', top: 0, backgroundColor: '#FFF1B8' },
});
