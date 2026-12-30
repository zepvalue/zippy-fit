import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import SignedInGate from '../../components/SignedInGate';
import TabStatusBar from '../../components/TabStatusBar';
import { colors } from '../../lib/colors';

const icon = (name: ComponentProps<typeof MaterialCommunityIcons>['name']) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <MaterialCommunityIcons name={name} size={24} color={color} />;
  };

export default function TabsLayout() {
  const router = useRouter();
  return (
    <SignedInGate>
      <TabStatusBar />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.icon,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
          tabBarStyle: { backgroundColor: '#fff', borderTopWidth: 0, elevation: 0 },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon('map-marker-path') }} />
        <Tabs.Screen name="grimoire" options={{ title: 'Grimoire', tabBarIcon: icon('script-text') }} />
        <Tabs.Screen
          name="camera"
          options={{ title: 'Extra', tabBarIcon: icon('camera') }}
          listeners={{
            // The camera needs the full screen, so it opens over the tabs.
            tabPress: (e) => {
              e.preventDefault();
              router.push('/extra');
            },
          }}
        />
        <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: icon('account-circle') }} />
      </Tabs>
    </SignedInGate>
  );
}
