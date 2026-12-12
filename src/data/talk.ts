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
  /** the war table's challenges' reward (game/challengeReward.ts, told by ui/talk.ts): how many challenges are cleared
   *  of how many, every one cleared and the medallion not yet given, and given */
  challengeCount: number;
  challengeNeed: number;
  challengeReady: boolean;
  challengeDone: boolean;
  /** the curio of Odo's the hero asked about at its stand (its name and his price in words), or none */
  curio: { name: string; price: string } | null;
  /** how many of the day's curios still stand on his spots for this hero */
  curiosLeft: number;
}
/** A line, as it is or as the talk's context has it. */
export type Said = string | ((c: TalkContext) => string);
/** What a reply does besides leading on (ui/talk.ts tells main.ts): `ale`, the tavern's keeper pours one;
 *  `quest`, Hollis's hunt is taken up (game/hollisQuest.ts); `reward`, the circlet taken from his hand;
 *  `challengeReward`, the Marshal's Medallion given for the war table's challenges (his hand-over,
 *  ui/screens/artifact/handOver.ts); `trade`, Odo's trade opened; `curios`, his curios of the day listed; `buyCurio`,
 *  the curio asked about shown to buy (ui/screens/decor). */
export type TalkAct = BrewId | 'buyCurio' | 'challengeReward' | 'curios' | 'quest' | 'reward' | 'trade';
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

/** Brother Hollis has two things to give, his hunt for the lost pages (issue #929) and the war table's challenges'
 *  reward (from play, Kenneth's: "Complte all challenges once to recuive an artifact from Hollis"), so his talk opens
 *  where they stand: a gift to hand over first (the circlet before the medallion, each its own reply and act), else
 *  the hunt offered, under way, done, or not yet to be had. */
const HOLLIS_REPLIES: TalkReply[] = [
  { text: 'I’ll find them all.', to: null, act: 'quest', quest: true,
    when: (c) => c.questAvailable && !c.questStarted && !c.questFound && !c.questDone },
  { text: 'Take the circlet.', to: null, act: 'reward', quest: true, when: (c) => c.questFound && !c.questDone },
  { text: 'Take the medallion.', to: null, act: 'challengeReward', quest: true, when: (c) => c.challengeReady },
  ask('What of the war table\u2019s challenges?', 'challenges'),
  ask('Tell me about yourself.', 'self'),
  ask('Tell me about the village.', 'village'),
  ask('Heard anything strange?', 'rumour'),
];
export const HOLLIS: Speaker = {
  id: 'scholar',
  name: 'Brother Hollis',
  title: 'Keeper of the Library',
  portrait: 'scholar',
  start: (c) => (c.questFound && !c.questDone ? 'questHand' : c.challengeReady ? 'challengeHand'
    : c.questDone ? 'questDone' : c.questAvailable ? 'quest' : 'none'),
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
    // (every challenge at the war table cleared: his medallion to give, held up in his hand-over once it's taken)
    challengeHand: {
      says: ['Every challenge at the war table won! This is yours: the Marshal\u2019s Medallion, +3% energy for every hero, forever.'],
      replies: HOLLIS_REPLIES,
    },
    // (asked about: how many are cleared, or the medallion waiting, or given)
    challenges: {
      says: [(c) => (c.challengeDone
        ? 'The Marshal\u2019s Medallion hangs in your homestead: +3% energy for every hero, forever.'
        : c.challengeReady
          ? 'Every one of them won. The Marshal\u2019s Medallion is yours to take.'
          : `${c.challengeCount} of ${c.challengeNeed} challenges won. Clear each at the war table once, and the Marshal\u2019s Medallion is yours: +3% energy for every hero.`)],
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
