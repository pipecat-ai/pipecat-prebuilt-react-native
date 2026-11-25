# Pipecat Playground for React Native

The React Native version of the [Pipecat prebuilt](https://github.com/pipecat-ai/pipecat-prebuilt): an app for iOS and Android that talks to any Pipecat bot, without building a client. It calls the bot's `/start` endpoint with the same request as the web prebuilt at `/client`, so a bot that works there works here.

- **Connect:** type the bot's URL or scan a QR code, pick SmallWebRTC or Daily, and connect. Recent bots are kept for one-tap reconnects.
- **Session:** the bot fills the screen, with its video when it sends some and the conversation otherwise. The controls float over it: Mic, Camera, Audio (output), Panels and Leave. Tap the screen to hide or show them.
- **Panels:** the web console's panes in a sheet: Conversation (karaoke, captions or instant text), Metrics (latencies and usage), Events (every RTVI event, filterable; long-press one to copy its data) and Info.

## Running a bot

Run a bot with Pipecat's development runner, listening on the local network so the phone reaches it:

```bash
python bot.py --host 0.0.0.0
```

The runner prints a QR code of the bot's link. Scan it with the app, or with the phone's camera, which opens the app. From the Android emulator, the computer is `10.0.2.2:7860`; from the iOS Simulator, it's `localhost:7860`.

A link or QR code holding `pipecat://connect?url=<bot URL>&transport=<smallwebrtc|daily>` opens the app and connects; without `transport`, the app uses SmallWebRTC, or the one picked on the Connect screen for a scanned code. A QR code holding a plain URL connects the same way.

## Building

The app depends on native libraries that Expo Go doesn't include, such as WebRTC and Daily's, so it runs as a [development build](https://docs.expo.dev/develop/development-builds/introduction/), not in Expo Go. Building locally needs [Xcode](https://developer.apple.com/xcode/) for iOS, and [Android Studio](https://developer.android.com/studio) with Java 17 for Android. Without them, [EAS Build](https://docs.expo.dev/develop/development-builds/create-a-build/) builds it remotely.

### Install the dependencies

```bash
# Use the version of Node.js in .nvmrc
nvm i

npm install

# Generate the native projects, ios/ and android/, which a native build compiles
npx expo prebuild
```

### Run

```bash
npm run android   # on a connected device or a running emulator
npm run ios       # on the iOS Simulator; add --device for a connected iPhone
```

Each builds and installs the app, then starts Metro, which serves its JavaScript. For a build that's already installed, `npm start` starts Metro alone.

After changing native dependencies or `app.json`, or when a build fails inside `ios/` or `android/`, start the native projects over:

```bash
npm run native:rebuild
```

It removes `ios/`, `android/`, Expo's cache and `node_modules`, installs the dependencies again, and runs `npx expo prebuild`.

`npm run typecheck`, `npm run lint` and `npm test` check the app.

### Local Pipecat packages

The app depends on `@pipecat-ai/client-js` and the React Native transports from npm. To use local checkouts of them instead, for changes not yet released, `local-packages.js` names their folders: Metro bundles those in place of `node_modules`, and `tsconfig.json`'s `paths` points the same names at their types. It lists, next to this repository:

- `../../web-repos/pipecat-client-web/client-js`: [pipecat-client-web](https://github.com/pipecat-ai/pipecat-client-web)'s client-js. Build it with `npm run build` there.
- `../pipecat-client-react-native-transports`: the [React Native transports](https://github.com/pipecat-ai/pipecat-client-react-native-transports), with its Daily and SmallWebRTC transports and its Daily media manager. Build them with `yarn build` there. The app's TypeScript types for client-js come from this checkout's copy of them, which uses react-native-webrtc's media types.

A local package's imports resolve from the app first, so the app keeps a single copy of React Native, WebRTC and client-js. To use the published packages, remove the entries from `local-packages.js` and from `tsconfig.json`'s `paths`.

The published transports 1.8.0 still ask for react-native-webrtc 124 and react-native-daily-js 0.86, while the app uses 155 and 0.90 like the local checkouts. `overrides` in `package.json` lets npm install them with the app's versions. Remove those entries once the transports are released with the new versions.
