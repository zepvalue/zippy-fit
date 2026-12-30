import { Asset } from 'expo-asset';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useRef, useState } from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import type { Arch, TrackDay } from './trackMesh';
import type { Screen } from './trackPath';
import { createTrackRenderer, type TrackRenderer } from './trackRenderer';

const LONGEST_STEP = 0.05;
// When only the flags move, half the pictures look the same and use less battery.
const CALM_STEP = 0.03;

/** `tape` goes from 0 (whole) to 1 (gone). */
export type Frame = { z: number; sway: number; seconds: number; tape: number; calm: boolean };

type Props = {
  days: TrackDay[];
  todayZ: number;
  arch: Arch;
  size: Screen;
  running: boolean;
  /** Called before each picture. `step` is the time since the last one, in seconds. */
  onFrame(step: number): Frame;
  /** The phone cannot draw the track. */
  onFail(): void;
};

async function loadRenderer(gl: ExpoWebGLRenderingContext): Promise<TrackRenderer> {
  const letters = await Asset.fromModule(require('../../../assets/images/track_numbers.png')).downloadAsync();
  // expo-gl reads the picture from `localUri`. The browser types do not know this.
  return createTrackRenderer(gl, letters as unknown as TexImageSource);
}

export default function TrackView({ days, todayZ, arch, size, running, onFrame, onFail }: Props) {
  const [track, setTrack] = useState<{ gl: ExpoWebGLRenderingContext; renderer: TrackRenderer } | null>(null);
  const mounted = useRef(true);
  const { mine, partner } = arch;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const start = (gl: ExpoWebGLRenderingContext) => {
    loadRenderer(gl)
      .then((renderer) => mounted.current && setTrack({ gl, renderer }))
      .catch((e) => {
        console.warn('The 3D track did not start', e);
        if (mounted.current) onFail();
      });
  };

  useEffect(() => {
    track?.renderer.setDays(days, todayZ, { mine, partner });
  }, [track, days, todayZ, mine, partner]);

  useEffect(() => {
    if (!track || !running) return;
    const pixels = {
      width: PixelRatio.getPixelSizeForLayoutSize(size.width),
      height: PixelRatio.getPixelSizeForLayoutSize(size.height),
    };
    let last = performance.now();
    let calm = false;
    let request = requestAnimationFrame(function draw(now) {
      request = requestAnimationFrame(draw);
      const step = Math.min(Math.max((now - last) / 1000, 0), LONGEST_STEP);
      if (calm && step < CALM_STEP) return;
      last = now;
      const frame = onFrame(step);
      calm = frame.calm;
      track.renderer.draw({ ...frame, pixels });
      track.gl.endFrameEXP();
    });
    return () => cancelAnimationFrame(request);
  }, [track, running, size.width, size.height, onFrame]);

  return <GLView style={StyleSheet.absoluteFill} pointerEvents="none" onContextCreate={start} />;
}
