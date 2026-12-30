import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Zippy, { ZIPPY_SHAPE } from '../../components/game/Zippy';
import { MediaThumb } from '../../features/extra/media/MediaThumb';
import { shareFiles } from '../../features/extra/media/share';
import { useSelection } from '../../features/extra/media/useSelection';
import { useMedia } from '../../features/extra/storage/MediaProvider';

const COLUMNS = 3;
const GAP = 2;
const ZIPPY_HEIGHT = 160;

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function GalleryScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const size = (width - GAP * (COLUMNS - 1)) / COLUMNS;
  const { items, remove, getShareUri, durationOf, refresh } = useMedia();
  const selection = useSelection();
  const { retain } = selection;

  useEffect(() => {
    retain(items.map((i) => i.id));
  }, [items, retain]);

  const ids = [...selection.selected];

  const onShare = async () => {
    try {
      await shareFiles(await Promise.all(ids.map((id) => getShareUri(id))));
    } catch (e) {
      Alert.alert('Share failed', errorMessage(e));
    }
  };

  const onDelete = () => {
    const n = ids.length;
    Alert.alert(
      n === 1 ? 'Delete 1 item?' : `Delete ${n} items?`,
      'This permanently deletes them from the Zippy Fit folder. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await remove(ids);
              selection.clear();
            } catch (e) {
              Alert.alert('Delete failed', errorMessage(e));
              await refresh();
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        {selection.active ? (
          <>
            <Pressable onPress={selection.clear} hitSlop={10}>
              <Text style={styles.action}>Cancel</Text>
            </Pressable>
            <Text style={styles.title}>{ids.length} selected</Text>
            <View style={styles.actions}>
              <Pressable accessibilityLabel="Share selected" onPress={onShare} hitSlop={10}>
                <Ionicons name="share-outline" size={24} color="#fff" />
              </Pressable>
              <Pressable accessibilityLabel="Delete selected" onPress={onDelete} hitSlop={10}>
                <Ionicons name="trash-outline" size={24} color="#ff453a" />
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Back to camera" onPress={() => router.back()} hitSlop={12}>
              <Ionicons name="chevron-back" size={26} color="#fff" />
            </Pressable>
            <Text style={styles.title}>Extra</Text>
            <View style={styles.spacer} />
          </>
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        numColumns={COLUMNS}
        columnWrapperStyle={{ gap: GAP }}
        contentContainerStyle={{ gap: GAP }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Zippy mood="happy" width={ZIPPY_HEIGHT * ZIPPY_SHAPE.width} height={ZIPPY_HEIGHT} />
            <Text style={styles.emptyText}>No shots yet</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isSelected = selection.selected.has(item.id);
          return (
            <Pressable
              onPress={() =>
                selection.active
                  ? selection.toggle(item.id)
                  : router.push({ pathname: '/extra/viewer', params: { id: item.id } })
              }
              onLongPress={() => selection.start(item.id)}
            >
              <MediaThumb item={item} duration={durationOf(item.id)} style={{ width: size, height: size }} />
              {selection.active && (
                <View style={[styles.check, isSelected && styles.checkOn]}>
                  {isSelected && <Ionicons name="checkmark" size={14} color="#000" />}
                </View>
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  header: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  title: { color: '#fff', fontSize: 18, fontWeight: '700', flexShrink: 1 },
  spacer: { width: 26 },
  action: { color: '#fff', fontSize: 16 },
  actions: { flexDirection: 'row', gap: 22 },
  empty: { alignItems: 'center', marginTop: 60, gap: 12 },
  emptyText: { color: '#777', textAlign: 'center', fontSize: 16 },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: '#ffd60a', borderColor: '#ffd60a' },
});
