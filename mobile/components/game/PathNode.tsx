import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useScale } from '../../lib/scale';
import { dayLabel, type DayStatus, type MapDay } from './mapDays';

const LOOKS = {
  empty: { size: 44, face: '#FFE3C2', shadow: '#E0A878', icon: null },
  next: { size: 44, face: '#FFB970', shadow: '#D9822F', icon: null },
  today: { size: 66, face: '#FF9600', shadow: '#C77400', icon: null },
  todayDone: { size: 66, face: '#58CC02', shadow: '#58A700', icon: 'check-bold' },
  trained: { size: 44, face: '#FFC800', shadow: '#D1A000', icon: 'check-bold' },
  complete: { size: 44, face: '#EF4444', shadow: '#B91C1C', icon: 'fire' },
} as const;

export const nodeSize = (status: DayStatus) => LOOKS[status].size;

export default function PathNode({ day, onPress }: { day: MapDay; onPress(): void }) {
  const s = useScale();
  const { number, status } = day;
  const { face, shadow, icon } = LOOKS[status];
  const size = s(LOOKS[status].size);
  const depth = s(4);
  const round = { width: size, height: size, borderRadius: size / 2 };
  const isToday = status === 'today';
  const scale = useSharedValue(1);
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const press = () => {
    void Haptics.selectionAsync();
    scale.set(withSequence(withTiming(0.86, { duration: 80 }), withSpring(1, { damping: 6, stiffness: 260 })));
    onPress();
  };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={dayLabel(day)} hitSlop={6} onPress={press}>
      <Animated.View style={[{ width: size, height: size + depth }, bounce]}>
        <View style={[styles.shadow, round, { top: depth, backgroundColor: shadow }]} />
        <View style={[styles.face, round, { backgroundColor: face }]}>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={size / 2} color={status === 'trained' ? '#3B1D00' : '#fff'} />
          ) : (
            <Text style={{ fontSize: s(isToday ? 22 : 15), fontWeight: '800', color: isToday ? '#3B1D00' : '#7C2D12' }}>{number}</Text>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute' },
  face: { alignItems: 'center', justifyContent: 'center' },
});
