import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { botText, type BotMessage, type TextMode } from '../model/conversation';
import { useSessionState, useTheme } from '../theme';

/** The bot's text as `mode` shows it, unspoken words dimmed. */
export function BotText({
  message,
  mode,
  style,
  dimColor,
}: {
  message: BotMessage;
  mode: TextMode;
  style?: object;
  dimColor: string;
}) {
  return (
    <Text style={style} selectable>
      {botText(message, mode).map((run, index) => (
        <Text key={index} style={run.dim ? { color: dimColor } : undefined}>
          {run.text}
        </Text>
      ))}
    </Text>
  );
}

/** The conversation as chat bubbles, kept scrolled to the newest message. */
export function TranscriptList({
  bottomPadding = 0,
}: {
  bottomPadding?: number;
}) {
  const theme = useTheme();
  const items = useSessionState((s) => s.conversation.items);
  const mode = useSessionState((s) => s.textMode);
  const scroll = useRef<ScrollView>(null);

  return (
    <ScrollView
      ref={scroll}
      style={styles.list}
      contentContainerStyle={[
        styles.listContent,
        { paddingBottom: bottomPadding },
      ]}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={() =>
        scroll.current?.scrollToEnd({ animated: true })
      }
    >
      {items.map((item) =>
        item.kind === 'user' ? (
          <View key={item.id} style={[styles.bubbleRow, styles.userRow]}>
            <Text
              selectable
              style={[
                styles.bubble,
                {
                  backgroundColor: theme.accent,
                  color: theme.onAccent,
                  opacity: item.final ? 1 : 0.6,
                },
              ]}
            >
              {item.text}
            </Text>
          </View>
        ) : botText(item, mode).length > 0 ? (
          <View key={item.id} style={styles.bubbleRow}>
            <BotText
              message={item}
              mode={mode}
              dimColor={theme.secondaryText}
              style={[
                styles.bubble,
                { backgroundColor: theme.surfaceRaised, color: theme.text },
              ]}
            />
          </View>
        ) : null
      )}
    </ScrollView>
  );
}

/** A field to type to the bot, as the web prebuilt's text input. */
export function MessageInput({ onSend }: { onSend: (text: string) => void }) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const message = text.trim();

  const send = () => {
    if (!message) return;
    onSend(message);
    setText('');
  };

  return (
    <View style={styles.inputRow}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Type a message"
        placeholderTextColor={theme.secondaryText}
        multiline
        submitBehavior="submit"
        returnKeyType="send"
        onSubmitEditing={send}
        style={[
          styles.input,
          { backgroundColor: theme.surfaceRaised, color: theme.text },
        ]}
      />
      <Pressable
        onPress={send}
        disabled={!message}
        accessibilityRole="button"
        accessibilityLabel="Send"
      >
        <Ionicons
          name="arrow-up-circle"
          size={38}
          color={message ? theme.accent : theme.inactive}
        />
      </Pressable>
    </View>
  );
}

const WEIGHTS = [0.45, 0.7, 0.9, 1, 0.9, 0.7, 0.45];

/** Bars that follow the bot's voice. While the bot speaks without reporting a level, they pulse. */
export function BotVisualizer() {
  const theme = useTheme();
  const level = useSessionState((s) => s.botLevel);
  const speaking = useSessionState((s) => s.botSpeaking);
  const [phase, setPhase] = useState(0);
  const [heights] = useState(() => WEIGHTS.map(() => new Animated.Value(8)));
  const pulsing = speaking && level <= 0.01;

  useEffect(() => {
    if (!pulsing) return;
    const timer = setInterval(() => setPhase((p) => p + 1), 90);
    return () => clearInterval(timer);
  }, [pulsing]);

  useEffect(() => {
    const animations = WEIGHTS.map((weight, index) => {
      const pulse = pulsing ? 0.35 + 0.3 * Math.sin(phase * 0.7 + index) : 0;
      const amount = Math.min(Math.max(level * 4, pulse), 1);
      return Animated.timing(heights[index]!, {
        toValue: 8 + 56 * amount * weight,
        duration: 100,
        useNativeDriver: false,
      });
    });
    Animated.parallel(animations).start();
  }, [level, pulsing, phase, heights]);

  return (
    <View
      style={styles.visualizer}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {heights.map((height, index) => (
        <Animated.View
          key={index}
          style={[styles.bar, { height, backgroundColor: theme.accent }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  bubbleRow: {
    flexDirection: 'row',
    paddingRight: 48,
  },
  userRow: {
    justifyContent: 'flex-end',
    paddingRight: 0,
    paddingLeft: 48,
  },
  bubble: {
    fontSize: 16,
    lineHeight: 22,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    overflow: 'hidden',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    maxHeight: 110,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  visualizer: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bar: {
    width: 8,
    borderRadius: 4,
  },
});
