// What Highwarden's folk say when they're talked to (data/castle.ts: who they are), each a `Speaker` data/talk.ts lists
// with the village's: a greeting, then what can be asked, everything within the length an answer is held to
// (`lab folktalk`: 240 characters). What they know agrees: the Marshal rode out by the north road the autumn before
// last, the slide took the pass road this spring, and the watch-fire was lit the night she left.
import type { Speaker, TalkContext, TalkReply } from './talk';
import { CASTLE_FOLK, type CastleSpeaker } from './castle';
import { GARDEN_FOLK } from './castleGarden';
import { KEEP_FOLK } from './castleKeep';
import { LINES } from './castleLines';
import { dilemmas } from './neighbourDilemmas';

/** One of them as a speaker: the greeting's card, and a card an answer with every question still on it. */
function speakerOf(id: CastleSpeaker): Speaker {
  const { first, again, asked } = LINES[id];
  const { name, title } = [...CASTLE_FOLK, ...GARDEN_FOLK, ...KEEP_FOLK].find((folk) => folk.id === id)!;
  const replies = asked.map(([text], k): TalkReply => ({ text, to: `a${k}`, chat: true }));
  if (id === 'quartermaster') replies.unshift({ text: 'Open the ledger', to: null, act: 'ledger' });
  // The ordinary card is also used on the return visit. Only opening it
  // again can unlock the outcome. Backing out of the question saves no choice.
  const { ask, answers: [left, right] } = dilemmas[id];
  const advised = (c: TalkContext) => c.heard('suggestLeft') || c.heard('suggestRight');
  const follow: TalkReply = { text: 'How did it go?', to: 'outcome', chat: true };
  const onReturn = [...replies, follow];
  const accepted = replies.slice();
  replies.push({ text: 'Something on your mind?', to: 'concern', chat: true, when: c => !advised(c) },
    { ...follow, when: c => c.heard('returnVisit') && advised(c) });
  const answers = asked.map(([, answer], k) => [`a${k}`, { says: [answer], replies }] as const);
  return {
    id, name, title, askLabel: `Ask ${name.split(' ')[0]}`,
    start: c => advised(c) ? 'returnVisit' : 'hello',
    nodes: {
      hello: { says: [first], again: [again], replies },
      ...Object.fromEntries(answers),
      concern: { says: [ask], replies: [
        { text: left.label, to: 'suggestLeft', chat: true },
        { text: right.label, to: 'suggestRight', chat: true },
        { text: 'Something else…', to: 'hello', chat: true },
      ] },
      suggestLeft: { says: [left.reply], replies: accepted },
      suggestRight: { says: [right.reply], replies: accepted },
      returnVisit: { says: [again], replies: onReturn },
      outcome: { says: [c => c.heard('suggestLeft') ? left.recall : right.recall], replies: onReturn },
    },
  };
}

/** Highwarden's speakers, by their ids. */
export const CASTLE_SPEAKERS: Readonly<Record<CastleSpeaker, Speaker>> = {
  castellan: speakerOf('castellan'),
  chronicler: speakerOf('chronicler'),
  falconer: speakerOf('falconer'),
  gardener: speakerOf('gardener'),
  gateSergeant: speakerOf('gateSergeant'),
  housekeeper: speakerOf('housekeeper'),
  quartermaster: speakerOf('quartermaster'),
  smith: speakerOf('smith'),
  stablehand: speakerOf('stablehand'),
};
