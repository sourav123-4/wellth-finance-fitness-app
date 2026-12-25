import 'react-native-gesture-handler';

import { registerRootComponent } from 'expo';

import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import App from './App';
import { widgetTaskHandler } from './src/widget/widgetTaskHandler';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// The Daily Hisab home screen widget (Android) draws itself in the background through this.
if (Platform.OS === 'android') {
  registerWidgetTaskHandler(widgetTaskHandler);
}
