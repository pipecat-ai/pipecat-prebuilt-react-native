import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { TEXT_MODES } from '../model/conversation';
import { transportLabel } from '../model/endpoint';
import { filterEvents, oneLine, type SessionEvent } from '../model/eventLog';
import { LATENCY_CATEGORIES } from '../model/metrics';
import { useSession, useSessionState, useTheme } from '../theme';
import { TranscriptList } from './Conversation';
import { LatencyChart } from './LatencyChart';
import { Segmented } from './Segmented';

type Panel = 'conversation' | 'metrics' | 'events' | 'info';

const PANELS: { value: Panel; label: string }[] = [
  { value: 'conversation', label: 'Conversation' },
  { value: 'metrics', label: 'Metrics' },
  { value: 'events', label: 'Events' },
  { value: 'info', label: 'Info' },
];

/** The web console's panes, in a sheet over the session. */
export function Panels() {
  const [panel, setPanel] = useState<Panel>('conversation');
  return (
    <View style={styles.panels}>
      <View style={styles.picker}>
        <Segmented options={PANELS} value={panel} onChange={setPanel} />
      </View>
      {panel === 'conversation' && <ConversationPanel />}
      {panel === 'metrics' && <MetricsPanel />}
      {panel === 'events' && <EventsPanel />}
      {panel === 'info' && <InfoPanel />}
    </View>
  );
}

function ConversationPanel() {
  const theme = useTheme();
  const session = useSession();
  const mode = useSessionState((s) => s.textMode);
  return (
    <View style={styles.fill}>
      <View style={styles.modeRow}>
        <Text style={[styles.secondary, { color: theme.secondaryText }]}>
          Bot text
        </Text>
        <View style={styles.modePicker}>
          <Segmented
            options={TEXT_MODES.map(({ mode: value, label }) => ({
              value,
              label,
            }))}
            value={mode}
            onChange={(value) => session.setTextMode(value)}
          />
        </View>
      </View>
      <TranscriptList bottomPadding={24} />
    </View>
  );
}

function MetricsPanel() {
  const theme = useTheme();
  const metrics = useSessionState((s) => s.metrics);
  const [usage, setUsage] = useState(false);
  const hasLatencies = LATENCY_CATEGORIES.some(
    (category) => Object.keys(metrics.latencies[category] ?? {}).length > 0
  );

  return (
    <ScrollView contentContainerStyle={styles.metrics}>
      <Segmented
        options={[
          { value: 'performance', label: 'Performance' },
          { value: 'usage', label: 'Usage' },
        ]}
        value={usage ? 'usage' : 'performance'}
        onChange={(value) => setUsage(value === 'usage')}
      />
      {usage ? (
        <View>
          <UsageRow
            label="Prompt tokens"
            value={String(metrics.promptTokens)}
          />
          <UsageRow
            label="Completion tokens"
            value={String(metrics.completionTokens)}
          />
          <UsageRow
            label="TTS characters"
            value={String(metrics.ttsCharacters)}
          />
          <UsageRow
            label="STT audio"
            value={`${metrics.sttSeconds.toFixed(1)} s`}
          />
        </View>
      ) : hasLatencies ? (
        LATENCY_CATEGORIES.map((category) => {
          const series = metrics.latencies[category];
          return series && Object.keys(series).length > 0 ? (
            <LatencyChart key={category} category={category} series={series} />
          ) : null;
        })
      ) : (
        <View style={styles.empty}>
          <Ionicons
            name="analytics-outline"
            size={40}
            color={theme.secondaryText}
          />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            No metrics yet
          </Text>
          <Text style={[styles.secondary, { color: theme.secondaryText }]}>
            The bot sends metrics when its pipeline enables them.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function UsageRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.usageRow, { borderColor: theme.border }]}>
      <Text style={[styles.body, { color: theme.text }]}>{label}</Text>
      <Text
        style={[styles.body, styles.number, { color: theme.secondaryText }]}
      >
        {value}
      </Text>
    </View>
  );
}

function EventsPanel() {
  const theme = useTheme();
  const session = useSession();
  const events = useSessionState((s) => s.events.events);
  const paused = useSessionState((s) => s.events.paused);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const shown = useMemo(
    () => filterEvents(events, filter).slice().reverse(),
    [events, filter]
  );

  const toggle = (id: number) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <View style={styles.fill}>
      <View style={styles.eventsBar}>
        <TextInput
          value={filter}
          onChangeText={setFilter}
          placeholder="Filter events"
          placeholderTextColor={theme.secondaryText}
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.filter,
            { backgroundColor: theme.surfaceRaised, color: theme.text },
          ]}
        />
        <Pressable
          onPress={() => session.setEventsPaused(!paused)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={paused ? 'Resume' : 'Pause'}
        >
          <Ionicons
            name={paused ? 'play' : 'pause'}
            size={22}
            color={theme.accent}
          />
        </Pressable>
        <Pressable
          onPress={() => session.clearEvents()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Clear"
        >
          <Ionicons name="trash-outline" size={22} color={theme.danger} />
        </Pressable>
      </View>
      <FlatList
        data={shown}
        keyExtractor={(event) => String(event.id)}
        renderItem={({ item }) => (
          <EventRow
            event={item}
            expanded={expanded.has(item.id)}
            onPress={() => toggle(item.id)}
          />
        )}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: theme.border }]} />
        )}
      />
    </View>
  );
}

