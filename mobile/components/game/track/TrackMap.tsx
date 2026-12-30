import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { Mood } from '../../../features/home/homeState';
import { colors } from '../../../lib/colors';
import { useScale } from '../../../lib/scale';
import { DAYS_AHEAD, dayLabel, type DayStatus, type MapDay } from '../mapDays';
import Zippy from '../Zippy';
import type { DayLook, TrackDay } from './trackMesh';
import { DAY_LENGTH, cameraAt, dayZ, project, trackPoint, visibleDays, type Camera, type Screen } from './trackPath';
import TrackView from './TrackView';
import { createTraveller } from './travel';

const LOOKS: Record<DayStatus, DayLook> = {
  empty: 'missed',
  next: 'ahead',
  today: 'today',
  todayDone: 'today',
  trained: 'one',
  complete: 'both',
};

const DAYS_PER_SCREEN = 5.1;
const FAR_FROM_TODAY = 2;
const TARGET = { width: 96, height: 56 };
const TAIL_RIGHT = 36;
const LEAP = 60;

// Zippy stands on the right of the track, just before the arch.
const STAND = { across: 0.8, back: 3.3, tall: 2.35 };
const BODY = 0.71;
// Where Zippy's head and feet are in each picture, as a part of its size.
const POSE: Record<Mood, { head: number; feet: number; middle: number }> = {
  happy: { head: 0.09, feet: 0.84, middle: 0.48 },
  worried: { head: 0.13, feet: 0.85, middle: 0.46 },
  sleepy: { head: 0.08, feet: 0.9, middle: 0.66 },
};

function zippyBox(camera: Camera, todayZ: number, size: Screen) {
  const z = todayZ - STAND.back;
  const feet = project(camera, trackPoint(STAND.across, z), size);
  const head = project(camera, trackPoint(STAND.across, z, STAND.tall), size);
  const height = (feet.y - head.y) / BODY;
  return { x: feet.x, feetY: feet.y, height, ahead: feet.distance > 1 };
}

type Props = {
  today: string;
  days: MapDay[];
  todayDone: boolean;
  partnerDone: boolean;
  mood: Mood;
  line: string;
  onZippy(): void;
  onDay(day: MapDay): void;
  onFail(): void;
};

