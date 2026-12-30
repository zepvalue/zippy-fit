import { useConvexAuth, useQuery } from 'convex/react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { api } from '../convex/_generated/api';
import AuthScreen from '../screens/AuthScreen';
import TutorialScreen from '../screens/TutorialScreen';
import Zippy, { ZIPPY_SHAPE } from './game/Zippy';

const ZIPPY_HEIGHT = 200;

function Loading() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
      <Zippy mood="happy" width={ZIPPY_HEIGHT * ZIPPY_SHAPE.width} height={ZIPPY_HEIGHT} />
    </View>
  );
}

export default function SignedInGate({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const dashboard = useQuery(api.dashboard.get, isAuthenticated ? {} : 'skip');

  if (isLoading) return <Loading />;
  if (!isAuthenticated) return <AuthScreen />;
  // null means the server has not resolved the session yet. It does not mean "no duo".
  if (dashboard === undefined || dashboard === null) return <Loading />;
  if (!dashboard.has_team) return <TutorialScreen />;
  return children;
}
