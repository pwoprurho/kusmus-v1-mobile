/**
 * @format
 */

// Import URL polyfill for React Native/Hermes compatibility
import 'react-native-url-polyfill/auto';

import {AppRegistry} from 'react-native';
import App from './App';
import {name as appName} from './app.json';
AppRegistry.registerComponent(appName, () => App);

// Register System 1 -> System 2 Headless Observer Task
AppRegistry.registerHeadlessTask('System2DispatcherTask', () => require('./src/kusmus/services/System2DispatcherTask'));
