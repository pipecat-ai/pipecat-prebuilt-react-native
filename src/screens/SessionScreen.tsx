import Ionicons from '@expo/vector-icons/Ionicons';
import { PipecatClientVideoView } from '@pipecat-ai/react-native-small-webrtc-transport';
import { type ComponentProps, type ReactNode, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
  BotText,
  BotVisualizer,
  MessageInput,
  TranscriptList,
} from '../components/Conversation';
import { Panels } from '../components/Panels';
import { transportLabel } from '../model/endpoint';
import { Session } from '../model/session';
import { useSession, useSessionState, useTheme } from '../theme';

/**
 * The session, laid out like a call: the bot's video fills the screen when it
 * sends some, and the conversation does otherwise. The controls float over
 * it, and tapping the screen hides or shows them.
 */
export function SessionScreen() {
  const theme = useTheme();
  const session = useSession();
  const insets = useSafeAreaInsets();
  const botVideo = useSessionState(Session.botVideo);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [sheet, setSheet] = useState<'panels' | 'audio' | undefined>();
  const toggleControls = () => setControlsVisible((visible) => !visible);

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {botVideo ? (
        <>
          <Pressable style={StyleSheet.absoluteFill} onPress={toggleControls}>
            <PipecatClientVideoView
              videoTrack={botVideo}
              audioTrack={null}
              objectFit="cover"
              style={StyleSheet.absoluteFill}
            />
          </Pressable>
          <Caption bottom={insets.bottom + (controlsVisible ? 110 : 40)} />
        </>
      ) : (
        <KeyboardAvoidingView
          style={[styles.screen, { paddingTop: insets.top + 56 }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <BotVisualizer />
          <Pressable style={styles.screen} onPress={toggleControls}>
            <TranscriptList bottomPadding={8} />
          </Pressable>
          <View style={styles.input}>
            <MessageInput onSend={(text) => session.sendText(text)} />
          </View>
          <View
            style={{
              height: controlsVisible ? 84 + insets.bottom : insets.bottom,
            }}
          />
        </KeyboardAvoidingView>
      )}

      <View
        style={[styles.top, { top: insets.top + 8 }]}
        pointerEvents="box-none"
      >
        <View style={styles.topRow} pointerEvents="box-none">
          <StatusChip />
          <LocalVideo />
        </View>
        <ErrorBanner />
      </View>

      {controlsVisible && (
        <View
          style={[styles.controls, { bottom: insets.bottom + 8 }]}
          pointerEvents="box-none"
        >
          <ControlBar
            onAudio={() => {
              session.refreshDevices();
              setSheet('audio');
            }}
            onPanels={() => setSheet('panels')}
          />
        </View>
      )}

      <Sheet
        title="Panels"
        visible={sheet === 'panels'}
        onClose={() => setSheet(undefined)}
      >
        <Panels />
      </Sheet>
      <Sheet
        title="Audio"
        visible={sheet === 'audio'}
        onClose={() => setSheet(undefined)}
      >
        <AudioOutputs onSelected={() => setSheet(undefined)} />
      </Sheet>
    </View>
  );
}

function StatusChip() {
  const theme = useTheme();
  const endpoint = useSessionState((s) => s.endpoint);
  const state = useSessionState((s) => s.transportState);
  const color =
    state === 'ready'
      ? theme.success
      : state === 'error'
        ? theme.danger
        : state === 'disconnected' || state === 'disconnecting'
          ? theme.secondaryText
          : theme.warning;
  if (!endpoint) return <View />;
  return (
    <View style={[styles.chip, { backgroundColor: theme.surface }]}>
      <Text style={[styles.chipTransport, { color: theme.text }]}>
        {transportLabel(endpoint.transport)}
      </Text>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.chipState, { color: theme.secondaryText }]}>
        {state}
      </Text>
    </View>
  );
}

function LocalVideo() {
  const session = useSession();
  const track = useSessionState(Session.localVideo);
  if (!track) return null;
  return (
    <Pressable
      onPress={() => session.flipCamera()}
      accessibilityLabel="Your camera. Tap to switch cameras."
      style={styles.local}
    >
      <PipecatClientVideoView
        videoTrack={track}
        audioTrack={null}
        objectFit="cover"
        mirror
        zOrder={1}
        style={styles.localVideo}
      />
    </Pressable>
  );
}

function ErrorBanner() {
  const theme = useTheme();
  const session = useSession();
  const error = useSessionState((s) => s.error);
  if (!error) return null;
  return (
    <View style={[styles.error, { backgroundColor: theme.danger }]}>
      <Ionicons name="warning" size={18} color="#fff" />
      <Text style={styles.errorText}>{error}</Text>
      <Pressable
        onPress={() => session.setError(undefined)}
        hitSlop={10}
        accessibilityLabel="Dismiss"
      >
        <Ionicons name="close" size={20} color="#fff" />
      </Pressable>
    </View>
  );
}

/** The bot's latest words over its video. */
function Caption({ bottom }: { bottom: number }) {
  const last = useSessionState((s) => s.conversation.items.at(-1));
  const mode = useSessionState((s) => s.textMode);
  if (last?.kind !== 'bot') return null;
  return (
    <View style={[styles.caption, { bottom }]} pointerEvents="none">
      <BotText
        message={last}
        mode={mode === 'instant' ? 'instant' : 'captions'}
        dimColor="rgba(255,255,255,0.6)"
        style={styles.captionText}
      />
    </View>
  );
}

