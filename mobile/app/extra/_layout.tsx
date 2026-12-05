import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono';
import { Orbitron_700Bold, useFonts } from '@expo-google-fonts/orbitron';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { extraStores } from '../../features/extra/storage';
import { MediaProvider } from '../../features/extra/storage/MediaProvider';
import { ReadyGate } from '../../features/extra/storage/ReadyGate';

export default function ExtraLayout() {
  // Bundled with the app, so they work offline; until they load the HUD uses the system font.
  useFonts({ Orbitron_700Bold, JetBrainsMono_500Medium, JetBrainsMono_700Bold });
  const [{ mediaStorage, durationStore }] = useState(extraStores);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000' }}>
      <MediaProvider storage={mediaStorage} durations={durationStore}>
        <ReadyGate>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#000' } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="gallery" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="viewer" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          </Stack>
        </ReadyGate>
      </MediaProvider>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}
