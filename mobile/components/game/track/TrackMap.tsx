import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import type { Mood } from '../../../features/zippy/lines';
import { colors } from '../../../lib/colors';
import { useScale } from '../../../lib/scale';
import { DAYS_AHEAD, dayLabel, type DayStatus, type MapDay } from '../mapDays';
import Zippy, { ZIPPY_SHAPE } from '../Zippy';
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

// Zippy stands on the right of the track, just before the arch.
const STAND = { across: 0.8, back: 3.3, tall: 2.35 };
function zippyBox(camera: Camera, todayZ: number, size: Screen) {
  const z = todayZ - STAND.back;
  const feet = project(camera, trackPoint(STAND.across, z), size);
  const head = project(camera, trackPoint(STAND.across, z, STAND.tall), size);
  const height = (feet.y - head.y) / (ZIPPY_SHAPE.feet - ZIPPY_SHAPE.head);
  return { x: feet.x, feetY: feet.y, height, ahead: feet.distance > 1 };
}

type Props = {
  today: string;
  days: MapDay[];
  todayDone: boolean;
  partnerDone: boolean;
  mood: Mood;
  cheers: number;
  line: string;
  onZippy(): void;
  onDay(day: MapDay): void;
  onFail(): void;
};

export default function TrackMap({ today, days, todayDone, partnerDone, mood, cheers, line, onZippy, onDay, onFail }: Props) {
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
  const zippy = { width: home.height * ZIPPY_SHAPE.width, height: home.height };

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);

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
  const bubbleFollow = useAnimatedStyle(() => ({
    opacity: scale.get() > 0.85 ? 1 : 0,
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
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
              top: home.feetY - zippy.height * ZIPPY_SHAPE.feet,
              transformOrigin: [zippy.width / 2, zippy.height * ZIPPY_SHAPE.feet, 0],
            },
            follow,
          ]}
        >
          <View
            style={[
              styles.shadow,
              {
                top: zippy.height * (ZIPPY_SHAPE.feet - 0.02),
                left: zippy.width * 0.29,
                width: zippy.width * 0.4,
                height: zippy.height * 0.022,
              },
            ]}
          />
          <Zippy mood={mood} cheers={cheers} width={zippy.width} height={zippy.height} onPress={onZippy} />
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[
            styles.bubble,
            {
              bottom: size.height - home.feetY + zippy.height * (ZIPPY_SHAPE.feet - ZIPPY_SHAPE.head) + 8,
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
