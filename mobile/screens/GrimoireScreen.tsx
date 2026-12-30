import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../convex/_generated/api';
import { colors } from '../lib/colors';

export default function GrimoireScreen() {
  const insets = useSafeAreaInsets();
  const facts = useQuery(api.grimoire.get);
  return (
    <View style={[styles.page, { paddingTop: insets.top + 12 }]}>
      <Text accessibilityRole="header" style={styles.title}>Grimoire</Text>
      {facts && (
        <FlatList
          data={facts}
          keyExtractor={(fact) => fact.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <MaterialCommunityIcons name="book-open-page-variant" size={22} color="#B45309" />
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardBody}>{item.text}</Text>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Image
                source={require('../assets/mascot/zippy_happy.webp')}
                accessible={false}
                contentFit="contain"
                style={styles.zippy}
              />
              <Text style={styles.emptyText}>Finish a challenge to open your first scroll.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF8E7' },
  title: { fontSize: 24, fontWeight: '900', color: colors.ink, paddingHorizontal: 20, paddingBottom: 12 },
  list: { paddingHorizontal: 20, paddingBottom: 24, gap: 10 },
  card: { flexDirection: 'row', gap: 14, backgroundColor: '#fff', borderRadius: 16, padding: 14 },
  cardText: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  cardBody: { fontSize: 14, lineHeight: 20, color: colors.muted },
  empty: { alignItems: 'center', paddingTop: 40, gap: 16 },
  zippy: { width: 115, height: 158 },
  emptyText: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.ink, textAlign: 'center' },
});
