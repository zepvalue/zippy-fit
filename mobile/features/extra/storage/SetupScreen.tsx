import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMedia } from './MediaProvider';

export function SetupScreen() {
  const { setup, pendingCount } = useMedia();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const choose = async () => {
    setBusy(true);
    setProblem(null);
    try {
      if (!(await setup())) setProblem('No folder selected. Zippy Fit needs a folder to save your shots.');
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Choose where Zippy Fit saves</Text>
      <Text style={styles.body}>
        Tap Choose folder. The picker opens in Documents: tap New folder, name it ZippyFit, then Use this folder. Your
        shots are saved only there — never in Google Photos or your gallery.
      </Text>
      {pendingCount > 0 && (
        <Text style={styles.warn}>
          {pendingCount === 1 ? '1 shot waiting to be saved.' : `${pendingCount} shots waiting to be saved.`}
        </Text>
      )}
      <Pressable accessibilityRole="button" onPress={choose} disabled={busy} style={styles.button}>
        <Text style={styles.buttonText}>{busy ? 'Opening…' : 'Choose folder'}</Text>
      </Pressable>
      {problem && <Text style={styles.warn}>{problem}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', padding: 24, justifyContent: 'center', gap: 16 },
  title: { color: '#fff', fontSize: 24, fontWeight: '700' },
  body: { color: '#ccc', fontSize: 16, lineHeight: 22 },
  warn: { color: '#ffb020', fontSize: 15 },
  button: { backgroundColor: '#fff', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#000', fontSize: 17, fontWeight: '600' },
});
