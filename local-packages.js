// Local checkouts of Pipecat's packages, used in place of the published ones
// while the app relies on changes they haven't released. Metro bundles these
// folders instead of node_modules, and tsconfig.json points the same package
// names at their types.
//
// Remove an entry, here and in tsconfig.json's "paths", to use the published
// package. The transports' folders hold built packages: run `yarn build` in
// pipecat-client-react-native-transports, and `npm run build` in
// pipecat-client-web's client-js, after changing them.
module.exports = {
  '@pipecat-ai/client-js': '../../web-repos/pipecat-client-web/client-js',
  '@pipecat-ai/react-native-daily-transport':
    '../pipecat-client-react-native-transports/transports/daily',
  '@pipecat-ai/react-native-small-webrtc-transport':
    '../pipecat-client-react-native-transports/transports/smallwebrtc',
  '@pipecat-ai/react-native-daily-media-manager':
    '../pipecat-client-react-native-transports/libs/daily-media-manager',
};
