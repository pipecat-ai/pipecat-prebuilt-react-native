/**
 * A transport the app connects with. Each one starts the bot with the
 * `/start` body the web prebuilt sends for it, so a bot that works with
 * `/client` works with the app.
 */
export type TransportKind = 'smallwebrtc' | 'daily';

export const TRANSPORTS: TransportKind[] = ['smallwebrtc', 'daily'];

export function transportLabel(kind: TransportKind): string {
  return kind === 'daily' ? 'Daily' : 'SmallWebRTC';
}

/**
 * Reads a transport by its id, or by `webrtc`, the name Pipecat's runner gives
 * SmallWebRTC.
 */
export function transportNamed(
  name: string | null | undefined
): TransportKind | undefined {
  const value = name?.toLowerCase();
  if (value === 'webrtc') return 'smallwebrtc';
  return TRANSPORTS.find((kind) => kind === value);
}

export function startRequestData(
  kind: TransportKind
): Record<string, string | boolean> {
  return kind === 'daily'
    ? { transport: 'daily', createDailyRoom: true }
    : { transport: 'webrtc', enableDefaultIceServers: true };
}

/** A bot to connect to: the address its runner listens on, and the transport to use. */
export type BotEndpoint = {
  url: string;
  transport: TransportKind;
};

export function sameEndpoint(a: BotEndpoint, b: BotEndpoint): boolean {
  return a.url === b.url && a.transport === b.transport;
}

/**
 * The bot's `/start` endpoint. Accepts `host:port`, a base URL, or the
 * `/client` page's URL.
 */
export function startUrl(url: string): string | undefined {
  let base = url.trim();
  if (!base.includes('://')) base = `http://${base}`;
  base = base.replace(/\/+$/, '');
  for (const suffix of ['/start', '/client']) {
    if (base.endsWith(suffix)) base = base.slice(0, -suffix.length);
  }
  base = base.replace(/\/+$/, '');
  return /^https?:\/\/[^/\s?#]+(\/[^\s]*)?$/i.test(base)
    ? `${base}/start`
    : undefined;
}

/**
 * Reads what a QR code or a link holds:
 * `pipecat://connect?url=<bot URL>&transport=<id>`, or a plain bot URL,
 * connected with `fallback`.
 */
export function parseEndpoint(
  text: string,
  fallback: TransportKind
): BotEndpoint | undefined {
  const value = text.trim();
  if (!value) return undefined;
  if (value.toLowerCase().startsWith('pipecat:')) {
    if (!isConnectLink(value)) return undefined;
    const query = queryParams(value);
    const url = query.get('url');
    if (!url) return undefined;
    return {
      url,
      transport: transportNamed(query.get('transport')) ?? fallback,
    };
  }
  return { url: value, transport: fallback };
}

/** Whether `link` is a `pipecat://connect` link, the kind that names a bot. */
export function isConnectLink(link: string): boolean {
  return /^pipecat:\/\/connect(?=[/?#]|$)/i.test(link.trim());
}

/** A link's query parameters, decoded. */
function queryParams(link: string): Map<string, string> {
  const params = new Map<string, string>();
  const start = link.indexOf('?');
  if (start < 0) return params;
  const query = link.slice(start + 1).split('#')[0] ?? '';
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const [key = '', ...rest] = pair.split('=');
    const decode = (part: string) => {
      try {
        return decodeURIComponent(part.replace(/\+/g, ' '));
      } catch {
        return part;
      }
    };
    params.set(decode(key), decode(rest.join('=')));
  }
  return params;
}
