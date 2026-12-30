import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors } from '../../lib/colors';
import { useScale } from '../../lib/scale';

const COMPLETE_AT = 0.7;
const HAPTIC_STEPS = 6;
const LABEL = 'Slide when done';

const tick = () => void Haptics.selectionAsync();

export default function SlideToComplete({ busy, onComplete }: { busy: boolean; onComplete(): void }) {
  const s = useScale();
  const thumb = s(44);
  const padding = s(4);
  const x = useSharedValue(0);
  const range = useSharedValue(0);
  const step = useSharedValue(0);

  useEffect(() => {
    if (!busy) x.set(withSpring(0, { damping: 20, stiffness: 200 }));
  }, [busy, x]);

  const complete = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  };

  const pan = Gesture.Pan()
    .withTestId('slide-to-complete')
    .enabled(!busy)
    .activeOffsetX(4)
    .onUpdate((e) => {
      const next = Math.min(Math.max(e.translationX, 0), range.get());
      x.set(next);
      const nextStep = range.get() > 0 ? Math.floor((next / range.get()) * HAPTIC_STEPS) : 0;
      if (nextStep !== step.get()) {
        step.set(nextStep);
        scheduleOnRN(tick);
      }
    })
    .onEnd(() => {
      step.set(0);
      if (range.get() > 0 && x.get() >= range.get() * COMPLETE_AT) {
        x.set(withTiming(range.get(), { duration: 120 }));
        scheduleOnRN(complete);
      } else {
        x.set(withSpring(0, { damping: 20, stiffness: 200 }));
      }
    });

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: range.get() > 0 ? 1 - Math.min(x.get() / (range.get() * COMPLETE_AT), 1) : 1,
  }));

  return (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={LABEL}
        accessibilityState={{ busy }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => {
          if (!busy) complete();
        }}
        onLayout={(e) => range.set(e.nativeEvent.layout.width - thumb - padding * 2)}
        style={[styles.track, { height: thumb + padding * 2, padding }]}
      >
        <Animated.View style={[styles.label, { left: thumb + padding, right: padding * 4 }, labelStyle]}>
          <Text style={[styles.text, { fontSize: s(17) }]}>{LABEL}</Text>
        </Animated.View>
        <Animated.View style={[styles.thumb, { width: thumb, height: thumb }, thumbStyle]}>
          <MaterialCommunityIcons name="arrow-right-bold" size={s(24)} color={colors.green} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    borderRadius: 999,
    backgroundColor: colors.green,
    justifyContent: 'center',
  },
  label: { position: 'absolute', alignItems: 'center' },
  text: { color: '#fff', fontWeight: '800' },
  thumb: {
    borderRadius: 999,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
