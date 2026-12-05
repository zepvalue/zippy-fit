import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZoomableImage } from '../../features/extra/media/ZoomableImage';
import { useMedia } from '../../features/extra/storage/MediaProvider';
import type { MediaItem } from '../../features/extra/storage/types';

function VideoPage({ item, active }: { item: MediaItem; active: boolean }) {
  const player = useVideoPlayer(item.uri, (p) => {
    p.loop = false;
  });
  useEffect(() => {
    if (!active) player.pause();
  }, [active, player]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />;
}

export default function Viewer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items } = useMedia();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const initialIndex = Math.max(0, items.findIndex((i) => i.id === id));
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (items.length === 0) router.back();
  }, [items.length]);

  if (items.length === 0) return <View style={styles.root} />;

  return (
    <View style={styles.root}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        scrollEnabled={!zoomed}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        windowSize={3}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index: i }) => (
          <View style={{ width, height }}>
            {item.kind === 'photo' ? (
              <ZoomableImage uri={item.uri} width={width} height={height} onZoomChange={setZoomed} />
            ) : (
              <VideoPage item={item} active={i === index} />
            )}
          </View>
        )}
      />
      <Pressable
        accessibilityLabel="Close"
        onPress={() => router.back()}
        style={[styles.close, { top: insets.top + 8 }]}
        hitSlop={12}
      >
        <Ionicons name="close" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  close: { position: 'absolute', left: 16 },
});
