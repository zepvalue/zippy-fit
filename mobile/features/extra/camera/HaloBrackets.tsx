import { StyleSheet, View, type ViewStyle } from 'react-native';

const ARM = 30;
const CORE = 2;
const GLOW = 7;

type Corner = 'tl' | 'tr' | 'bl' | 'br';

function cornerStyle(corner: Corner, width: number, radius: number): ViewStyle {
  const top = corner[0] === 't';
  const left = corner[1] === 'l';
  return {
    position: 'absolute',
    width: ARM,
    height: ARM,
    ...(top ? { top: 0, borderTopWidth: width } : { bottom: 0, borderBottomWidth: width }),
    ...(left ? { left: 0, borderLeftWidth: width } : { right: 0, borderRightWidth: width }),
    ...(top && left && { borderTopLeftRadius: radius }),
    ...(top && !left && { borderTopRightRadius: radius }),
    ...(!top && left && { borderBottomLeftRadius: radius }),
    ...(!top && !left && { borderBottomRightRadius: radius }),
  };
}

/**
 * Corner brackets drawn on the preview window's own edge (same corner radius), a thin core line with a
 * soft glow fading into the picture — a halo rather than a hard frame.
 */
export function HaloBrackets({ color, radius }: { color: string; radius: number }) {
  return (
    <View testID="halo-brackets" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Flat siblings (no wrapper): each piece must be positioned against the window itself. */}
      {(['tl', 'tr', 'bl', 'br'] as const).flatMap((corner) => [
        <View
          key={`${corner}-glow`}
          testID={`halo-${corner}-glow`}
          style={[cornerStyle(corner, GLOW, radius), { borderColor: color, opacity: 0.18 }]}
        />,
        <View key={corner} testID={`halo-${corner}`} style={[cornerStyle(corner, CORE, radius), { borderColor: color, opacity: 0.9 }]} />,
      ])}
    </View>
  );
}
