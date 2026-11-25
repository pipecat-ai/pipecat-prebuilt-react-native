import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { isConnectLink, parseEndpoint } from './model/endpoint';
import { Session } from './model/session';
import { ConnectScreen } from './screens/ConnectScreen';
import { SessionScreen } from './screens/SessionScreen';
import { SessionContext, useSessionState } from './theme';

export default function App() {
  const [session] = useState(() => new Session());

  // A `pipecat://connect?url=...` link, from a QR code the phone's camera
  // scanned, connects to the bot it names.
  useEffect(() => {
    const open = (url: string | null) => {
      // The app's scheme also carries other links, such as the one a debug
      // build is opened with to load its JavaScript.
      if (!url || !isConnectLink(url)) return;
      const endpoint = parseEndpoint(url, 'smallwebrtc');
      if (endpoint) session.connect(endpoint);
    };
    Linking.getInitialURL().then(open);
    const subscription = Linking.addEventListener('url', ({ url }) =>
      open(url)
    );
    return () => subscription.remove();
  }, [session]);

  return (
    <SafeAreaProvider>
      <SessionContext.Provider value={session}>
        <StatusBar style="auto" />
        <Screens />
      </SessionContext.Provider>
    </SafeAreaProvider>
  );
}

function Screens() {
  const inSession = useSessionState((s) => s.inSession);
  return inSession ? <SessionScreen /> : <ConnectScreen />;
}
