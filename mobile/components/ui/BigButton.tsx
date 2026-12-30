import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../lib/colors';
import { useScale } from '../../lib/scale';

type Props = { icon: ComponentProps<typeof MaterialCommunityIcons>['name']; title: string };

export function BigButton({ icon, title, onPress }: Props & { onPress(): void }) {
  const s = useScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.base, styles.button, { minHeight: s(52) }, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={s(20)} color="#fff" />
      <Text style={[styles.text, { fontSize: s(17), color: '#fff' }]}>{title}</Text>
    </Pressable>
  );
}

export function DoneBadge({ icon, title }: Props) {
  const s = useScale();
  return (
    <View style={[styles.base, styles.done, { minHeight: s(52) }]}>
      <MaterialCommunityIcons name={icon} size={s(20)} color={colors.doneInk} />
      <Text style={[styles.text, { fontSize: s(17), color: colors.doneInk }]}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
    borderRadius: 999,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  button: { backgroundColor: colors.green },
  done: { backgroundColor: colors.doneFill },
  pressed: { transform: [{ scale: 0.97 }] },
  text: { fontWeight: '800' },
});
