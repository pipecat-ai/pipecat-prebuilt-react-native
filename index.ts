// Imported first, so it applies before the modules below load.
import './src/logs';
import 'react-native-get-random-values';

import { logger, LogLevel } from '@pipecat-ai/client-js';
import debug from 'debug';
import { registerRootComponent } from 'expo';

import App from './src/App';

// react-native-webrtc turns on its logging of every event it handles when it
// loads, which App's imports have done by now.
debug.disable();

// client-js logs every message at debug level; the Events panel shows them.
logger.setLevel(LogLevel.WARN);

registerRootComponent(App);
