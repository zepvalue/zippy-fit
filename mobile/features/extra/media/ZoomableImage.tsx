import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { clampOffset, clampScale } from './zoomMath';

const DOUBLE_TAP_SCALE = 2.5;

/** Pinch to zoom, pan while zoomed, double-tap to toggle zoom. Reports zoom changes so the pager can lock paging. */
export function ZoomableImage({
  uri,
  width,
  height,
  onZoomChange,
}: {
  uri: string;
  width: number;
  height: number;
  onZoomChange(zoomed: boolean): void;
}) {
  const [zoomed, setZoomed] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const report = (isZoomed: boolean) => {
    setZoomed(isZoomed);
    onZoomChange(isZoomed);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = clampScale(savedScale.value * e.scale);
      tx.value = clampOffset(savedTx.value, scale.value, width);
      ty.value = clampOffset(savedTy.value, scale.value, height);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      savedTx.value = tx.value;
      savedTy.value = ty.value;
      scheduleOnRN(report, scale.value > 1);
    });

  const pan = Gesture.Pan()
    .enabled(zoomed)
    .onUpdate((e) => {
      tx.value = clampOffset(savedTx.value + e.translationX, scale.value, width);
      ty.value = clampOffset(savedTy.value + e.translationY, scale.value, height);
    })
    .onEnd(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      const target = scale.value > 1 ? 1 : DOUBLE_TAP_SCALE;
      scale.value = withTiming(target);
      tx.value = withTiming(0);
      ty.value = withTiming(0);
      savedScale.value = target;
      savedTx.value = 0;
      savedTy.value = 0;
      scheduleOnRN(report, target > 1);
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, doubleTap)}>
      <Animated.View style={{ width, height, overflow: 'hidden' }} collapsable={false}>
        <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}