export default function TrackMap({ today, days, todayDone, partnerDone, mood, line, onZippy, onDay, onFail }: Props) {
  const s = useScale();
  const [size, setSize] = useState<Screen>(useWindowDimensions());
  const focused = useIsFocused();
  const active = useAppActive();
  const still = useReducedMotion();
  const todayZ = dayZ(today);
  const [stop, setStop] = useState(0);
  const limits = useMemo(() => ({ first: days[0].day, last: DAYS_AHEAD }), [days]);
  const [traveller] = useState(() => createTraveller(todayDone));

  const trackDays = useMemo<TrackDay[]>(
    () => days.map(({ day, number, status }) => ({ day, number, look: LOOKS[status] })),
    [days],
  );
  const home = useMemo(() => zippyBox(cameraAt(todayZ, size), todayZ, size), [todayZ, size]);
  const zippy = { width: home.height / 2, height: home.height };
  const pose = POSE[mood];

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const leap = useSharedValue(0);

  const wasDone = useRef(todayDone);
  useEffect(() => {
    if (todayDone && !wasDone.current && !still) {
      leap.set(withDelay(150, withSequence(withTiming(1, { duration: 260 }), withSpring(0, { damping: 8, stiffness: 160 }))));
    }
    wasDone.current = todayDone;
  }, [todayDone, still, leap]);

  const onFrame = useCallback(
    (step: number) => {
      const { day, seconds, tape, calm } = traveller.advance(step, { still, trained: todayDone });
      const z = todayZ + day * DAY_LENGTH;
      const sway = Math.sin(seconds / 2.6) * 0.35;
      const box = zippyBox(cameraAt(z, size, sway), todayZ, size);
      x.set(box.x - home.x);
      y.set(box.feetY - home.feetY);
      scale.set(box.ahead ? box.height / home.height : 0);
      return { z, sway, seconds, tape, calm };
    },
    [traveller, todayZ, size, home, still, todayDone, x, y, scale],
  );

  const travelTo = (day: number) => setStop(traveller.travelTo(day, limits));

  const daysPerPoint = DAYS_PER_SCREEN / size.height;
  const pan = Gesture.Pan()
    .withTestId('drag')
    .runOnJS(true)
    .activeOffsetY([-8, 8])
    .onStart(() => traveller.startDrag())
    .onUpdate((e) => traveller.drag(e.translationY * daysPerPoint, limits))
    .onEnd((e) => setStop(traveller.release(e.velocityY * daysPerPoint, limits)));

  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));
  const jump = useAnimatedStyle(() => ({ transform: [{ translateY: leap.get() * -LEAP }] }));
  const bubbleFollow = useAnimatedStyle(() => ({
    opacity: scale.get() > 0.85 ? 1 : 0,
    transform: [{ translateX: x.get() }, { translateY: y.get() - leap.get() * LEAP }],
  }));

  const seen = visibleDays(todayZ, stop, size);
  const nearToday = Math.abs(stop) < FAR_FROM_TODAY;

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.map} onLayout={(e) => setSize(e.nativeEvent.layout)}>
        <TrackView
          days={trackDays}
          todayZ={todayZ}
          arch={{ mine: todayDone, partner: partnerDone }}
          size={size}
          running={focused && active}
          onFrame={onFrame}
          onFail={onFail}
        />
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Track"
          accessibilityActions={[{ name: 'increment', label: 'Later day' }, { name: 'decrement', label: 'Earlier day' }]}
          onAccessibilityAction={(e) =>
            travelTo(stop + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
          }
          style={StyleSheet.absoluteFill}
        />

        {days.map((day) => {
          const place = seen.find((p) => p.day === day.day);
          if (!place) return null;
          return (
            <Pressable
              key={day.date}
              accessibilityRole="button"
              accessibilityLabel={dayLabel(day)}
              onPress={() => {
                void Haptics.selectionAsync();
                onDay(day);
              }}
              style={[styles.target, { left: place.x - TARGET.width / 2, top: place.y - TARGET.height / 2 }]}
            />
          );
        })}

        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.zippy,
            zippy,
            {
              left: home.x - zippy.width / 2,
              top: home.feetY - zippy.height * pose.feet,
              transformOrigin: [zippy.width / 2, zippy.height * pose.feet, 0],
            },
            follow,
          ]}
        >
          <View
            style={[
              styles.shadow,
              {
                top: zippy.height * (pose.feet - 0.02),
                left: zippy.width * (pose.middle - 0.2),
                width: zippy.width * 0.4,
                height: zippy.height * 0.022,
              },
            ]}
          />
          <Animated.View style={jump}>
            <Zippy mood={mood} width={zippy.width} height={zippy.height} style={null} onPress={onZippy} />
          </Animated.View>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.bubble,
            {
              bottom: size.height - home.feetY + zippy.height * (pose.feet - pose.head) + 8,
              right: size.width - home.x - TAIL_RIGHT - 8,
              maxWidth: size.width * 0.52,
            },
            bubbleFollow,
          ]}
        >
          <Text style={[styles.says, { fontSize: s(14), lineHeight: s(18) }]}>{line}</Text>
          <View style={styles.tail} />
        </Animated.View>

        {!nearToday && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to today"
            onPress={() => travelTo(0)}
            style={styles.back}
          >
            <MaterialCommunityIcons name={stop < 0 ? 'arrow-up' : 'arrow-down'} size={18} color={colors.accent} />
            <Text style={styles.backText}>Today</Text>
          </Pressable>
        )}
      </View>
    </GestureDetector>
  );
}

/** Drawing while the app is in the background makes iOS close it. */
function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => listener.remove();
  }, []);
  return active;
}

const styles = StyleSheet.create({
  map: { flex: 1, overflow: 'hidden', backgroundColor: '#FF9A3D' },
  target: { position: 'absolute', ...TARGET },
  zippy: { position: 'absolute' },
  shadow: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: 'rgba(90,20,0,0.35)',
    boxShadow: '0 0 7px 5px rgba(90,20,0,0.35)',
  },
  bubble: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  says: { fontWeight: '800', color: colors.ink, textAlign: 'center' },
  tail: {
    position: 'absolute',
    bottom: -7,
    right: TAIL_RIGHT,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#fff',
  },
  back: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: '#fff',
  },
  backText: { fontSize: 15, fontWeight: '800', color: colors.accent },
});
