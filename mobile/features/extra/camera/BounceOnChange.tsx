import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

/** Bounces its content when `trigger` changes (e.g. a new shot was saved), but not on first show. */
export function BounceOnChange({
  trigger,
  style,
  testID,
  children,
}: {
  trigger: string | undefined;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children: ReactNode;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const previous = useRef(trigger);

  useEffect(() => {
    const before = previous.current;
    previous.current = trigger;
    if (!trigger || !before || before === trigger) return;
    scale.setValue(1.25);
    Animated.timing(scale, { toValue: 1, duration: 300, easing: Easing.out(Easing.back(3)), useNativeDriver: false }).start();
  }, [trigger, scale]);

  return (
    <Animated.View testID={testID} style={[style, { transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}
