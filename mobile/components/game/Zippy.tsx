import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Image, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { Mood } from '../../features/home/homeState';

const IMAGES = {
  happy: require('../../assets/animations/happy_zippy_animated.gif'),
  worried: require('../../assets/animations/worried_zippy_animated.gif'),
  sleepy: require('../../assets/animations/sleepy_zippy_animated.gif'),
};

type Props = { mood: Mood; width: number; height: number; style: StyleProp<ViewStyle>; onPress(): void };

export default function Zippy({ mood, width, height, style, onPress }: Props) {
  const breath = useSharedValue(0);
  const hop = useSharedValue(0);

  useEffect(() => {
    breath.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [breath]);

  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateY: hop.get() * -height * 0.18 - breath.get() * 4 },
      { scaleX: 1 - breath.get() * 0.02 },
      { scaleY: 1 + breath.get() * 0.03 },
    ],
  }));

  const jump = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    hop.set(withSequence(withTiming(1, { duration: 160 }), withSpring(0, { damping: 7, stiffness: 220 })));
    onPress();
  };

  return (
    <Animated.View style={[style, motion]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Zippy" onPress={jump}>
        <Image source={IMAGES[mood]} accessible={false} resizeMode="contain" style={{ width, height }} />
      </Pressable>
    </Animated.View>
  );
}
