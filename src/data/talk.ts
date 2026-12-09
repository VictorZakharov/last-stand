// What the village's folk say when talked to (ui/screens/talk shows it): each speaker's name, what he is, where his
// talk starts, and his talk as nodes, each what he says and the replies the hero can pick, each leading to another
// node or ending it. A talk opens straight on what can be done (from play: "why do you need to click to get to the
// next text option... Just get right to it, remove some fluff"): a line or two, shown with the replies. First what the
// player gets (a quest, a reward, a beer, a trade), then a few things to ask about (from play: "Too much empty space,
// fill bottom with just dialog. Like about him etc"), each answered in a line or two with every choice still up, so
// none leads further in or back, and no goodbye (the card's × and Esc close it). A line or a reply may read the talk's context (`TalkContext`),
// and a node heard before may say something else (`again`). What's been heard is kept in the hero's profile
// (`Profile.talk`).
import type { FolkId } from '../ui/guide/folkPortraits';
import { ALE_BOOST, BREW_IDS, BREWS, KEEPER, type BrewId } from './tavern';
import { RUINS_KEY, TRIALS_QUEST, TRIALS_WAVE } from './trials';

/** What a talk knows as it's had: whether this is the first meeting, and whether a node was heard (in an earlier talk
 *  or this one). */
export interface TalkContext {
  first: boolean;
  heard: (node: string) => boolean;
  /** Hollis's hunt (game/hollisQuest.ts, told by ui/talk.ts: data stays pure) */
  questAvailable: boolean;
  questStarted: boolean;
  questDone: boolean;
  /** every page found, the circlet not yet given */
  questFound: boolean;
  questCount: number;
  questNeed: number;
  /** the curio of Odo's the hero asked about at its stand (its name and his price in words), or none */
  curio: { name: string; price: string } | null;
  /** how many of the day's curios still stand on his spots for this hero */
  curiosLeft: number;
  /** the Trials' quest (game/trialsQuest.ts): offered (wave 15 reached on a battleground), taken up, the chamber found */
  trialsAvailable: boolean;
  trialsStarted: boolean;
  trialsFound: boolean;
  /** the sunken door opened by the key (round 20): the stair goes down */
  ruinsOpen: boolean;
}
/** A line, as it is or as the talk's context has it. */
export type Said = string | ((c: TalkContext) => string);
/** What a reply does besides leading on (ui/talk.ts tells main.ts): `ale`, the tavern's keeper pours one;
 *  `quest`, Hollis's hunt is taken up (game/hollisQuest.ts); `reward`, the circlet taken from his hand; `trade`, Odo's
 *  trade opened; `curios`, his curios of the day listed; `buyCurio`, the curio asked about shown to buy
 *  (ui/screens/decor); `trials`, his quest under the ruins taken up (game/trialsQuest.ts). */
export type TalkAct = BrewId | 'buyCurio' | 'curios' | 'quest' | 'reward' | 'trade' | 'trials';
/** A reply the hero can pick: what he says, the node it leads to (none: the talk ends), when it's offered, what it
 *  does, and whether it's the quest's own (shown with its mark: ui/talk.ts). One with a `note` is a thing to choose
 *  (a beer): its name over what it gives, three to a row. One that's `chat` is a thing to ask about, under the rest. */
export interface TalkReply {
  text: Said; to: string | null; note?: string; when?: (c: TalkContext) => boolean; act?: TalkAct; quest?: boolean;
  chat?: boolean;
}
/** A node of a talk: what's said, a paragraph each (`again` instead when it was heard before), and the replies. */
export interface TalkNode { says: Said[]; again?: Said[]; replies: TalkReply[] }
/** Someone talked to: his name, what he is, the node his talk starts at, and his nodes. */
export interface Speaker {
  id: string; name: string; title: string;
  /** his portrait's picture, made of his own model (ui/guide/portraits.ts) */
  portrait?: FolkId;
  start: (c: TalkContext) => string;
  nodes: Record<string, TalkNode>;
}

