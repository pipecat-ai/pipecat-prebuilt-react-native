export type SessionEvent = {
  id: number;
  time: Date;
  name: string;
  data?: string;
};

const LIMIT = 500;

/** The session's events, newest last, as the Events panel shows them. */
export type EventLog = {
  events: SessionEvent[];
  /** While paused, new events are dropped, so the list holds still to be read. */
  paused: boolean;
  nextId: number;
};

export const emptyEventLog: EventLog = { events: [], paused: false, nextId: 0 };

export function addEvent(
  log: EventLog,
  name: string,
  data?: unknown
): EventLog {
  if (log.paused) return log;
  const event: SessionEvent = {
    id: log.nextId,
    time: new Date(),
    name,
    data: describe(data),
  };
  return {
    ...log,
    events: [...log.events, event].slice(-LIMIT),
    nextId: log.nextId + 1,
  };
}

/** An event's data as the panel shows it: text as is, anything else as JSON. */
export function describe(data: unknown): string | undefined {
  if (data === undefined || data === null) return undefined;
  if (typeof data === 'string') return data;
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return String(data);
  }
}

/** Pretty-printed JSON joined onto one line, for a collapsed row. */
export function oneLine(text: string): string {
  return text
    .split('\n')
    .map((line) => line.trim())
    .join(' ');
}

export function filterEvents(
  events: SessionEvent[],
  filter: string
): SessionEvent[] {
  const query = filter.trim().toLowerCase();
  if (!query) return events;
  return events.filter(
    (event) =>
      event.name.toLowerCase().includes(query) ||
      (event.data?.toLowerCase().includes(query) ?? false)
  );
}
