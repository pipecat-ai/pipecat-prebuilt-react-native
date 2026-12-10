import type { PipecatMetricsData } from '@pipecat-ai/client-js';

/** A latency the bot reports, per service. */
export type LatencyCategory = 'TTFB' | 'TTFA' | 'Processing';

export const LATENCY_CATEGORIES: LatencyCategory[] = [
  'TTFB',
  'TTFA',
  'Processing',
];

const MAX_POINTS = 100;

/**
 * The session's metrics: each service's latencies, in milliseconds, in the
 * order they arrived, and the usage totals.
 */
export type SessionMetrics = {
  /** Latencies by category, then by service. */
  latencies: Partial<Record<LatencyCategory, Record<string, number[]>>>;
  promptTokens: number;
  completionTokens: number;
  ttsCharacters: number;
  sttSeconds: number;
};

export const emptyMetrics: SessionMetrics = {
  latencies: {},
  promptTokens: 0,
  completionTokens: 0,
  ttsCharacters: 0,
  sttSeconds: 0,
};

export function addMetrics(
  metrics: SessionMetrics,
  data: PipecatMetricsData
): SessionMetrics {
  let latencies = metrics.latencies;
  const add = (
    category: LatencyCategory,
    processor: string,
    seconds: number
  ) => {
    const series = latencies[category] ?? {};
    latencies = {
      ...latencies,
      [category]: {
        ...series,
        [processor]: [...(series[processor] ?? []), seconds * 1000].slice(
          -MAX_POINTS
        ),
      },
    };
  };
  data.ttfb?.forEach((m) => add('TTFB', m.processor, m.value));
  data.ttfa?.forEach((m) => add('TTFA', m.processor, m.ttfa));
  data.processing?.forEach((m) => add('Processing', m.processor, m.value));

  const sum = <T>(items: T[] | undefined, value: (item: T) => number) =>
    (items ?? []).reduce((total, item) => total + value(item), 0);
  return {
    latencies,
    promptTokens:
      metrics.promptTokens + sum(data.tokens, (t) => t.prompt_tokens),
    completionTokens:
      metrics.completionTokens + sum(data.tokens, (t) => t.completion_tokens),
    ttsCharacters: metrics.ttsCharacters + sum(data.characters, (c) => c.value),
    sttSeconds:
      metrics.sttSeconds + sum(data.stt_usage, (u) => u.value.audio_seconds),
  };
}
