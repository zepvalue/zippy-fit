import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

/** A quick blink over the viewfinder in the given color each time `trigger` changes. */
export function ShutterFlash({ color, trigger }: { color: string; trigger: number }) {
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (trigger === 0) return;
    opacity.setValue(0.85);
    Animated.timing(opacity, { toValue: 0, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [trigger, opacity]);

  return (
    <Animated.View
      testID="shutter-flash"
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity }]}
    />
  );
}