function EventRow({
  event,
  expanded,
  onPress,
}: {
  event: SessionEvent;
  expanded: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={() => event.data && Clipboard.setStringAsync(event.data)}
      style={styles.event}
    >
      <View style={styles.eventHeader}>
        <Text style={[styles.mono, styles.eventName, { color: theme.text }]}>
          {event.name}
        </Text>
        <Text style={[styles.time, { color: theme.secondaryText }]}>
          {formatTime(event.time)}
        </Text>
      </View>
      {event.data !== undefined && (
        <Text
          style={[
            styles.mono,
            styles.eventData,
            { color: theme.secondaryText },
          ]}
          numberOfLines={expanded ? undefined : 1}
        >
          {expanded ? event.data : oneLine(event.data)}
        </Text>
      )}
    </Pressable>
  );
}

function InfoPanel() {
  const endpoint = useSessionState((s) => s.endpoint);
  const transportState = useSessionState((s) => s.transportState);
  const botReady = useSessionState((s) => s.botReady);
  const about =
    typeof botReady?.about === 'object' && botReady.about !== null
      ? (botReady.about as Record<string, unknown>)
      : undefined;
  const capabilities = botReady?.capabilities;
  const enabled = capabilities
    ? (
        [
          ['audio in', capabilities.audio_in],
          ['audio out', capabilities.audio_out],
          ['video in', capabilities.video_in],
          ['video out', capabilities.video_out],
          ['screen in', capabilities.screen_in],
          ['metrics', capabilities.metrics],
        ] as const
      )
        .filter(([, on]) => on)
        .map(([name]) => name)
    : undefined;

  return (
    <ScrollView contentContainerStyle={styles.info}>
      <InfoSection title="Session">
        {endpoint && <InfoRow label="Bot" value={endpoint.url} />}
        {endpoint && (
          <InfoRow
            label="Transport"
            value={transportLabel(endpoint.transport)}
          />
        )}
        <InfoRow label="State" value={transportState} />
      </InfoSection>
      {botReady && (
        <InfoSection title="Bot">
          <InfoRow label="RTVI version" value={botReady.version} />
          {enabled && (
            <InfoRow
              label="Capabilities"
              value={enabled.length ? enabled.join(', ') : 'none'}
            />
          )}
        </InfoSection>
      )}
      {about && Object.keys(about).length > 0 && (
        <InfoSection title="About">
          {Object.keys(about)
            .sort()
            .map((key) => (
              <InfoRow
                key={key}
                label={key}
                value={describeValue(about[key])}
              />
            ))}
        </InfoSection>
      )}
    </ScrollView>
  );
}

function InfoSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View>
      <Text style={[styles.sectionTitle, { color: theme.secondaryText }]}>
        {title.toUpperCase()}
      </Text>
      <View style={[styles.group, { backgroundColor: theme.surface }]}>
        {children}
      </View>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.infoRow, { borderColor: theme.border }]}>
      <Text style={[styles.body, { color: theme.text }]}>{label}</Text>
      <Text
        selectable
        style={[styles.body, styles.infoValue, { color: theme.secondaryText }]}
      >
        {value}
      </Text>
    </View>
  );
}

function describeValue(value: unknown): string {
  if (value === undefined || value === null) return '–';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  return JSON.stringify(value);
}

function formatTime(time: Date): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, '0');
  return `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(
    time.getSeconds()
  )}.${pad(time.getMilliseconds(), 3)}`;
}

const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

const styles = StyleSheet.create({
  panels: {
    flex: 1,
  },
  picker: {
    padding: 16,
  },
  fill: {
    flex: 1,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 12,
  },
  modePicker: {
    flex: 1,
    maxWidth: 280,
  },
  secondary: {
    fontSize: 14,
    textAlign: 'center',
  },
  metrics: {
    padding: 16,
    gap: 20,
  },
  usageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: {
    fontSize: 16,
  },
  number: {
    fontVariant: ['tabular-nums'],
  },
  empty: {
    alignItems: 'center',
    paddingTop: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  eventsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  filter: {
    flex: 1,
    fontSize: 15,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  event: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    gap: 3,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  mono: {
    fontFamily: mono,
  },
  eventName: {
    fontSize: 14,
  },
  time: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  eventData: {
    fontSize: 12,
  },
  info: {
    padding: 16,
    gap: 20,
  },
  sectionTitle: {
    fontSize: 13,
    marginLeft: 16,
    marginBottom: 6,
  },
  group: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoValue: {
    flexShrink: 1,
    textAlign: 'right',
  },
});
