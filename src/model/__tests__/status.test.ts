import { fetchBotTransports } from '../status';

function respond(body: unknown, ok = true): typeof fetch {
  return jest.fn(async () => ({ ok, json: async () => body })) as never;
}

describe('fetchBotTransports', () => {
  it("asks the runner's /status and keeps what the app supports", async () => {
    const fetchImpl = respond({ status: 'ready', transports: ['webrtc'] });
    await expect(
      fetchBotTransports('192.168.1.20:7860', fetchImpl)
    ).resolves.toEqual({
      known: true,
      supported: ['smallwebrtc'],
      offered: ['webrtc'],
    });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://192.168.1.20:7860/status',
      expect.anything()
    );
  });

  it.each([
    ['an error status', respond({}, false)],
    ['an answer with no list', respond({ status: 'ok' })],
    [
      'a failed request',
      jest.fn(async () => {
        throw new TypeError('Network request failed');
      }) as never,
    ],
  ])('offers every app transport after %s', async (_, fetchImpl) => {
    await expect(
      fetchBotTransports('http://bot.example.com', fetchImpl)
    ).resolves.toEqual({ known: false, supported: ['smallwebrtc', 'daily'] });
  });

  it('gives up on a runner that does not answer in time', async () => {
    const hang: typeof fetch = ((_: string, init: RequestInit) =>
      new Promise((_resolve, reject) =>
        init.signal?.addEventListener('abort', () =>
          reject(new Error('aborted'))
        )
      )) as never;
    await expect(
      fetchBotTransports('http://10.0.2.2:7860', hang, 10)
    ).resolves.toEqual({ known: false, supported: ['smallwebrtc', 'daily'] });
  });
});
