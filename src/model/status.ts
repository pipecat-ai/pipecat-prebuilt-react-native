import {
  statusUrl,
  supportedTransports,
  TRANSPORTS,
  type TransportKind,
} from './endpoint';

/** How long to wait for `/status` before treating the server as one without it. */
const TIMEOUT_MS = 4000;

export type BotTransports =
  /** The runner listed its transports: those the app supports too, and every one it named. */
  | { known: true; supported: TransportKind[]; offered: string[] }
  /** No usable `/status`, as from a server other than Pipecat's runner: any of the app's transports may work. */
  | { known: false; supported: TransportKind[] };

/**
 * Asks the bot's runner which transports it was started with, as the web
 * prebuilt does. Never rejects: a server without `/status` gets every
 * transport the app supports.
 */
export async function fetchBotTransports(
  url: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = TIMEOUT_MS
): Promise<BotTransports> {
  const unknown: BotTransports = { known: false, supported: [...TRANSPORTS] };
  const endpoint = statusUrl(url);
  if (!endpoint) return unknown;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(endpoint, { signal: controller.signal });
    if (!response.ok) return unknown;
    const listed = supportedTransports(await response.json());
    return listed ? { known: true, ...listed } : unknown;
  } catch {
    return unknown;
  } finally {
    clearTimeout(timer);
  }
}
