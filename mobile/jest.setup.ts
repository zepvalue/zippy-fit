// Reanimated needs the native Worklets module, which does not exist under Jest.
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
