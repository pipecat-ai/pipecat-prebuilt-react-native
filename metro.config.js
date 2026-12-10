const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const app = path.join(__dirname, 'package.json');
const upstream = config.resolver.resolveRequest;
const resolve = (context, moduleName, platform) =>
  upstream
    ? upstream(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // react-native-webrtc pins its own copy of debug, whose logs the app's
  // debug.disable() wouldn't reach.
  if (moduleName === 'debug') {
    return resolve({ ...context, originModulePath: app }, moduleName, platform);
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
