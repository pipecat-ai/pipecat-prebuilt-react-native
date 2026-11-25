import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Segmented } from '../components/Segmented';
import {
  type BotEndpoint,
  parseEndpoint,
  TRANSPORTS,
  transportLabel,
  type TransportKind,
} from '../model/endpoint';
import { useSession, useSessionState, useTheme } from '../theme';
import { QRScanner } from './QRScanner';

/** The first screen: the bot's address, typed or scanned, the transport, and the recent bots. */
export function ConnectScreen() {
  const theme = useTheme();
  const session = useSession();
  const recent = useSessionState((s) => s.recent);
  const error = useSessionState((s) => s.error);
  const [url, setUrl] = useState('');
  const [transport, setTransport] = useState<TransportKind>('smallwebrtc');
  const [scanning, setScanning] = useState(false);

  const connect = (endpoint: BotEndpoint | undefined) => {
    if (endpoint) session.connect(endpoint);
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.title, { color: theme.text }]}>
            Pipecat Playground
          </Text>
          <Text style={[styles.intro, { color: theme.secondaryText }]}>
            Talk to a Pipecat bot. Run it with{' '}
            <Text style={styles.code}>python bot.py --host 0.0.0.0</Text>, then
            scan the QR code it prints or type its address.
          </Text>

          <Text style={[styles.section, { color: theme.secondaryText }]}>
            BOT
          </Text>
          <View style={[styles.group, { backgroundColor: theme.surface }]}>
            <TextInput
              value={url}
              onChangeText={setUrl}
              placeholder="Bot URL, such as 192.168.1.20:7860"
              placeholderTextColor={theme.secondaryText}
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => connect(parseEndpoint(url, transport))}
              style={[styles.input, { color: theme.text }]}
            />
            <View
              style={[styles.separator, { backgroundColor: theme.border }]}
            />
            <Pressable
              style={styles.row}
              onPress={() => setScanning(true)}
              accessibilityRole="button"
            >
              <Ionicons name="qr-code-outline" size={20} color={theme.accent} />
              <Text style={[styles.rowText, { color: theme.accent }]}>
                Scan QR code
              </Text>
            </Pressable>
          </View>

          <Text style={[styles.section, { color: theme.secondaryText }]}>
            TRANSPORT
          </Text>
          <Segmented
            options={TRANSPORTS.map((kind) => ({
              value: kind,
              label: transportLabel(kind),
            }))}
            value={transport}
            onChange={setTransport}
          />

          <Pressable
            onPress={() => connect(parseEndpoint(url, transport))}
            disabled={!url.trim()}
            accessibilityRole="button"
            style={[
              styles.connect,
              { backgroundColor: theme.accent, opacity: url.trim() ? 1 : 0.4 },
            ]}
          >
            <Text style={[styles.connectText, { color: theme.onAccent }]}>
              Connect
            </Text>
          </Pressable>

          {error && (
            <View
              style={[
                styles.group,
                styles.error,
                { backgroundColor: theme.surface },
              ]}
            >
              <Ionicons name="warning-outline" size={18} color={theme.danger} />
              <Text style={[styles.errorText, { color: theme.danger }]}>
                {error}
              </Text>
            </View>
          )}

          {recent.length > 0 && (
            <>
              <Text style={[styles.section, { color: theme.secondaryText }]}>
                RECENT
              </Text>
              <View style={[styles.group, { backgroundColor: theme.surface }]}>
                {recent.map((bot, index) => (
                  <View key={`${bot.transport}:${bot.url}`}>
                    {index > 0 && (
                      <View
                        style={[
                          styles.separator,
                          { backgroundColor: theme.border },
                        ]}
                      />
                    )}
                    <View style={styles.recent}>
                      <Pressable
                        style={styles.recentBot}
                        onPress={() => connect(bot)}
                        accessibilityRole="button"
                        accessibilityHint="Connects to this bot"
                      >
                        <Text style={[styles.rowText, { color: theme.text }]}>
                          {bot.url}
                        </Text>
                        <Text
                          style={[
                            styles.caption,
                            { color: theme.secondaryText },
                          ]}
                        >
                          {transportLabel(bot.transport)}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => session.forget(bot)}
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel={`Forget ${bot.url}`}
                      >
                        <Ionicons
                          name="close-circle"
                          size={20}
                          color={theme.secondaryText}
                        />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={scanning}
        animationType="slide"
        onRequestClose={() => setScanning(false)}
      >
        <QRScanner
          onCancel={() => setScanning(false)}
          onScanned={(code) => {
            setScanning(false);
            const endpoint = parseEndpoint(code, transport);
            if (endpoint) {
              session.connect(endpoint);
            } else {
              session.setError('That QR code holds no bot URL.');
            }
          }}
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 8,
  },
  intro: {
    fontSize: 15,
    lineHeight: 21,
  },
  code: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
  section: {
    fontSize: 13,
    marginTop: 24,
    marginBottom: 6,
    marginLeft: 16,
  },
  group: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  input: {
    fontSize: 17,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowText: {
    fontSize: 17,
  },
  connect: {
    marginTop: 24,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  connectText: {
    fontSize: 17,
    fontWeight: '600',
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    padding: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 15,
  },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
  },
  recentBot: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 2,
  },
  caption: {
    fontSize: 13,
  },
});
