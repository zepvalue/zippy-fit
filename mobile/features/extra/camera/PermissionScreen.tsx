import { Pressable, StyleSheet, Text, View } from 'react-native';

export function PermissionScreen({ onRequest, onOpenSettings }: { onRequest(): void; onOpenSettings(): void }) {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>Zippy Fit needs camera access</Text>
      <Text style={styles.body}>Photos and videos are saved only to your Zippy Fit folder, never your camera roll.</Text>
      <Pressable accessibilityRole="button" onPress={onRequest} style={styles.button}>
        <Text style={styles.buttonText}>Allow camera</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onOpenSettings} style={styles.secondary}>
        <Text style={styles.secondaryText}>Open Settings</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', padding: 24, justifyContent: 'center', gap: 16 },
  title: { color: '#fff', fontSize: 22, fontWeight: '700' },
  body: { color: '#ccc', fontSize: 16 },
  button: { backgroundColor: '#fff', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: '#000', fontSize: 17, fontWeight: '600' },
  secondary: { paddingVertical: 12, alignItems: 'center' },
  secondaryText: { color: '#fff', fontSize: 16 },
});
