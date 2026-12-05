import { useIsFocused } from 'expo-router/react-navigation';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Linking, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Camera,
  CommonResolutions,
  useCameraDevice,
  useCameraPermission,
  useMicrophonePermission,
  usePhotoOutput,
  useVideoOutput,
  type CameraDevice,
  type Recorder,
} from 'react-native-vision-camera';
import { BounceOnChange } from '../../features/extra/camera/BounceOnChange';
import { canSalvage, heldMessage, isLowSpace, nextFlash, toFileUri, type FlashSetting } from '../../features/extra/camera/capture';
import { HaloBrackets } from '../../features/extra/camera/HaloBrackets';
import { createOutputPlan, type BoundOutputs } from '../../features/extra/camera/outputPlan';
import { createRecordingGate } from '../../features/extra/camera/recordingGate';
import { HexShutter } from '../../features/extra/camera/HexShutter';
import { countKinds } from '../../features/extra/camera/hud';
import { PermissionScreen } from '../../features/extra/camera/PermissionScreen';
import { ShutterFlash } from '../../features/extra/camera/ShutterFlash';
import { useCaptureFeedback } from '../../features/extra/camera/useCaptureFeedback';
import { useShutterGesture } from '../../features/extra/camera/useShutterGesture';
import { bracketColor, VISOR_ACCENT } from '../../features/extra/camera/visor';
import { MONO, VisorTopBar } from '../../features/extra/camera/VisorTopBar';
import { MediaThumb } from '../../features/extra/media/MediaThumb';
import { useMedia } from '../../features/extra/storage/MediaProvider';
import type { SaveResult } from '../../features/extra/storage/types';

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));
const PHOTO_FAILED = "The camera isn't ready yet. Give it a second and try again.";
const VIDEO_FAILED = "Couldn't record a video with this camera. Try again, or take photos instead.";
/** How long to wait for the camera to (re)bind its outputs before giving up on a capture. */
const READY_TIMEOUT_MS = 5000;

/** Photos are 3:4, and videos are recorded 3:4 too, so the preview window shows exactly the shot. */
const ASPECT = 3 / 4;
const WINDOW_MARGIN = 12;
const WINDOW_RADIUS = 16;
/** The recording ring fills once per minute. */
const RING_SECONDS = 60;

