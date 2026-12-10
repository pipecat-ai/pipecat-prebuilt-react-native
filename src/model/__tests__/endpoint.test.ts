import {
  chooseTransport,
  parseTarget,
  startUrl,
  statusUrl,
  supportedTransports,
  transportNamed,
} from '../endpoint';

describe('startUrl', () => {
  it.each([
    ['192.168.1.20:7860', 'http://192.168.1.20:7860/start'],
    ['http://192.168.1.20:7860/', 'http://192.168.1.20:7860/start'],
    ['http://localhost:7860/client', 'http://localhost:7860/start'],
    ['https://bot.example.com/start', 'https://bot.example.com/start'],
    ['https://example.com/bots/one/', 'https://example.com/bots/one/start'],
  ])('reads %s', (url, expected) => {
    expect(startUrl(url)).toBe(expected);
  });

  it.each(['', 'http://', 'not a url'])('rejects %j', (url) => {
    expect(startUrl(url)).toBeUndefined();
  });
});

describe('statusUrl', () => {
  it.each([
    ['192.168.1.20:7860', 'http://192.168.1.20:7860/status'],
    ['http://localhost:7860/client', 'http://localhost:7860/status'],
    ['https://bot.example.com/start', 'https://bot.example.com/status'],
  ])('reads %s', (url, expected) => {
    expect(statusUrl(url)).toBe(expected);
  });

  it('rejects text that is no URL', () => {
    expect(statusUrl('not a url')).toBeUndefined();
  });
});

describe('supportedTransports', () => {
  it('keeps the transports the app supports, in its order', () => {
    expect(
      supportedTransports({
        status: 'ready',
        transports: ['daily', 'livekit', 'webrtc'],
      })
    ).toEqual({
      supported: ['smallwebrtc', 'daily'],
      offered: ['daily', 'livekit', 'webrtc'],
    });
  });

  it('reports a bot whose transports the app does not support', () => {
    expect(supportedTransports({ transports: ['livekit'] })).toEqual({
      supported: [],
      offered: ['livekit'],
    });
  });

  it.each([null, 'ready', {}, { status: 'Bot started with twilio' }])(
    'reads no list from %j',
    (status) => {
      expect(supportedTransports(status)).toBeUndefined();
    }
  );
});

describe('chooseTransport', () => {
  const both = ['smallwebrtc', 'daily'] as const;

  it('uses the transport named, if supported', () => {
    expect(chooseTransport([...both], 'daily')).toBe('daily');
    expect(chooseTransport(['smallwebrtc'], 'daily')).toBe('smallwebrtc');
  });

  it('uses the only supported transport', () => {
    expect(chooseTransport(['daily'])).toBe('daily');
  });

  it('leaves the choice to the user otherwise', () => {
    expect(chooseTransport([...both])).toBeUndefined();
  });
});

describe('parseTarget', () => {
  it('reads a pipecat link without a transport', () => {
    expect(
      parseTarget('pipecat://connect?url=http%3A%2F%2F192.168.1.20%3A7860')
    ).toEqual({ url: 'http://192.168.1.20:7860' });
  });

  it('reads the transport older runners add, by either name', () => {
    expect(
      parseTarget('pipecat://connect?url=http://10.0.2.2:7860&transport=daily')
    ).toEqual({ url: 'http://10.0.2.2:7860', transport: 'daily' });
    expect(
      parseTarget('pipecat://connect?url=http://10.0.2.2:7860&transport=webrtc')
    ).toEqual({ url: 'http://10.0.2.2:7860', transport: 'smallwebrtc' });
  });

  it('reads a plain bot URL', () => {
    expect(parseTarget(' 192.168.1.20:7860 ')).toEqual({
      url: '192.168.1.20:7860',
    });
  });

  it('rejects other pipecat links', () => {
    expect(
      parseTarget(
        'pipecat://expo-development-client/?url=http%3A%2F%2F192.168.1.15%3A8081'
      )
    ).toBeUndefined();
  });

  it('rejects a link without a URL, and empty text', () => {
    expect(parseTarget('pipecat://connect?transport=daily')).toBeUndefined();
    expect(parseTarget('  ')).toBeUndefined();
  });
});

describe('transportNamed', () => {
  it('reads ids, case-insensitively, and nothing else', () => {
    expect(transportNamed('Daily')).toBe('daily');
    expect(transportNamed('smallwebrtc')).toBe('smallwebrtc');
    expect(transportNamed('livekit')).toBeUndefined();
    expect(transportNamed(undefined)).toBeUndefined();
  });
});
