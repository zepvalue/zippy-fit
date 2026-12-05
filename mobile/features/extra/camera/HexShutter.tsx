import { Pressable } from 'react-native';
import Svg, { Polygon, Rect } from 'react-native-svg';
import { VISOR_RED } from './visor';

const SIZE = 80;
const C = SIZE / 2;

/** Points of a pointy-top hexagon of radius r centred in the button. */
function hex(r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    return `${(C + r * Math.cos(angle)).toFixed(1)},${(C + r * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
}

const OUTER = 36;
const INNER = 27;
const PERIMETER = 6 * OUTER;

/** Hexagon shutter: tap for a photo, hold for a video. While recording, the outline fills red. */
export function HexShutter({
  accent,
  recording,
  progress,
  onPressIn,
  onPressOut,
}: {
  accent: string;
  recording: boolean;
  /** 0–1: how far the recording ring has filled. */
  progress: number;
  onPressIn(): void;
  onPressOut(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={recording ? 'Stop recording' : 'Shutter: tap for a photo, hold for a video'}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={10}
    >
      <Svg width={SIZE} height={SIZE}>
        {recording ? (
          <>
            <Polygon points={hex(OUTER)} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={3} strokeLinejoin="round" />
            <Polygon
              points={hex(OUTER)}
              fill="none"
              stroke={VISOR_RED}
              strokeWidth={3}
              strokeLinejoin="round"
              strokeDasharray={`${(progress * PERIMETER).toFixed(1)} ${PERIMETER}`}
            />
            <Rect x={C - 10} y={C - 10} width={20} height={20} rx={4} fill={VISOR_RED} />
          </>
        ) : (
          <>
            <Polygon points={hex(OUTER)} fill="none" stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
            <Polygon points={hex(INNER)} fill={accent} fillOpacity={0.22} stroke={accent} strokeWidth={1} strokeLinejoin="round" />
          </>
        )}
      </Svg>
    </Pressable>
  );
}
