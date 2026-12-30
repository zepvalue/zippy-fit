import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../lib/colors';
import { useScale } from '../../lib/scale';
import { BigButton } from '../ui/BigButton';
import Confetti from './Confetti';
import Zippy, { ZIPPY_SHAPE } from './Zippy';

const ZIPPY_HEIGHT = 300;

type Props = { days: number; says: string; onDone(): void };

export default function MilestoneMoment({ days, says, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const s = useScale();
  const height = s(ZIPPY_HEIGHT);
  return (
    <Modal animationType="fade" statusBarTranslucent onRequestClose={onDone}>
      <View style={[styles.page, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.middle}>
          <Zippy mood="proud" width={height * ZIPPY_SHAPE.width} height={height} />
          <View style={styles.row}>
            <MaterialCommunityIcons name="fire" size={s(40)} color={colors.accent} />
            <Text accessibilityRole="header" style={[styles.title, { fontSize: s(34) }]}>
              {days} day streak
            </Text>
          </View>
          <Text style={[styles.says, { fontSize: s(18) }]}>{says}</Text>
        </View>
        <BigButton icon="arrow-right-bold" title="Keep going" onPress={onDone} />
        <Confetti />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 24, alignItems: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  title: { fontWeight: '900', color: colors.ink },
  says: { fontWeight: '700', color: colors.muted, textAlign: 'center', marginTop: 8 },
});
