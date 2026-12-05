import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useMedia } from './MediaProvider';
import { SetupScreen } from './SetupScreen';

/** Shows folder setup until the media folder is usable, then the screens. */
export function ReadyGate({ children }: { children: ReactNode }) {
  const { ready } = useMedia();
  if (ready === null) return <View testID="storage-loading" style={{ flex: 1, backgroundColor: '#000' }} />;
  if (!ready) return <SetupScreen />;
  return <>{children}</>;
}