/** what a line or a reply says in `c` */
export const said = (s: Said, c: TalkContext): string => (typeof s === 'string' ? s : s(c));

/** A thing to ask about, leading to node `to`. */
const ask = (text: string, to: string): TalkReply => ({ text, to, chat: true });
/** The nodes that answer what's asked, each its lines with the same replies still up. */
const answers = (replies: TalkReply[], told: Record<string, string>): Record<string, TalkNode> =>
  Object.fromEntries(Object.entries(told).map(([id, line]) => [id, { says: [line], replies }]));

/** Brother Hollis has one thing to give, his hunt for the lost pages (issue #929), so his talk opens where the hunt
 *  stands: offered, under way, to hand in, done, or not yet to be had. */
const HOLLIS_REPLIES: TalkReply[] = [
  { text: 'I’ll find them all.', to: null, act: 'quest', quest: true,
    when: (c) => c.questAvailable && !c.questStarted && !c.questFound && !c.questDone },
  { text: 'Take the circlet.', to: null, act: 'reward', quest: true, when: (c) => c.questFound && !c.questDone },
  ask('Tell me about yourself.', 'self'),
  ask('Tell me about the village.', 'village'),
  ask('Heard anything strange?', 'rumour'),
  // (the way into the Trials, once wave 15 stands on a battleground: from Kenneth's design; `lab trials` picks both)
  { text: 'The ruins behind the hall?', to: 'trials', quest: true, when: (c) => c.trialsAvailable && !c.trialsStarted },
  { text: 'I’ll go down and see.', to: 'trialsTake', act: 'trials', quest: true,
    when: (c) => c.trialsAvailable && !c.trialsStarted },
  { text: 'About the ruins.', to: 'trialsOn', quest: true, when: (c) => c.trialsStarted },
];
export const HOLLIS: Speaker = {
  id: 'scholar',
  name: 'Brother Hollis',
  title: 'Keeper of the Library',
  portrait: 'scholar',
  start: (c) => (c.questDone ? 'questDone' : c.questFound ? 'questHand' : c.questAvailable ? 'quest' : 'none'),
  nodes: {
    none: { says: ['Mind the candle. Reach wave 10, and I may have work for you.'], replies: HOLLIS_REPLIES },
    quest: {
      says: [(c) => (c.questStarted
        ? `${c.questCount} of ${c.questNeed} pages. Look by water, board, fire, fence, both roads, the stair, and four indoors.`
        : 'Quest: Hollis’s Lost Parchments. Bring me all 10 pages, lost round the village and its houses.'),
      'Reward: Hollis’s Circlet, +2% movement speed for every hero, forever.'],
      replies: HOLLIS_REPLIES,
    },
    // (he holds the circlet out to the hero while this shows: world/scholarRounds.ts `offer`, told by ui/talk.ts)
    questHand: {
      says: ['All ten! The circlet is yours. Not for wearing: set it in your homestead, and every hero moves faster.'],
      replies: HOLLIS_REPLIES,
    },
    questDone: {
      says: ['The circlet rests in your homestead: +2% movement speed for every hero, forever.'],
      replies: HOLLIS_REPLIES,
    },
    // --- the way under the ruins (the Trials' quest) ---
    trials: {
      says: [`Quest: ${TRIALS_QUEST.title}. You stood ${TRIALS_WAVE} waves deep: go down the sunken stair in the ruins behind the hall of heroes.`,
        'The charters call it the way down to the Waking Stone. Its guardians test whoever comes.'],
      replies: HOLLIS_REPLIES,
    },
    trialsTake: {
      says: [`Take this: the ${RUINS_KEY.name}. The door at the stair's foot has been sealed since before the village. Turn it there, and stand back. Taken up: ${TRIALS_QUEST.title}.`],
      replies: HOLLIS_REPLIES,
    },
    trialsOn: {
      says: [(c) => (c.trialsFound
        ? 'You found the chamber! Touch the stone, and listen: its guardians stir only when it is ready.'
        : c.ruinsOpen
          ? 'The old stair among the ruins, behind the great hall: down it, all the way. Mind the dark.'
          : `The door at the foot of the old stair, behind the great hall: the ${RUINS_KEY.name} opens it. Then stand back.`)],
      replies: HOLLIS_REPLIES,
    },
    ...answers(HOLLIS_REPLIES, {
      self: 'I came up the valley road as a novice with a borrowed pen, forty winters ago. I still have the pen.',
      village: 'Wardenhollow: small, stubborn, and older than it looks. Most of its stones were something else before they were walls.',
      rumour: 'Lean closer. The old charters speak of a sealed door behind the great hall. The masons swear there is nothing there.',
    }),
  },
};

