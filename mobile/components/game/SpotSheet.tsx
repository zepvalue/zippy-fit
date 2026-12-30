import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../lib/colors';
import { BigButton } from '../ui/BigButton';
import Zippy, { ZIPPY_SHAPE } from './Zippy';

const ZIPPY_HEIGHT = 120;

export default function SpotSheet({ onAsk, onClose }: { onAsk(): void; onClose(): void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <Zippy mood="happy" width={ZIPPY_HEIGHT * ZIPPY_SHAPE.width} height={ZIPPY_HEIGHT} />
          <Text accessibilityRole="header" style={styles.title}>Can&apos;t train today?</Text>
          <Text style={styles.body}>Your partner can train for both of you. You get one spot every 7 days.</Text>
          <BigButton icon="lifebuoy" title="Ask for a spot" onPress={onAsk} />
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancel}>
            <Text style={styles.cancelText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  title: { fontSize: 21, fontWeight: '900', color: colors.ink, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 21, color: colors.muted, textAlign: 'center', marginTop: 10, marginBottom: 16 },
  cancel: { minHeight: 44, paddingHorizontal: 24, justifyContent: 'center' },
  cancelText: { fontSize: 15, fontWeight: '700', color: colors.link },
});
