import { useRef } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Mood } from '../../features/home/homeState';
import { colors } from '../../lib/colors';
import { useScale } from '../../lib/scale';
import MapBackdrop from './MapBackdrop';
import { DAYS_AHEAD, type MapDay } from './mapDays';
import { pathThrough } from './mapPath';
import MapScenery from './MapScenery';
import PathNode, { nodeSize } from './PathNode';
import PathSparks from './PathSparks';
import TodayPulse from './TodayPulse';
import Zippy from './Zippy';

const ROW = 88;
const TOP = 120;
const SWING = 0.28;
const TAIL_RIGHT = 36;
const ZIPPY = { width: 86, height: 120 };

type Props = { days: MapDay[]; mood: Mood; line: string; onZippy(): void; onDay(day: MapDay): void };

/** The flat map, for phones that cannot draw the 3D track. */
export default function DrawnMap({ days, mood, line, onZippy, onDay }: Props) {
  const { width } = useWindowDimensions();
  const s = useScale();
  const row = s(ROW);
  const top = s(TOP);
  const zippy = { width: s(ZIPPY.width), height: s(ZIPPY.height) };
  const scroll = useRef<ScrollView>(null);

  // Newest first. Today sits in the centre, tomorrow to its left, so Zippy has the right side free.
  const nodes = [...days].reverse().map((day, i) => ({
    ...day,
    x: width / 2 - Math.sin((i * Math.PI) / 2) * width * SWING,
    y: top + i * row,
  }));
  const todayPoint = nodes[DAYS_AHEAD];
  const zippyLeft = todayPoint.x + s(40);
  // The side of the path that is free. Tomorrow's row is left out: the speech bubble sits there.
  const scenery = nodes
    .map(({ x, y }, i) => ({ i, x: i === DAYS_AHEAD || x > width / 2 + 1 ? width * 0.17 : width * 0.83, y }))
    .filter(({ i }) => i !== DAYS_AHEAD - 1 && (i <= DAYS_AHEAD || i % 2 === 1));
  const height = top + nodes.length * row;

  return (
    <View style={styles.map}>
    <MapBackdrop />
    <ScrollView
      ref={scroll}
      style={styles.map}
      contentContainerStyle={{ height }}
      showsVerticalScrollIndicator={false}
      onLayout={(e) =>
        scroll.current?.scrollTo({ y: Math.max(0, todayPoint.y - e.nativeEvent.layout.height * 0.52), animated: false })
      }
    >
      <MapScenery points={scenery} size={s(46)} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path
          d={pathThrough(nodes.slice(0, DAYS_AHEAD + 1))}
          stroke="rgba(255,255,255,0.6)"
          strokeWidth={5}
          strokeDasharray="2 14"
          strokeLinecap="round"
          fill="none"
        />
        <Path d={pathThrough(nodes.slice(DAYS_AHEAD))} stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" />
      </Svg>

      <PathSparks points={nodes.slice(DAYS_AHEAD, DAYS_AHEAD + 4).reverse()} size={s(9)} />

      {nodes.map(({ x, y, ...day }, i) => {
        const radius = s(nodeSize(day.status)) / 2;
        return (
          <Animated.View
            key={day.date}
            entering={ZoomIn.delay(Math.min(i, 8) * 50).springify()}
            style={[styles.node, { left: x - radius, top: y - radius }]}
          >
            {day.status === 'today' && <TodayPulse size={radius * 2} />}
            <PathNode day={day} onPress={() => onDay(day)} />
          </Animated.View>
        );
      })}

      <View style={[styles.node, { left: zippyLeft, top: todayPoint.y - zippy.height / 2 }]}>
        <Zippy
          mood={mood}
          celebrate={todayPoint.status === 'todayDone'}
          width={zippy.width}
          height={zippy.height}
          onPress={onZippy}
        />
      </View>
      <View
        style={[
          styles.bubble,
          {
            bottom: height - todayPoint.y + zippy.height / 2 + 2,
            right: width - zippyLeft - zippy.width / 2 - TAIL_RIGHT - 8,
            maxWidth: width * 0.52,
          },
        ]}
      >
        <Text style={[styles.says, { fontSize: s(14), lineHeight: s(18) }]}>{line}</Text>
        <View style={styles.tail} />
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
  node: { position: 'absolute' },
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
});
