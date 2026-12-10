import type { BotOutputData } from '@pipecat-ai/client-js';

/** How the bot's text appears as it speaks. */
export type TextMode = 'karaoke' | 'captions' | 'instant';

export const TEXT_MODES: { mode: TextMode; label: string }[] = [
  // All of the text, the spoken words darker than the rest.
  { mode: 'karaoke', label: 'Karaoke' },
  // Only the words spoken so far.
  { mode: 'captions', label: 'Captions' },
  // All of the text as soon as the bot has it.
  { mode: 'instant', label: 'Instant' },
];

export type UserMessage = {
  kind: 'user';
  id: number;
  text: string;
  final: boolean;
};

/** A sentence, or text of another type, the bot said, and how much of it has been spoken. */
export type BotSegment = {
  segmentId?: number;
  text: string;
  spokenChars: number;
};

export type BotMessage = {
  kind: 'bot';
  id: number;
  segments: BotSegment[];
  /** Whether the bot's response has ended, so its next text starts a new message. */
  ended?: boolean;
};

export type TranscriptItem = UserMessage | BotMessage;

/**
 * The conversation, built from the bot's `user-input` and `bot-output`
 * messages.
 *
 * Sentences arrive before they're spoken. A bot on RTVI 2.0+ reports how far
 * through each sentence the voice is, by segment id; an older bot sends each
 * word as it's spoken instead.
 */
export type Conversation = {
  items: TranscriptItem[];
  nextId: number;
};

export const emptyConversation: Conversation = { items: [], nextId: 0 };

export function addUserInput(
  conversation: Conversation,
  text: string,
  final: boolean
): Conversation {
  const last = conversation.items.at(-1);
  if (last?.kind === 'user' && !last.final) {
    return replaceLast(conversation, { ...last, text, final });
  }
  return append(conversation, (id) => ({ kind: 'user', id, text, final }));
}

export function addBotOutput(
  conversation: Conversation,
  data: BotOutputData
): Conversation {
  switch (data.output_type) {
    case 'word':
      return markWordSpoken(conversation, data.text);
    case 'token':
    case 'expression_sound':
    case 'expression_pause':
    case 'backchannel':
      return conversation;
    default:
      return addText(conversation, data);
  }
}

/**
 * Ends the bot's current message, when its LLM starts a new response, so a
 * response that follows another without the user speaking in between gets a
 * message of its own.
 */
export function endBotMessage(conversation: Conversation): Conversation {
  const last = conversation.items.at(-1);
  if (last?.kind !== 'bot' || last.ended) return conversation;
  return replaceLast(conversation, { ...last, ended: true });
}

/** Marks everything said so far as spoken, for a voice that reports no progress. */
export function markBotStoppedSpeaking(
  conversation: Conversation
): Conversation {
  const last = conversation.items.at(-1);
  if (last?.kind !== 'bot') return conversation;
  return replaceLast(conversation, {
    ...last,
    segments: last.segments.map((segment) =>
      segment.segmentId === undefined
        ? { ...segment, spokenChars: segment.text.length }
        : segment
    ),
  });
}

/** A piece of the bot's text, dimmed while it hasn't been spoken. */
export type TextRun = { text: string; dim: boolean };

/** The bot's text as `mode` shows it. */
export function botText(message: BotMessage, mode: TextMode): TextRun[] {
  const runs: TextRun[] = [];
  message.segments.forEach((segment, index) => {
    const separator = index === 0 ? '' : ' ';
    const spoken = segment.text.slice(0, segment.spokenChars);
    const unspoken = segment.text.slice(segment.spokenChars);
    switch (mode) {
      case 'karaoke':
        runs.push({ text: separator + spoken, dim: false });
        runs.push({ text: unspoken, dim: true });
        break;
      case 'captions':
        if (segment.spokenChars > 0) {
          runs.push({ text: separator + spoken, dim: false });
        }
        break;
      case 'instant':
        runs.push({ text: separator + segment.text, dim: false });
        break;
    }
  });
  return runs.filter((run) => run.text.length > 0);
}

function addText(
  conversation: Conversation,
  data: BotOutputData
): Conversation {
  const spokenChars =
    data.will_be_spoken === false || data.spoken_status === 'completed'
      ? data.text.length
      : (data.spoken_progress?.accumulated_text.length ?? 0);
  const segmentId = data.segment_id ?? undefined;

  const last = conversation.items.at(-1);
  if (last?.kind !== 'bot' || last.ended) {
    return append(conversation, (id) => ({
      kind: 'bot',
      id,
      segments: [{ segmentId, text: data.text, spokenChars }],
    }));
  }
  const index =
    segmentId === undefined
      ? -1
      : last.segments.findIndex((segment) => segment.segmentId === segmentId);
  const segments =
    index < 0
      ? [...last.segments, { segmentId, text: data.text, spokenChars }]
      : last.segments.map((segment, i) =>
          i === index
            ? {
                ...segment,
                spokenChars: Math.max(segment.spokenChars, spokenChars),
              }
            : segment
        );
  return replaceLast(conversation, { ...last, segments });
}

/** Moves the spoken mark past `word`, for a bot that sends words as it speaks them. */
function markWordSpoken(
  conversation: Conversation,
  word: string
): Conversation {
  const last = conversation.items.at(-1);
  if (last?.kind !== 'bot') return conversation;
  const index = last.segments.findIndex(
    (segment) =>
      segment.segmentId === undefined &&
      segment.spokenChars < segment.text.length
  );
  const segment = last.segments[index];
  if (!segment) return conversation;
  const found = segment.text.indexOf(word, segment.spokenChars);
  if (found < 0) return conversation;
  return replaceLast(conversation, {
    ...last,
    segments: last.segments.map((s, i) =>
      i === index ? { ...s, spokenChars: found + word.length } : s
    ),
  });
}

function append(
  conversation: Conversation,
  make: (id: number) => TranscriptItem
): Conversation {
  return {
    items: [...conversation.items, make(conversation.nextId)],
    nextId: conversation.nextId + 1,
  };
}

function replaceLast(
  conversation: Conversation,
  item: TranscriptItem
): Conversation {
  return {
    ...conversation,
    items: [...conversation.items.slice(0, -1), item],
  };
}
