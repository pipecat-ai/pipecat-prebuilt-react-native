import { addEvent, emptyEventLog, filterEvents, oneLine } from '../eventLog';
import { addMetrics, emptyMetrics } from '../metrics';

describe('metrics', () => {
  it('keeps each service latency in milliseconds, and adds up usage', () => {
    let m = addMetrics(emptyMetrics, {
      ttfb: [{ processor: 'OpenAILLMService#0', value: 0.25 }],
      ttfa: [
        {
          processor: 'CartesiaTTSService#0',
          ttfa: 0.4,
          ttfb: 0.3,
          leading_silence: 0.1,
        },
      ],
      tokens: [
        {
          prompt_tokens: 100,
          completion_tokens: 20,
          total_tokens: 120,
        },
      ],
      characters: [{ processor: 'tts', value: 42 }],
      stt_usage: [{ processor: 'stt', value: { audio_seconds: 1.5 } }],
    });
    m = addMetrics(m, {
      ttfb: [{ processor: 'OpenAILLMService#0', value: 0.5 }],
    });

    expect(m.latencies.TTFB).toEqual({ 'OpenAILLMService#0': [250, 500] });
    expect(m.latencies.TTFA).toEqual({ 'CartesiaTTSService#0': [400] });
    expect(m).toMatchObject({
      promptTokens: 100,
      completionTokens: 20,
      ttsCharacters: 42,
      sttSeconds: 1.5,
    });
  });

  it('keeps the last 100 points of a service', () => {
    let m = emptyMetrics;
    for (let i = 0; i < 120; i++) {
      m = addMetrics(m, { processing: [{ processor: 'p', value: i / 1000 }] });
    }
    expect(m.latencies.Processing?.p).toHaveLength(100);
    expect(m.latencies.Processing?.p?.[0]).toBe(20);
  });
});

describe('event log', () => {
  it('describes data as text, and drops events while paused', () => {
    let log = addEvent(emptyEventLog, 'botReady', { version: '2.4.0' });
    log = addEvent(log, 'transportStateChanged', 'ready');
    log = addEvent({ ...log, paused: true }, 'ignored');
    expect(log.events.map((e) => [e.name, e.data])).toEqual([
      ['botReady', '{\n  "version": "2.4.0"\n}'],
      ['transportStateChanged', 'ready'],
    ]);
    expect(oneLine(log.events[0]!.data!)).toBe('{ "version": "2.4.0" }');
  });

  it('filters by name and data', () => {
    let log = addEvent(emptyEventLog, 'botReady', '2.4.0');
    log = addEvent(log, 'userInput', 'hello');
    expect(filterEvents(log.events, 'HELLO').map((e) => e.name)).toEqual([
      'userInput',
    ]);
    expect(filterEvents(log.events, ' ')).toHaveLength(2);
  });
});
