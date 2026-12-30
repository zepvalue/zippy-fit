import { usePathname } from 'expo-router';
import { setStatusBarStyle, StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

const PALE_TABS = ['/grimoire', '/me'];

export default function TabStatusBar() {
  const style = PALE_TABS.includes(usePathname()) ? 'dark' : 'light';

  // iOS can reset the style when the app comes back to the front.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') setStatusBarStyle(style);
    });
    return () => listener.remove();
  }, [style]);

  return <StatusBar style={style} />;
}
