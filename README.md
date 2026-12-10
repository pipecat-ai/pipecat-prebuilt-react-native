# Pipecat Prebuilt for React Native

The React Native version of the [Pipecat prebuilt](https://github.com/pipecat-ai/pipecat-prebuilt): an app for iOS and Android that talks to any Pipecat bot, without building a client. It calls the bot's `/start` endpoint with the same request as the web prebuilt at `/client`, so a bot that works there works here.

Ideal for development, debugging, and quick prototyping.

- **Connect:** type the bot's URL or scan a QR code, and connect. The app reads the bot's transports from the runner's `/status`, and asks between SmallWebRTC and Daily only when the bot supports both. Recent bots are kept for one-tap reconnects.
- **Session:** the bot fills the screen, with its video when it sends some and the conversation otherwise. The controls float over it: Mic, Camera, Audio (output), Panels and Leave. Tap the screen to hide or show them.
- **Panels:** the web console's panes in a sheet: Conversation (karaoke, captions or instant text), Metrics (latencies and usage), Events (every RTVI event, filterable; long-press one to copy its data) and Info.

## Running a bot

Run a bot with Pipecat's development runner, listening on the local network so the phone reaches it:

```bash
python bot.py --host 0.0.0.0
```

The runner prints a QR code of the bot's link. Scan it with the app, or with the phone's camera, which opens the app. From the Android emulator, the computer is `10.0.2.2:7860`; from the iOS Simulator, it's `localhost:7860`.

A link or QR code holding `pipecat://connect?url=<bot URL>` opens the app and connects; a QR code holding a plain URL connects the same way. Like the web prebuilt, the app reads the transports the bot was started with from the runner's `/status`. It connects right away when only one of them is one the app supports; otherwise it asks which to use, marking the one last used with that bot. A server without `/status` offers every transport the app supports. The recent list holds each bot once per transport used with it: tapping an entry connects with its transport if `/status` still lists it, and long-pressing one asks again. Links from older runners that add `&transport=<smallwebrtc|daily>` still work: the app uses that transport when `/status` lists it.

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
