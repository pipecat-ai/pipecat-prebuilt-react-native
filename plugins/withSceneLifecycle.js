// Adopts the UIScene life cycle on iOS. An app built with the iOS 27 SDK is
// stopped at launch by UIKit unless it does, and the SDK 57 prebuild template
// still starts React Native from the app delegate. Expo 57 already ships the
// scene delegate (ExpoAppSceneDelegate, EXExpoAppSceneDelegate to the
// Objective-C runtime), which SDK 58's template subclasses: this names it in
// Info.plist and makes the generated AppDelegate hand it the React Native
// factory instead of creating the window itself.
// Drop this plugin when moving to SDK 58, whose template does the same.
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const WINDOW_START =
  /\n#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)[\s\S]*?#endif\n/;
const CLASS_DECLARATION = 'class AppDelegate: ExpoAppDelegate {';

function withSceneLifecycle(config) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: 'EXExpoAppSceneDelegate',
          },
        ],
      },
    };
    return cfg;
  });

  return withAppDelegate(config, (cfg) => {
    const { language } = cfg.modResults;
    let contents = cfg.modResults.contents;
    if (language !== 'swift') {
      throw new Error(
        `withSceneLifecycle expects a Swift AppDelegate, found ${language}.`
      );
    }
    if (contents.includes('ExpoReactNativeFactoryProvider')) {
      return cfg;
    }
    if (!contents.includes(CLASS_DECLARATION) || !WINDOW_START.test(contents)) {
      throw new Error(
        'withSceneLifecycle could not find the AppDelegate it patches; check the prebuild template.'
      );
    }
    contents = contents
      .replace(
        CLASS_DECLARATION,
        'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {'
      )
      .replace(
        WINDOW_START,
        '\n    // The scene delegate creates the window and starts React Native in it.\n'
      );
    cfg.modResults.contents = contents;
    return cfg;
  });
}

module.exports = withSceneLifecycle;
