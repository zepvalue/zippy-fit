import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

const COLORS = ['#FFD84D', '#58CC02', '#FFFFFF', '#3B82F6'];
const PIECES = Array.from({ length: 28 }, (_, i) => ({
  left: ((i * 37) % 100) / 100,
  delay: ((i * 13) % 10) / 30,
  turns: 1 + (i % 3),
  color: COLORS[i % COLORS.length],
}));

function Piece({ piece, progress }: { piece: (typeof PIECES)[number]; progress: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  const style = useAnimatedStyle(() => {
    const t = Math.min(Math.max((progress.get() - piece.delay) / (1 - piece.delay), 0), 1);
    return {
      opacity: t === 0 || t === 1 ? 0 : 1,
      transform: [{ translateY: t * height * 0.8 }, { rotate: `${t * piece.turns * 360}deg` }],
    };
  });
  return <Animated.View style={[styles.piece, { left: piece.left * width, backgroundColor: piece.color }, style]} />;
}

export default function Confetti() {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }));
  }, [progress]);

  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {PIECES.map((piece, i) => <Piece key={i} piece={piece} progress={progress} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: -16, width: 10, height: 14, borderRadius: 3 },
});
