import AsyncStorage from '@react-native-async-storage/async-storage';

import { type BotEndpoint, sameEndpoint, transportNamed } from './endpoint';

const KEY = 'recentBots';
const LIMIT = 5;

/**
 * The bots connected to most recently, newest first: one entry per URL and
 * transport, so a bot used with both transports is listed twice. The app
 * checks an entry's transport against the bot's `/status` before connecting.
 */
export async function loadRecentBots(): Promise<BotEndpoint[]> {
  try {
    const stored = await AsyncStorage.getItem(KEY);
    const bots: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(bots) ? bots.flatMap(readEndpoint) : [];
  } catch {
    return [];
  }
}

/** Puts `endpoint` first, and returns the list as it now stands. */
export function withRecentBot(
  bots: BotEndpoint[],
  endpoint: BotEndpoint
): BotEndpoint[] {
  return [endpoint, ...bots.filter((b) => !sameEndpoint(b, endpoint))].slice(
    0,
    LIMIT
  );
}

export function withoutRecentBot(
  bots: BotEndpoint[],
  endpoint: BotEndpoint
): BotEndpoint[] {
  return bots.filter((b) => !sameEndpoint(b, endpoint));
}

export async function saveRecentBots(bots: BotEndpoint[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(bots));
  } catch {
    // The list is a convenience: losing it loses nothing else.
  }
}

function readEndpoint(value: unknown): BotEndpoint[] {
  if (typeof value !== 'object' || value === null) return [];
  const { url, transport } = value as Record<string, unknown>;
  const kind = transportNamed(typeof transport === 'string' ? transport : null);
  return typeof url === 'string' && kind ? [{ url, transport: kind }] : [];
}
