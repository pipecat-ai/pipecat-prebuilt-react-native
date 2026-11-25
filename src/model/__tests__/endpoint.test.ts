import { parseEndpoint, startUrl, transportNamed } from '../endpoint';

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

describe('parseEndpoint', () => {
  it('reads a pipecat link with its transport', () => {
    expect(
      parseEndpoint(
        'pipecat://connect?url=http%3A%2F%2F192.168.1.20%3A7860&transport=daily',
        'smallwebrtc'
      )
    ).toEqual({ url: 'http://192.168.1.20:7860', transport: 'daily' });
  });

  it('reads the runner name for SmallWebRTC', () => {
    expect(
      parseEndpoint(
        'pipecat://connect?url=http://10.0.2.2:7860&transport=webrtc',
        'daily'
      )
    ).toEqual({ url: 'http://10.0.2.2:7860', transport: 'smallwebrtc' });
  });

  it('uses the fallback transport when the link names none', () => {
    expect(
      parseEndpoint('pipecat://connect?url=http://10.0.2.2:7860', 'daily')
    ).toEqual({ url: 'http://10.0.2.2:7860', transport: 'daily' });
  });

  it('reads a plain bot URL', () => {
    expect(parseEndpoint(' 192.168.1.20:7860 ', 'smallwebrtc')).toEqual({
      url: '192.168.1.20:7860',
      transport: 'smallwebrtc',
    });
  });

  it('rejects other pipecat links', () => {
    expect(
      parseEndpoint(
        'pipecat://expo-development-client/?url=http%3A%2F%2F192.168.1.15%3A8081',
        'daily'
      )
    ).toBeUndefined();
  });

  it('rejects a link without a URL, and empty text', () => {
    expect(
      parseEndpoint('pipecat://connect?transport=daily', 'daily')
    ).toBeUndefined();
    expect(parseEndpoint('  ', 'daily')).toBeUndefined();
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
