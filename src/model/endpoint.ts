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
 * The runner's base URL, without the page or endpoint it may end in. Accepts
 * `host:port`, a base URL, or the `/client`, `/start` or `/status` URL.
 */
function baseUrl(url: string): string | undefined {
  let base = url.trim();
  if (!base.includes('://')) base = `http://${base}`;
  base = base.replace(/\/+$/, '');
  for (const suffix of ['/start', '/client', '/status']) {
    if (base.endsWith(suffix)) base = base.slice(0, -suffix.length);
  }
  base = base.replace(/\/+$/, '');
  return /^https?:\/\/[^/\s?#]+(\/[^\s]*)?$/i.test(base) ? base : undefined;
}

/** The bot's `/start` endpoint, or undefined when `url` isn't a bot URL. */
export function startUrl(url: string): string | undefined {
  const base = baseUrl(url);
  return base && `${base}/start`;
}

/**
 * The runner's `/status` endpoint, which lists the transports the bot was
 * started with, the way the web prebuilt reads them.
 */
export function statusUrl(url: string): string | undefined {
  const base = baseUrl(url);
  return base && `${base}/status`;
}

/**
 * The transports both the bot and the app support, from a `/status` answer
 * such as `{"status": "ready", "transports": ["webrtc", "daily"]}`, in the
 * app's order. Undefined when the answer lists none.
 */
export function supportedTransports(
  status: unknown
): { supported: TransportKind[]; offered: string[] } | undefined {
  const listed =
    typeof status === 'object' && status !== null
      ? (status as Record<string, unknown>).transports
      : undefined;
  if (!Array.isArray(listed)) return undefined;
  const offered = listed.filter(
    (name): name is string => typeof name === 'string'
  );
  const kinds = new Set(offered.map(transportNamed));
  return {
    supported: TRANSPORTS.filter((kind) => kinds.has(kind)),
    offered,
  };
}

/**
 * The transport to connect with, without asking: the one named (by a link or
 * a recent bot) if supported, or the only one supported. Undefined when the
 * user has to pick from `supported`.
 */
export function chooseTransport(
  supported: TransportKind[],
  named?: TransportKind
): TransportKind | undefined {
  if (named && supported.includes(named)) return named;
  if (supported.length === 1) return supported[0];
  return undefined;
}

/** A bot to reach, before its transport is known: the transport is set only when a link names one. */
export type BotTarget = {
  url: string;
  transport?: TransportKind;
};

/**
 * Reads what a QR code or a link holds:
 * `pipecat://connect?url=<bot URL>`, with an optional `&transport=<id>` that
 * runners before `/status` add, or a plain bot URL.
 */
export function parseTarget(text: string): BotTarget | undefined {
  const value = text.trim();
  if (!value) return undefined;
  if (value.toLowerCase().startsWith('pipecat:')) {
    if (!isConnectLink(value)) return undefined;
    const query = queryParams(value);
    const url = query.get('url');
    if (!url) return undefined;
    const transport = transportNamed(query.get('transport'));
    return transport ? { url, transport } : { url };
  }
  return { url: value };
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
