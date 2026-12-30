// Reanimated needs the native Worklets module, which does not exist under Jest.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// The 3D view needs the phone's graphics chip. Tests see the map without the picture.
jest.mock('expo-gl', () => ({ GLView: () => null }));
