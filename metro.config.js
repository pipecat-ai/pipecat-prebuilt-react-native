const fs = require('fs');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const localPackages = require('./local-packages');

const config = getDefaultConfig(__dirname);

// The local packages that exist, each with the file its name resolves to.
const local = Object.entries(localPackages).flatMap(([name, relative]) => {
  const dir = path.resolve(__dirname, relative);
  const manifest = path.join(dir, 'package.json');
  if (!fs.existsSync(manifest)) {
    console.warn(`${name}: no package at ${dir}, using the published one.`);
    return [];
  }
  const { main = 'index.js' } = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  return [{ name, dir, main: path.join(dir, main) }];
});

config.watchFolders = [
  ...(config.watchFolders ?? []),
  ...local.map((pkg) => pkg.dir),
];

const app = path.join(__dirname, 'package.json');
const upstream = config.resolver.resolveRequest;
const resolve = (context, moduleName, platform) =>
  upstream
    ? upstream(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Each name resolves to one file, whether imported or required: client-js
  // has separate ES module and CommonJS builds, and the app and the
  // transports would otherwise get one each.
  const pkg = local.find((p) => p.name === moduleName);
  if (pkg) {
    return { type: 'sourceFile', filePath: pkg.main };
  }
  // react-native-webrtc pins its own copy of debug, whose logs the app's
  // debug.disable() wouldn't reach.
  if (moduleName === 'debug') {
    return resolve({ ...context, originModulePath: app }, moduleName, platform);
  }
  // A local package's imports resolve from the app first, so it shares the
  // app's single copy of React Native, WebRTC and the rest.
  const fromLocal = local.some((p) =>
    context.originModulePath.startsWith(p.dir + path.sep)
  );
  if (
    fromLocal &&
    !moduleName.startsWith('.') &&
    !path.isAbsolute(moduleName)
  ) {
    try {
      return resolve(
        { ...context, originModulePath: app },
        moduleName,
        platform
      );
    } catch {
      // Not in the app: the package's own dependency.
    }
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