/** The tavern's keeper (entities/models/keeper.ts): his free beers, each its name and what it gives. */
const BEERS: TalkReply[] = BREW_IDS.map((id) => ({ text: BREWS[id].def.name, note: BREWS[id].gives, to: null, act: id }));
const TUNWELL_REPLIES: TalkReply[] = [
  ...BEERS,
  ask('Tell me about yourself.', 'self'),
  ask('Tell me about this place.', 'house'),
  ask('Any advice?', 'advice'),
];
export const TUNWELL: Speaker = {
  id: 'keeper',
  name: KEEPER.name,
  title: KEEPER.title,
  portrait: 'bertram',
  start: () => 'start',
  nodes: {
    start: {
      says: [`On the house! It lasts the first ${ALE_BOOST.waves} waves of your next run.`],
      replies: TUNWELL_REPLIES,
    },
    ...answers(TUNWELL_REPLIES, {
      self: 'Bertram Tunwell. Twenty winters behind this bar, and my father thirty before me.',
      house: 'The Ember & Oak. The fire’s never once gone out, and the oak is the bar you’re leaning on.',
      advice: 'Bank before you get greedy. The fallen bring nothing home, and they don’t drink.',
    }),
  },
};

/** Odo behind his counter (entities/models/merchant.ts): his trade and his curios, each bought through him (from
 *  Victor's review of #1076: a curio used walks the hero to the counter and he talks of it, then the buy; his talk has
 *  a Curios choice). His id is his counter's object's, which opens it (data/houses/merchant.ts). */
const ODO_REPLIES: TalkReply[] = [
  // (asked of a curio at its stand: the buy and the others first)
  { text: 'I\'ll take it.', to: null, act: 'buyCurio', when: (c) => !!c.curio },
  { text: 'Show me your other curios.', to: null, act: 'curios', when: (c) => !!c.curio },
  { text: 'Show me your gear.', to: null, act: 'trade' },
  { text: 'Show me your curios.', to: null, act: 'curios', when: (c) => !c.curio && c.curiosLeft > 0 },
  ask('Tell me about yourself.', 'self'),
  ask('Tell me about the village.', 'village'),
  ask('How do curios work?', 'wares'),
];
export const ODO: Speaker = {
  id: 'shopCounter',
  name: 'Odo',
  title: 'Merchant of fine things',
  portrait: 'odo',
  start: (c) => (c.curio ? 'ask' : 'start'),
  nodes: {
    start: {
      says: [(c) => (c.curiosLeft > 0 ? 'Gear for gear, no coin. What will it be?'
        : 'Gear for gear, no coin. Curios are sold out today.')],
      replies: ODO_REPLIES,
    },
    ask: {
      says: [(c) => `The ${c.curio?.name ?? 'piece'}: ${c.curio?.price ?? 'gear'}, or gear worth as much. No change given.`],
      replies: ODO_REPLIES,
    },
    ...answers(ODO_REPLIES, {
      self: 'Odo, at your service! Gear for gear and no coin: coin is for people without taste.',
      village: 'Good people, plain shelves. Hollis has books, Bertram has beer, and I have everything worth looking at.',
      wares: 'A fresh lot every day. What you buy goes to your homestead, to stand where you like.',
    }),
  },
};

export const SPEAKERS: Record<string, Speaker> = { keeper: TUNWELL, scholar: HOLLIS, shopCounter: ODO };