function ControlBar({
  onAudio,
  onPanels,
}: {
  onAudio: () => void;
  onPanels: () => void;
}) {
  const theme = useTheme();
  const session = useSession();
  const mic = useSessionState((s) => s.micEnabled);
  const cam = useSessionState((s) => s.camEnabled);
  return (
    <View style={[styles.bar, { backgroundColor: theme.surface }]}>
      <ControlButton
        label={mic ? 'Mute' : 'Unmute'}
        icon={mic ? 'mic' : 'mic-off'}
        active={mic}
        levelRing={mic}
        onPress={() => session.toggleMic()}
      />
      <ControlButton
        label={cam ? 'Stop camera' : 'Start camera'}
        icon={cam ? 'videocam' : 'videocam-off'}
        active={cam}
        onPress={() => session.toggleCamera()}
      />
      <ControlButton
        label="Audio"
        icon="volume-high"
        active
        onPress={onAudio}
      />
      <ControlButton label="Panels" icon="albums" active onPress={onPanels} />
      <ControlButton
        label="Leave"
        icon="call"
        active
        destructive
        onPress={() => session.leave()}
      />
    </View>
  );
}

function ControlButton({
  label,
  icon,
  active,
  destructive = false,
  levelRing = false,
  onPress,
}: {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  active: boolean;
  destructive?: boolean;
  /** Shows how loud the user is as a ring around the button. */
  levelRing?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const background = destructive
    ? theme.danger
    : active
      ? theme.surfaceRaised
      : theme.inactive;
  const color = destructive || !active ? '#fff' : theme.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.button, { backgroundColor: background }]}
    >
      <Ionicons
        name={icon}
        size={22}
        color={color}
        style={destructive ? styles.hangUp : undefined}
      />
      {levelRing && <UserLevelRing />}
    </Pressable>
  );
}

/**
 * A ring that thickens and fades in with how loud the user is, as on
 * Android. It reads the level itself, so only the ring re-renders as it
 * changes.
 */
function UserLevelRing() {
  const theme = useTheme();
  const level = useSessionState((s) => Math.min(Math.max(s.userLevel, 0), 1));
  return (
    <View
      pointerEvents="none"
      style={[
        styles.ring,
        {
          borderColor: theme.accent,
          borderWidth: 2 + 4 * level,
          opacity: level,
        },
      ]}
    />
  );
}

/** Where the bot's audio can play, such as the speaker or a headset. */
function AudioOutputs({ onSelected }: { onSelected: () => void }) {
  const theme = useTheme();
  const session = useSession();
  const devices = useSessionState((s) => s.audioDevices);
  const selected = useSessionState((s) => s.selectedAudio);
  if (devices.length === 0) {
    return (
      <View style={styles.noDevices}>
        <Ionicons
          name="volume-mute-outline"
          size={40}
          color={theme.secondaryText}
        />
        <Text style={[styles.noDevicesText, { color: theme.secondaryText }]}>
          No audio devices
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.devices, { backgroundColor: theme.surface }]}>
      {devices.map((device, index) => (
        <Pressable
          key={device.deviceId}
          onPress={() => {
            session.selectAudio(device.deviceId);
            onSelected();
          }}
          style={[
            styles.device,
            index > 0 && {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderColor: theme.border,
            },
          ]}
        >
          <Text style={[styles.deviceName, { color: theme.text }]}>
            {deviceName(device.label || device.deviceId)}
          </Text>
          {device.deviceId === selected && (
            <Ionicons name="checkmark" size={20} color={theme.accent} />
          )}
        </Pressable>
      ))}
    </View>
  );
}

/** Daily names the phone's audio routes in capitals, such as `WIRED_OR_EARPIECE`. */
function deviceName(name: string): string {
  if (!/^[A-Z_]+$/.test(name)) return name;
  const words = name.toLowerCase().replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function Sheet({
  title,
  visible,
  onClose,
  children,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView
        // An iOS page sheet starts below the status bar; Android's modal fills
        // the screen.
        edges={
          Platform.OS === 'ios'
            ? ['bottom', 'left', 'right']
            : ['top', 'bottom', 'left', 'right']
        }
        style={[styles.sheet, { backgroundColor: theme.background }]}
      >
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: theme.text }]}>
            {title}
          </Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
            <Text style={[styles.sheetDone, { color: theme.accent }]}>
              Done
            </Text>
          </Pressable>
        </View>
        {children}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  ring: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  top: {
    position: 'absolute',
    left: 16,
    right: 16,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  chipTransport: {
    fontSize: 13,
    fontWeight: '600',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  chipState: {
    fontSize: 13,
  },
  local: {
    width: 96,
    height: 128,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  localVideo: {
    flex: 1,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
  },
  caption: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  captionText: {
    color: '#fff',
    fontSize: 19,
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    overflow: 'hidden',
  },
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 40,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  button: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hangUp: {
    transform: [{ rotate: '135deg' }],
  },
  noDevices: {
    alignItems: 'center',
    paddingTop: 48,
    gap: 8,
  },
  noDevicesText: {
    fontSize: 17,
  },
  devices: {
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  device: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  deviceName: {
    fontSize: 17,
  },
  sheet: {
    flex: 1,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  sheetDone: {
    fontSize: 17,
    fontWeight: '600',
  },
});
