import type { BotOutputData } from '@pipecat-ai/client-js';

import {
  addBotOutput,
  addUserInput,
  type BotMessage,
  botText,
  type Conversation,
  emptyConversation,
  endBotMessage,
  markBotStoppedSpeaking,
} from '../conversation';

const output = (
  data: Partial<BotOutputData> & { text: string }
): BotOutputData => ({ output_type: 'sentence', ...data }) as BotOutputData;

const lastBot = (conversation: Conversation): BotMessage => {
  const last = conversation.items.at(-1);
  if (last?.kind !== 'bot') throw new Error('no bot message');
  return last;
};

describe('user input', () => {
  it('replaces an interim transcription until it is final', () => {
    let c = addUserInput(emptyConversation, 'Hel', false);
    c = addUserInput(c, 'Hello there', true);
    c = addUserInput(c, 'Next', false);
    expect(c.items).toEqual([
      { kind: 'user', id: 0, text: 'Hello there', final: true },
      { kind: 'user', id: 1, text: 'Next', final: false },
    ]);
  });
});

describe('bot output', () => {
  it('tracks how far through each segment the voice is', () => {
    let c = addBotOutput(
      emptyConversation,
      output({
        text: 'Hi there.',
        segment_id: 1,
        will_be_spoken: true,
        spoken_status: 'new',
      })
    );
    c = addBotOutput(
      c,
      output({
        text: 'Hi there.',
        segment_id: 1,
        will_be_spoken: true,
        spoken_status: 'in-progress',
        spoken_progress: { accumulated_text: 'Hi', remaining_text: ' there.' },
      })
    );
    expect(botText(lastBot(c), 'karaoke')).toEqual([
      { text: 'Hi', dim: false },
      { text: ' there.', dim: true },
    ]);
    expect(botText(lastBot(c), 'captions')).toEqual([
      { text: 'Hi', dim: false },
    ]);
    expect(botText(lastBot(c), 'instant')).toEqual([
      { text: 'Hi there.', dim: false },
    ]);

    c = addBotOutput(
      c,
      output({ text: 'Hi there.', segment_id: 1, spoken_status: 'completed' })
    );
    expect(botText(lastBot(c), 'captions')).toEqual([
      { text: 'Hi there.', dim: false },
    ]);
  });

  it('adds sentences of one reply to the same message', () => {
    let c = addBotOutput(
      emptyConversation,
      output({ text: 'One.', segment_id: 1 })
    );
    c = addBotOutput(c, output({ text: 'Two.', segment_id: 2 }));
    expect(c.items).toHaveLength(1);
    expect(botText(lastBot(c), 'instant').map((r) => r.text)).toEqual([
      'One.',
      ' Two.',
    ]);
  });

  it('starts a new message for each LLM response', () => {
    let c = addBotOutput(
      emptyConversation,
      output({ text: 'Hello.', segment_id: 1 })
    );
    c = endBotMessage(c);
    c = addBotOutput(c, output({ text: 'Sorry?', segment_id: 2 }));
    expect(c.items.map((item) => item.kind)).toEqual(['bot', 'bot']);
    expect(endBotMessage(emptyConversation)).toBe(emptyConversation);
  });

  it('follows spoken words for a bot without progress, and finishes on stop', () => {
    let c = addBotOutput(
      emptyConversation,
      output({ text: 'Good morning to you.' })
    );
    c = addBotOutput(c, output({ text: 'morning', output_type: 'word' }));
    expect(lastBot(c).segments[0]?.spokenChars).toBe('Good morning'.length);
    c = markBotStoppedSpeaking(c);
    expect(lastBot(c).segments[0]?.spokenChars).toBe(
      'Good morning to you.'.length
    );
  });

  it('leaves out text that is not shown', () => {
    for (const type of [
      'token',
      'expression_sound',
      'expression_pause',
      'backchannel',
    ]) {
      expect(
        addBotOutput(
          emptyConversation,
          output({ text: 'x', output_type: type })
        )
      ).toBe(emptyConversation);
    }
  });

  it('shows unspoken text right away', () => {
    const c = addBotOutput(
      emptyConversation,
      output({ text: 'Code', will_be_spoken: false })
    );
    expect(botText(lastBot(c), 'captions')).toEqual([
      { text: 'Code', dim: false },
    ]);
  });
});
