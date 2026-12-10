import { LogBox } from 'react-native';

// react-native-background-timer, which Daily uses, sets up its event emitter
// the way React Native warns about, as soon as it loads:
// https://github.com/ocetnik/react-native-background-timer/issues/366
LogBox.ignoreLogs([
  '`new NativeEventEmitter()` was called with a non-null argument without the required `addListener` method.',
  '`new NativeEventEmitter()` was called with a non-null argument without the required `removeListeners` method.',
]);
