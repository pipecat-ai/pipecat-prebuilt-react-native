import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import type { LatencyCategory } from '../model/metrics';
import { useTheme } from '../theme';

const COLORS = [
  '#3b82f6',
  '#f97316',
  '#22c55e',
  '#a855f7',
  '#ef4444',
  '#14b8a6',
];
const HEIGHT = 160;
const PADDING = 8;

type Props = {
  category: LatencyCategory;
  /** Each service's latencies, in milliseconds, in the order they arrived. */
  series: Record<string, number[]>;
};

/** One line per service, by turn, with each service's latest latency below. */
export function LatencyChart({ category, series }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const services = Object.keys(series).sort();
  const values = services.flatMap((service) => series[service] ?? []);
  const max = Math.max(...values, 1);
  const turns = Math.max(...services.map((s) => series[s]?.length ?? 0), 2);

  const x = (index: number) =>
    PADDING + (index / (turns - 1)) * (width - PADDING * 2);
  const y = (value: number) =>
    PADDING + (1 - value / max) * (HEIGHT - PADDING * 2);

  return (
    <View style={styles.chart}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>{category}</Text>
        <Text style={[styles.scale, { color: theme.secondaryText }]}>
          up to {Math.round(max)} ms
        </Text>
      </View>
      <View
        style={[styles.plot, { backgroundColor: theme.surface }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {[0.25, 0.5, 0.75].map((fraction) => (
              <Line
                key={fraction}
                x1={PADDING}
                x2={width - PADDING}
                y1={y(max * fraction)}
                y2={y(max * fraction)}
                stroke={theme.border}
                strokeWidth={StyleSheet.hairlineWidth}
              />
            ))}
            {services.map((service, s) => {
              const points = series[service] ?? [];
              const color = COLORS[s % COLORS.length];
              return [
                <Polyline
                  key={`${service}-line`}
                  points={points.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                />,
                ...points.map((v, i) => (
                  <Circle
                    key={`${service}-${i}`}
                    cx={x(i)}
                    cy={y(v)}
                    r={2.5}
                    fill={color}
                  />
                )),
              ];
            })}
          </Svg>
        )}
      </View>
      {services.map((service, s) => {
        const last = series[service]?.at(-1);
        return (
          <View key={service} style={styles.legend}>
            <View
              style={[
                styles.swatch,
                { backgroundColor: COLORS[s % COLORS.length] },
              ]}
            />
            <Text
              style={[styles.service, { color: theme.text }]}
              numberOfLines={1}
            >
              {service}
            </Text>
            {last !== undefined && (
              <Text style={[styles.last, { color: theme.secondaryText }]}>
                last {Math.round(last)} ms
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  scale: {
    fontSize: 12,
  },
  plot: {
    height: HEIGHT,
    borderRadius: 10,
    overflow: 'hidden',
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  service: {
    flex: 1,
    fontSize: 12,
  },
  last: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
