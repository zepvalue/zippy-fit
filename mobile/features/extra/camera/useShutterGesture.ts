import { useCallback, useEffect, useRef } from 'react';

/** How long the shutter must be held before it starts a video instead of taking a photo. */
export const HOLD_TO_RECORD_MS = 300;

/** Tap for a photo; hold to record, release to stop. A tap while recording also stops. */
export function useShutterGesture({
  recording,
  onPhoto,
  onStartRecording,
  onStopRecording,
}: {
  recording: boolean;
  onPhoto(): void;
  onStartRecording(): void;
  onStopRecording(): void;
}) {
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedByHold = useRef(false);

  const clearHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  useEffect(() => clearHold, []);

  const onPressIn = useCallback(() => {
    if (recording) return;
    startedByHold.current = false;
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      startedByHold.current = true;
      onStartRecording();
    }, HOLD_TO_RECORD_MS);
  }, [recording, onStartRecording]);

  const onPressOut = useCallback(() => {
    if (holdTimer.current) {
      clearHold();
      onPhoto(); // released before the hold threshold: a tap
      return;
    }
    if (recording || startedByHold.current) {
      startedByHold.current = false;
      onStopRecording();
    }
  }, [recording, onPhoto, onStopRecording]);

  return { onPressIn, onPressOut };
}
