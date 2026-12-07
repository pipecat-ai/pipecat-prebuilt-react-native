import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import {
  ActivityIndicator,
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

import { parseTarget, transportLabel } from '../model/endpoint';
import type { TransportChoice } from '../model/session';
import { useSession, useSessionState, useTheme } from '../theme';
import { QRScanner } from './QRScanner';

/**
 * The first screen: the bot's address, typed or scanned, and the recent bots.
 * The transport comes from the bot's `/status`, or from the user when that
 * leaves more than one.
 */
export function ConnectScreen() {
  const theme = useTheme();
  const session = useSession();
  const recent = useSessionState((s) => s.recent);
  const error = useSessionState((s) => s.error);
  const checking = useSessionState((s) => s.checking);
  const choice = useSessionState((s) => s.choice);
  const [url, setUrl] = useState('');
  const [scanning, setScanning] = useState(false);

  const connect = () => {
    const target = parseTarget(url);
    if (target) session.open(target);
  };
  const canConnect = !!url.trim() && !checking;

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
              onSubmitEditing={connect}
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

          <Pressable
            onPress={connect}
            disabled={!canConnect}
            accessibilityRole="button"
            style={[
              styles.connect,
              { backgroundColor: theme.accent, opacity: canConnect ? 1 : 0.4 },
            ]}
          >
            {checking ? (
              <View style={styles.checking}>
                <ActivityIndicator color={theme.onAccent} />
                <Text style={[styles.connectText, { color: theme.onAccent }]}>
                  Checking bot…
                </Text>
              </View>
            ) : (
              <Text style={[styles.connectText, { color: theme.onAccent }]}>
                Connect
              </Text>
            )}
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
                        onPress={() => session.open(bot)}
                        onLongPress={() =>
                          session.open({ url: bot.url }, 'pick')
                        }
                        disabled={!!checking}
                        accessibilityRole="button"
                        accessibilityHint="Connects to this bot. Long-press to pick its transport."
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
            const target = parseTarget(code);
            if (target) {
              session.open(target);
            } else {
              session.setError('That QR code holds no bot URL.');
            }
          }}
        />
      </Modal>

      <TransportPicker
        choice={choice}
        onPick={(transport) => session.choose(transport)}
        onCancel={() => session.cancelOpen()}
      />
    </SafeAreaView>
  );
}

/** Asks which transport to connect with, from those the bot and the app support. */
function TransportPicker({
  choice,
  onPick,
  onCancel,
}: {
  choice: TransportChoice | undefined;
  onPick: (transport: TransportChoice['options'][number]) => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  return (
    <Modal
      visible={!!choice}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable
          style={[styles.sheet, { backgroundColor: theme.background }]}
          onPress={() => {}}
        >
          <Text style={[styles.sheetTitle, { color: theme.text }]}>
            Choose a transport
          </Text>
          <Text
            style={[styles.caption, { color: theme.secondaryText }]}
            numberOfLines={1}
          >
            {choice?.url}
          </Text>
          <View
            style={[
              styles.group,
              styles.sheetOptions,
              { backgroundColor: theme.surface },
            ]}
          >
            {choice?.options.map((kind, index) => (
              <View key={kind}>
                {index > 0 && (
                  <View
                    style={[
                      styles.separator,
                      { backgroundColor: theme.border },
                    ]}
                  />
                )}
                <Pressable
                  style={styles.row}
                  onPress={() => onPick(kind)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.rowText, styles.grow, { color: theme.text }]}
                  >
                    {transportLabel(kind)}
                  </Text>
                  {kind === choice.lastUsed && (
                    <Text
                      style={[styles.caption, { color: theme.secondaryText }]}
                    >
                      Last used
                    </Text>
                  )}
                </Pressable>
              </View>
            ))}
          </View>
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            style={styles.cancel}
          >
            <Text style={[styles.rowText, { color: theme.accent }]}>
              Cancel
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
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
  checking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  grow: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    padding: 16,
    paddingBottom: 32,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    gap: 4,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  sheetOptions: {
    marginTop: 12,
  },
  cancel: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 8,
  },
});
