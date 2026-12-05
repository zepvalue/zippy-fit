import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { FlashSetting } from './capture';
import { flashLabel, formatTimecode, VISOR_AMBER, VISOR_RED } from './visor';

export const MONO = 'JetBrainsMono_500Medium';
export const MONO_BOLD = 'JetBrainsMono_700Bold';
export const DISPLAY = 'Orbitron_700Bold';
const SIDE_WIDTH = 86;

/** Pro-camera readout above the preview: IMG / VID, flash, exit, and the title (or REC timecode). */
export function VisorTopBar(props: {
  title: string;
  accent: string;
  photos: number;
  videos: number;
  held: number;
  recording: boolean;
  elapsed: number;
  flash: FlashSetting;
  onFlash(): void;
  onHeld(): void;
  onExit(): void;
}) {
  const { title, accent, recording } = props;
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <View style={styles.side}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Flash ${props.flash}`} onPress={props.onFlash} hitSlop={10}>
            <Text style={styles.textButton}>{flashLabel(props.flash)}</Text>
          </Pressable>
        </View>
        <View
          testID="visor-stats"
          accessible
          accessibilityLabel={`${props.photos} photos, ${props.videos} videos`}
          style={[styles.stats, recording && styles.dimmed]}
        >
          <Stat label="IMG" value={props.photos} />
          <Stat label="VID" value={props.videos} />
        </View>
        <View style={[styles.side, styles.sideRight]}>
          {props.held > 0 && (
            <Pressable accessibilityRole="button" onPress={props.onHeld} hitSlop={10}>
              <Text style={[styles.textButton, { color: VISOR_AMBER, borderColor: VISOR_AMBER }]}>{`HELD ${props.held}`}</Text>
            </Pressable>
          )}
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.side}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close camera"
            disabled={recording}
            onPress={props.onExit}
            hitSlop={10}
          >
            <Text style={[styles.textButton, recording && styles.dimmed]}>EXIT</Text>
          </Pressable>
        </View>
        {recording ? (
          <Text style={styles.rec}>{`● REC ${formatTimecode(props.elapsed)}`}</Text>
        ) : (
          <Text style={[styles.title, { color: accent }]} numberOfLines={1}>
            {title}
          </Text>
        )}
        <View style={styles.side} />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{String(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 12, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { width: SIDE_WIDTH, alignItems: 'flex-start' },
  sideRight: { alignItems: 'flex-end' },
  textButton: {
    fontFamily: MONO,
    fontSize: 10,
    letterSpacing: 1,
    color: '#fff',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.45)',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  stats: { flexDirection: 'row', gap: 14 },
  dimmed: { opacity: 0.45 },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  statLabel: { fontFamily: MONO, fontSize: 9, color: 'rgba(255,255,255,0.5)', letterSpacing: 1 },
  statValue: { fontFamily: MONO_BOLD, fontSize: 13, color: '#fff' },
  title: { fontFamily: DISPLAY, fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase' },
  rec: { fontFamily: MONO_BOLD, fontSize: 13, color: VISOR_RED, letterSpacing: 1 },
});
