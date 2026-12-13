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
   *  of how many, first clear and the medallion not yet given, and given */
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
export type TalkAct = BrewId | 'buyCurio' | 'challengeReward' | 'chessHere' | 'chessInn' | 'curios' | 'quest' | 'reward' | 'trade';
/** A reply the hero can pick: what he says, the node it leads to (none: the talk ends), when it's offered, what it
 *  does, and whether it's the quest's own (shown with its mark: ui/talk.ts). One with a `note` is a thing to choose
 *  (a beer): its name over what it gives, three to a row. One that's `chat` is a thing to ask about, under the rest. */
export interface TalkReply {
  text: Said; to: string | null; note?: Said; when?: (c: TalkContext) => boolean; act?: TalkAct; quest?: boolean;
  chat?: boolean;
  /** the card's main thing to do (its edge in gold: buying the curio asked about) */
  main?: boolean;
  /** the way out, added to every card's list (ui/talk.ts), in the row of what can be asked */
  leave?: boolean;
}
/** A node of a talk: what's said, a paragraph each (`again` instead when it was heard before), and the replies. */
export interface TalkNode { says: Said[]; again?: Said[]; replies: TalkReply[] }
/** Someone talked to: his name, what he is, the node his talk starts at, and his nodes. */
export interface Speaker {
  id: string; name: string; title: string;
  /** what the things to do are headed on his card (`Ask about` heads what can be asked) */
  doLabel: string;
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
 *  reward, so his talk opens
 *  where they stand: a gift to hand over first (the circlet before the medallion, each its own reply and act), else
 *  the hunt offered, under way, done, or not yet to be had. */
const HOLLIS_REPLIES: TalkReply[] = [
  { text: 'I’ll find them all.', to: null, act: 'quest', quest: true,
    when: (c) => c.questAvailable && !c.questStarted && !c.questFound && !c.questDone },
  { text: 'Take the circlet.', to: null, act: 'reward', quest: true, when: (c) => c.questFound && !c.questDone },
  { text: 'Take the medallion.', to: null, act: 'challengeReward', quest: true, when: (c) => c.challengeReady },
  ask('The challenges', 'challenges'),
  ask('Yourself', 'self'),
  ask('The village', 'village'),
  ask('Anything strange?', 'rumour'),
  ask('Chess', 'chess'),
];
export const HOLLIS: Speaker = {
  id: 'scholar',
  name: 'Brother Hollis',
  title: 'Keeper of the Library',
  doLabel: 'Quest',
  portrait: 'scholar',
  start: (c) => (c.questFound && !c.questDone ? 'questHand' : c.challengeReady ? 'challengeHand'
    : c.questDone ? 'questDone' : c.questAvailable ? 'quest' : 'none'),
  nodes: {
    none: { says: ['Mind the candle. Reach wave 10, and I may have work for you.'], replies: HOLLIS_REPLIES },
    chess: {
      says: ['My glass set? Of course. Fetch the chair by the fire, or I’ll walk to the tavern with my board.'],
      replies: [
        { text: 'Grab the chair', note: 'Library · Hard', act: 'chessHere', to: null },
        { text: 'Meet at the tavern', note: 'Round table · Hard', act: 'chessInn', to: null },
      ],
    },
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
    // A hero may have cleared several challenges before visiting the library.
    challengeHand: {
      says: [(c) => c.challengeCount === c.challengeNeed
        ? `Every stone is alight! Take the Marshal’s Medallion. Fully charged, it grants every hero +${c.challengeCount}% max energy.`
        : `You’ve earned the Marshal’s Medallion. Each new challenge lights a stone and grants every hero +1% max energy. Beat all ${c.challengeNeed} to charge it fully.`],
      replies: HOLLIS_REPLIES,
    },
    // (asked about: how many are cleared, or the medallion waiting, or given)
    challenges: {
      says: [(c) => (c.challengeDone
        ? c.challengeCount === c.challengeNeed
          ? `Every stone shines. Your medallion is fully charged, granting all heroes +${c.challengeCount}% max energy.`
          : `${c.challengeCount} of ${c.challengeNeed} stones shine. That’s +${c.challengeCount}% max energy for every hero. Win each remaining challenge to charge it fully.`
        : c.challengeReady
          ? 'Take the medallion. Each different challenge you win adds another stone’s light, until they all shine.'
          : 'Win a challenge at the war table in your homestead, then come see me. I’ll have the Marshal’s Medallion for you.')],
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
  ask('Yourself', 'self'),
  ask('This place', 'house'),
  ask('Advice', 'advice'),
  ask('Chess', 'chess'),
];
export const TUNWELL: Speaker = {
  id: 'keeper',
  name: KEEPER.name,
  title: KEEPER.title,
  doLabel: 'On the house',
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
    chess: {
      says: ['I can leave the bar for a game. Take a stool at the round table.'],
      replies: [{ text: 'Play Bertram', note: 'Tavern · Easy', act: 'chessHere', to: null }],
    },
  },
};

/** Odo behind his counter (entities/models/merchant.ts): his trade and his curios, each bought through him (from
 *  Victor's review of #1076: a curio used walks the hero to the counter and he talks of it, then the buy; his talk has
 *  a Curios choice). His id is his counter's object's, which opens it (data/houses/merchant.ts). */
const ODO_REPLIES: TalkReply[] = [
  // (asked of a curio at its stand: the buy first, then the rest of his stock)
  { text: 'I’ll take it', note: (c) => `${c.curio?.name ?? 'The curio'} · ${c.curio?.price ?? 'gear'}`, to: null, act: 'buyCurio',
    when: (c) => !!c.curio, main: true },
  { text: 'Other curios', note: 'The rest of today’s stock', to: null, act: 'curios', when: (c) => !!c.curio },
  { text: 'Today’s curios', note: 'What stands on his spots', to: null, act: 'curios', when: (c) => !c.curio && c.curiosLeft > 0 },
  { text: 'Swap gear', note: 'Your gear for his', to: null, act: 'trade' },
  ask('Yourself', 'self'),
  ask('The village', 'village'),
  ask('How curios work', 'wares'),
  ask('Chess', 'chess'),
];
export const ODO: Speaker = {
  id: 'shopCounter',
  name: 'Odo',
  title: 'Merchant of fine things',
  doLabel: 'Shop',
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
    chess: {
      says: ['Gold and silver on blue stone. My finest set. Shall we play here, or shall I carry it to the tavern?'],
      replies: [
        { text: 'Play here', note: 'Odo’s Wares · Medium', act: 'chessHere', to: null },
        { text: 'Meet at the tavern', note: 'Round table · Medium', act: 'chessInn', to: null },
      ],
    },
  },
};

export const SPEAKERS: Record<string, Speaker> = { keeper: TUNWELL, scholar: HOLLIS, shopCounter: ODO };
