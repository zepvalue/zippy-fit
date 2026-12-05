import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';

/** Flash + vibration when a photo is captured; a lighter vibration when a video starts or stops. */
export function useCaptureFeedback() {
  const [flashKey, setFlashKey] = useState(0);

  const photoCaptured = useCallback(() => {
    setFlashKey((k) => k + 1);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  }, []);

  const recordingToggled = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }, []);

  return { flashKey, photoCaptured, recordingToggled };
}
