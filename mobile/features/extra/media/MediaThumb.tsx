import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MediaItem } from '../storage/types';
import { formatDuration } from './format';
import { useVideoThumbnail } from './thumbnails';

export function MediaThumb({ item, duration, style }: { item: MediaItem; duration?: number; style?: StyleProp<ViewStyle> }) {
  const videoThumb = useVideoThumbnail(item.kind === 'video' ? item.uri : undefined);
  const source = item.kind === 'photo' ? item.uri : videoThumb;
  return (
    <View style={[styles.box, style]}>
      {source && <Image source={{ uri: source }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={item.id} />}
      {item.kind === 'video' && (
        <View style={styles.badge}>
          <Ionicons name="play" size={10} color="#fff" />
          {duration !== undefined && <Text style={styles.badgeText}>{formatDuration(duration)}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#1a1a1a', overflow: 'hidden' },
  badge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeText: { color: '#fff', fontSize: 11, fontVariant: ['tabular-nums'] },
});
