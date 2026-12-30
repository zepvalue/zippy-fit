import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import type { Mood } from '../../features/zippy/lines';

type Clip = Mood | 'celebrating' | 'waving';

const CLIPS: Record<Clip, number> = {
  happy: require('../../assets/mascot/zippy_happy.webp'),
  worried: require('../../assets/mascot/zippy_worried.webp'),
  sleepy: require('../../assets/mascot/zippy_sleepy.webp'),
  sad: require('../../assets/mascot/zippy_sad.webp'),
  proud: require('../../assets/mascot/zippy_proud.webp'),
  cheering: require('../../assets/mascot/zippy_cheering.webp'),
  frozen: require('../../assets/mascot/zippy_frozen.webp'),
  celebrating: require('../../assets/mascot/zippy_celebrate.webp'),
  waving: require('../../assets/mascot/zippy_tap.webp'),
};

// How long each clip takes to play once.
export const CELEBRATE_MS = 3042;
export const WAVE_MS = 2042;

/** Width of the pictures for a height of 1, and where Zippy is inside them. */
export const ZIPPY_SHAPE = { width: 228 / 384, head: 0.15, feet: 0.98 };

/** `cheers` counts the things to celebrate today. Zippy celebrates each time it grows. */
type Props = { mood: Mood; cheers?: number; width: number; height: number; onPress?(): void };

export default function Zippy({ mood, cheers = 0, width, height, onPress }: Props) {
  const [once, setOnce] = useState<{ clip: 'celebrating' | 'waving'; id: number } | null>(null);
  const [lastCheers, setLastCheers] = useState(cheers);
  const play = (clip: 'celebrating' | 'waving') => setOnce((last) => ({ clip, id: (last?.id ?? 0) + 1 }));

  if (cheers !== lastCheers) {
    setLastCheers(cheers);
    if (cheers > lastCheers) play('celebrating');
  }

  useEffect(() => {
    if (!once) return;
    const timer = setTimeout(() => setOnce(null), once.clip === 'celebrating' ? CELEBRATE_MS : WAVE_MS);
    return () => clearTimeout(timer);
  }, [once]);

  const tap = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (once?.clip !== 'celebrating') play('waving');
    onPress?.();
  };

  const clip = once?.clip ?? mood;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Zippy" accessibilityValue={{ text: clip }} onPress={tap}>
      <Image
        key={once ? once.id : mood}
        source={CLIPS[clip]}
        accessible={false}
        contentFit="contain"
        style={{ width, height }}
      />
    </Pressable>
  );
}