export default function CameraScreen() {
  const camPerm = useCameraPermission();
  const micPerm = useMicrophonePermission();
  const [position, setPosition] = useState<'back' | 'front'>('back');
  const device = useCameraDevice(position);

  useEffect(() => {
    (async () => {
      if (!camPerm.hasPermission) await camPerm.requestPermission();
      if (!micPerm.hasPermission && micPerm.canRequestPermission) await micPerm.requestPermission();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!camPerm.hasPermission) {
    return <PermissionScreen onRequest={camPerm.requestPermission} onOpenSettings={() => Linking.openSettings()} />;
  }
  if (!device) {
    return (
      <View style={styles.center}>
        <Text style={styles.msg}>No camera found</Text>
      </View>
    );
  }
  return (
    <Viewfinder
      device={device}
      micGranted={micPerm.hasPermission}
      onFlip={() => setPosition((p) => (p === 'back' ? 'front' : 'back'))}
    />
  );
}

/** The live camera screen, once permission is granted and a camera exists. */
function Viewfinder({ device, micGranted, onFlip }: { device: CameraDevice; micGranted: boolean; onFlip(): void }) {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const photoOutput = usePhotoOutput({ containerFormat: 'jpeg' });
  const videoOutput = useVideoOutput({ enableAudio: micGranted, fileType: 'mp4', targetResolution: CommonResolutions.FHD_4_3 });
  const recorderRef = useRef<Recorder | null>(null);
  const startedAt = useRef(0);
  const [flash, setFlash] = useState<FlashSetting>('off');
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const { items, save, pendingCount } = useMedia();
  const [freeBytes, setFreeBytes] = useState(() => Paths.availableDiskSpace);
  const feedback = useCaptureFeedback();
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  // Whether the recorder has really started: a release during startup must still stop the video.
  const [gate] = useState(createRecordingGate);
  // Older cameras can't bind photo + video together; then photo is bound and video only while recording.
  const [plan] = useState(createOutputPlan);
  const [bound, setBound] = useState<BoundOutputs>('both');
  const readyWaiters = useRef<((ready: boolean) => void)[]>([]);
  const outputs = useMemo(
    () => (bound === 'both' ? [photoOutput, videoOutput] : bound === 'photo' ? [photoOutput] : [videoOutput]),
    [bound, photoOutput, videoOutput],
  );

  const settleWaiters = (ready: boolean) => {
    const waiters = readyWaiters.current;
    readyWaiters.current = [];
    waiters.forEach((resolve) => resolve(ready));
  };

  /** Resolves true once the bound outputs are usable, false if the camera failed or took too long. */
  const waitReady = () =>
    plan.ready()
      ? Promise.resolve(true)
      : new Promise<boolean>((resolve) => {
          const timer = setTimeout(() => resolve(false), READY_TIMEOUT_MS);
          readyWaiters.current.push((ready) => {
            clearTimeout(timer);
            resolve(ready);
          });
        });

  const onCameraConfigured = () => {
    plan.configured();
    settleWaiters(true);
  };

  const onCameraError = (e: Error) => {
    console.warn('Camera error', e);
    if (plan.failed() === 'retry') {
      setBound(plan.outputs()); // rebinding with fewer outputs; waiters stay pending until it's configured
      return;
    }
    settleWaiters(false);
  };

  const backToPhoto = () => {
    if (plan.wantPhoto()) setBound(plan.outputs());
  };

  useEffect(() => {
    const timer = setInterval(() => setFreeBytes(Paths.availableDiskSpace), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      setAppActive(s === 'active');
      // Finish the file cleanly instead of letting the session stop underneath the recorder.
      if (s !== 'active') recorderRef.current?.stopRecording().catch(() => undefined);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 250);
    return () => clearInterval(timer);
  }, [recording]);

  const report = (result: SaveResult) => {
    setFreeBytes(Paths.availableDiskSpace);
    if (result.status === 'pending') {
      const { title, message } = heldMessage(result);
      Alert.alert(title, message);
    }
  };

  const takePhoto = async () => {
    if (busy) return;
    setBusy(true);
    let filePath: string;
    try {
      if (!(await waitReady())) {
        Alert.alert('Photo failed', PHOTO_FAILED);
        return;
      }
      ({ filePath } = await photoOutput.capturePhotoToFile(
        { flashMode: device.hasFlash ? flash : 'off', enableShutterSound: true },
        // Confirm the moment the sensor actually captured, not the tap.
        { onDidCapturePhoto: feedback.photoCaptured },
      ));
    } catch (e) {
      console.warn('Photo failed', e);
      Alert.alert('Photo failed', PHOTO_FAILED);
      return;
    } finally {
      setBusy(false); // ready for the next shot; saving continues in the background (storage serializes it)
    }
    save(toFileUri(filePath), 'photo')
      .then(report)
      .catch((e) => Alert.alert('Saving failed', errorMessage(e)));
  };

  const beginRecording = async () => {
    try {
      gate.starting();
      if (plan.wantVideo()) setBound(plan.outputs());
      if (!(await waitReady())) throw new Error('Video output not ready');
      const recorder = await videoOutput.createRecorder({});
      recorderRef.current = recorder;
      await recorder.startRecording(
        (filePath) => {
          // recorder.recordedDuration resets to 0 once stopped, so measure it ourselves.
          const seconds = (Date.now() - startedAt.current) / 1000;
          recorderRef.current = null;
          gate.finished();
          setRecording(false);
          backToPhoto();
          save(toFileUri(filePath), 'video', seconds)
            .then(report)
            .catch((e) => Alert.alert('Saving failed', errorMessage(e)));
        },
        (error) => {
          const seconds = (Date.now() - startedAt.current) / 1000;
          recorderRef.current = null;
          gate.finished();
          setRecording(false);
          backToPhoto();
          console.warn('Recording error', error);
          const uri = toFileUri(recorder.filePath);
          const file = new File(uri);
          if (recorder.filePath && canSalvage({ exists: file.exists, size: file.exists ? file.size : 0 })) {
            save(uri, 'video', seconds)
              .then((result) => {
                Alert.alert('Recording cut short', 'The camera stopped the recording. What was recorded so far has been kept.');
                report(result);
              })
              .catch((e) => Alert.alert('Saving failed', errorMessage(e)));
          } else {
            Alert.alert('Recording failed', VIDEO_FAILED);
          }
        },
      );
      // Only now is it really recording (this can take seconds on slow devices).
      startedAt.current = Date.now();
      setElapsed(0);
      setRecording(true);
      feedback.recordingToggled();
      if (gate.started()) {
        feedback.recordingToggled();
        await recorder.stopRecording(); // the shutter was released while it was starting
      }
    } catch (e) {
      recorderRef.current = null;
      gate.finished();
      backToPhoto();
      console.warn('Recording failed', e);
      Alert.alert('Recording failed', VIDEO_FAILED);
    }
  };

  const startVideo = () => {
    if (isLowSpace(Paths.availableDiskSpace)) {
      Alert.alert('Storage almost full', 'Less than 500 MB free. The recording may stop early.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Record anyway', onPress: beginRecording },
      ]);
      return;
    }
    void beginRecording();
  };

  const stopVideo = () => {
    // A stop sent before the recorder has really started is ignored by the camera: defer it.
    if (gate.requestStop() !== 'stop-now') return;
    feedback.recordingToggled();
    recorderRef.current?.stopRecording().catch(() => undefined);
  };

  const shutter = useShutterGesture({
    recording,
    onPhoto: () => void takePhoto(),
    onStartRecording: startVideo,
    onStopRecording: stopVideo,
  });

  const last = items[0];
  const { photos, videos } = countKinds(items);
  const windowSize = area
    ? (() => {
        const width = Math.min(area.width - WINDOW_MARGIN * 2, area.height * ASPECT);
        return { width, height: width / ASPECT };
      })()
    : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <VisorTopBar
        title="Extra"
        accent={VISOR_ACCENT}
        photos={photos}
        videos={videos}
        held={pendingCount}
        recording={recording}
        elapsed={elapsed}
        flash={flash}
        onFlash={() => setFlash((f) => nextFlash('photo', f))}
        onExit={() => router.back()}
        onHeld={() =>
          Alert.alert(
            'Shots waiting to be saved',
            'These shots are kept safely inside Zippy Fit and move into the folder automatically when the folder is reachable again.',
          )
        }
      />

      <View style={styles.stage} onLayout={(e: LayoutChangeEvent) => setArea(e.nativeEvent.layout)}>
        {windowSize && (
          <View style={[styles.window, windowSize]}>
            <Camera
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={isFocused && appActive}
              outputs={outputs}
              onConfigured={onCameraConfigured}
              onError={onCameraError}
              // Cameras without a flash unit reject any torch command, even "off".
              torchMode={device.hasTorch ? (recording && flash === 'on' ? 'on' : 'off') : undefined}
            />
            <ShutterFlash color={VISOR_ACCENT} trigger={feedback.flashKey} />
            <HaloBrackets color={bracketColor({ accent: VISOR_ACCENT, recording, freeBytes })} radius={WINDOW_RADIUS} />
          </View>
        )}
      </View>

      <View style={styles.controls}>
        <BounceOnChange trigger={last?.id} style={styles.slot}>
          <Pressable
            accessibilityLabel="Open gallery"
            disabled={recording}
            onPress={() => router.push('/extra/gallery')}
            style={styles.lastShot}
          >
            {last && <MediaThumb item={last} style={StyleSheet.absoluteFill} />}
          </Pressable>
        </BounceOnChange>
        <HexShutter
          accent={VISOR_ACCENT}
          recording={recording}
          progress={(elapsed % RING_SECONDS) / RING_SECONDS}
          onPressIn={shutter.onPressIn}
          onPressOut={shutter.onPressOut}
        />
        <View style={styles.slot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Flip camera"
            disabled={recording}
            onPress={onFlip}
            hitSlop={10}
          >
            <Text style={[styles.textButton, recording && styles.disabled]}>FLIP</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#07060b' },
  center: { flex: 1, backgroundColor: '#07060b', alignItems: 'center', justifyContent: 'center' },
  msg: { color: '#fff' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', marginVertical: 10 },
  window: { borderRadius: WINDOW_RADIUS, overflow: 'hidden', backgroundColor: '#111' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 36 },
  slot: { width: 52, alignItems: 'center' },
  lastShot: { width: 44, height: 44, borderRadius: 10, overflow: 'hidden', backgroundColor: '#1c1c22' },
  textButton: {
    fontFamily: MONO,
    fontSize: 10,
    letterSpacing: 1,
    color: '#fff',
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: 'rgba(255,255,255,0.45)',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  disabled: { opacity: 0.4 },
});
