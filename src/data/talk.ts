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
import { HOLLIS_QUEST } from './quests/hollis';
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
  /** the ruins' waking seen by the player, with any hero (game/discovered.ts): they show awake to every hero */
  ruinsSeen: boolean;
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
/** A node of a talk: what's said, a paragraph each (`again` instead when it was heard before), the replies, and
 *  the heading of its follow-ups' row (`label`, the talk card's default `Ask about`: drawn by #1332's card). */
export interface TalkNode { says: Said[]; again?: Said[]; replies: TalkReply[]; label?: string }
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

/** Brother Hollis's talk is one conversation, not a row of buttons about the same thing (round 25, Kenneth: "an
 *  actual branching conversation... you click for the quest, asking about the ruins, then you keep talking about it"):
 *  his hub offers a way into each thread (the lost pages, the ruins, himself, the village, what's strange), each answer
 *  offers the follow-ups that carry on what he just said, the quest's action where the talk reaches it, and Something
 *  else back to the hub. What's offered follows where his quests stand (`TalkContext`). */
const MORE = ask('Something else…', 'hub');
/** the hunt can be taken up here */
const huntOffered = (c: TalkContext): boolean => c.questAvailable && !c.questStarted && !c.questFound && !c.questDone;
/** the hunt under way, pages still out */
const huntOn = (c: TalkContext): boolean => c.questStarted && !c.questFound && !c.questDone;
/** the Trials offered, not yet taken up */
const trialsOffered = (c: TalkContext): boolean => c.trialsAvailable && !c.trialsStarted;
const TAKE_HUNT: TalkReply = { text: 'I’ll find them all.', to: null, act: 'quest', quest: true, when: huntOffered };
const TAKE_KEY: TalkReply = { text: 'I’ll go down and see.', to: 'keyGiven', act: 'trials', quest: true,
  when: trialsOffered };
const HOLLIS_HUB: TalkReply[] = [
  { text: 'What kind of work?', to: 'pages', quest: true, when: huntOffered },
  { text: 'Where should I look?', to: 'pagesWhere', quest: true, when: huntOn },
  { text: 'Take the circlet.', to: null, act: 'reward', quest: true, when: (c) => c.questFound && !c.questDone },
  // (the way into the Trials, once wave 15 stands on a battleground: from Kenneth's design; `lab trials` walks it)
  { text: 'The ruins behind the hall?', to: 'ruins', quest: true, when: trialsOffered },
  { text: 'About the ruins.', to: 'ruinsOn', quest: true, when: (c) => c.trialsStarted },
  ask('Yourself', 'self'),
  ask('The village', 'village'),
  ask('Anything strange?', 'rumour'),
];
export const HOLLIS: Speaker = {
  id: 'scholar',
  name: 'Brother Hollis',
  title: 'Keeper of the Library',
  portrait: 'scholar',
  start: (c) => (c.questDone ? 'questDone' : c.questFound ? 'questHand' : c.questAvailable ? 'quest' : 'none'),
  nodes: {
    // --- where his talk opens, and Something else's way back ---
    none: { says: ['Mind the candle. Reach wave 10, and I may have work for you.'], replies: HOLLIS_HUB },
    quest: {
      says: [(c) => (c.questStarted
        ? `${c.questCount} of ${c.questNeed} pages so far. The rest are still out there.`
        : 'Ah. A hero with time on his hands. I have work, if you’ll take it.')],
      replies: HOLLIS_HUB,
    },
    // (he holds the circlet out to the hero while this shows: world/scholarRounds.ts `offer`, told by ui/talk.ts)
    questHand: {
      says: ['All ten! The circlet is yours. Not for wearing: set it in your homestead, and every hero moves faster.'],
      replies: HOLLIS_HUB,
    },
    questDone: {
      says: ['The circlet rests in your homestead: +2% movement speed for every hero, forever.'],
      replies: HOLLIS_HUB,
    },
    hub: { says: ['What else?'], replies: HOLLIS_HUB },
    // --- the lost pages (his hunt, #929) ---
    pages: {
      label: 'The pages',
      says: [`Quest: ${HOLLIS_QUEST.title}. Bring me all 10 pages of my chronicle, scattered by one gust and one careless novice.`,
        'They are somewhere round the village and its houses. I would like them back.'],
      replies: [ask('Where might they be?', 'pagesWhere'), ask('What do I get?', 'pagesReward'), TAKE_HUNT, MORE],
    },
    pagesWhere: {
      label: 'The pages',
      says: [(c) => `${c.questStarted ? `${c.questCount} of ${c.questNeed} found. ` : ''}By water, board, fire, fence, `
        + 'both roads, the stair, and four indoors. Novices are thorough in their carelessness.'],
      replies: [ask('What do I get?', 'pagesReward'), TAKE_HUNT, MORE],
    },
    pagesReward: {
      label: 'The pages',
      says: ['Hollis’s Circlet. Set it in your homestead: +2% movement speed for every hero of yours. Forever.'],
      replies: [{ ...ask('Where might they be?', 'pagesWhere'), when: (c) => !c.questDone }, TAKE_HUNT, MORE],
    },
    // --- the ruins and the way down (the Trials' quest) ---
    ruins: {
      label: 'The ruins',
      says: [(c) => (c.ruinsSeen
        ? `You stood ${TRIALS_WAVE} waves deep. And you have seen the ruins wake: the way down stands open to the eye, not yet to you.`
        : `You stood ${TRIALS_WAVE} waves deep. Then you are ready for what lies behind the hall of heroes: old ruins, and a sunken stair.`)],
      replies: [ask('What is down there?', 'below'), MORE],
    },
    below: {
      label: 'The ruins',
      says: [`The charters call it the way down to the Waking Stone. Its guardians test whoever comes. Quest: ${TRIALS_QUEST.title}.`],
      replies: [ask('Who sealed it?', 'sealer'), { ...ask('And the key?', 'key'), when: trialsOffered },
        { ...ask('Can I go down?', 'notYet'), when: (c) => !c.trialsAvailable }, MORE],
    },
    sealer: {
      label: 'The ruins',
      says: ['No one knows. The door is older than the village. The masons built round it and swore it was a wall.'],
      replies: [{ ...ask('And the key?', 'key'), when: trialsOffered },
        { ...ask('Can I go down?', 'notYet'), when: (c) => !c.trialsAvailable }, MORE],
    },
    key: {
      label: 'The ruins',
      says: [`I have it: the ${RUINS_KEY.name}, left in my keeping by the keeper before me. Turn it at the stair’s foot, and stand back.`],
      replies: [TAKE_KEY, MORE],
    },
    keyGiven: {
      label: 'The ruins',
      says: [`Take it, then: the ${RUINS_KEY.name}. Taken up: ${TRIALS_QUEST.title}.`],
      replies: [ask('What will I find?', 'ruinsOn'), MORE],
    },
    ruinsOn: {
      label: 'The ruins',
      says: [(c) => (c.trialsFound
        ? 'You found the chamber! Touch the stone, and listen: its guardians stir only when it is ready.'
        : c.ruinsOpen
          ? 'The old stair among the ruins, behind the great hall: down it, all the way. Mind the dark.'
          : `The door at the foot of the old stair, behind the great hall: the ${RUINS_KEY.name} opens it. Then stand back.`)],
      replies: [ask('Who sealed it?', 'sealer'), MORE],
    },
    notYet: {
      label: 'The ruins',
      says: [`Not yet. Stand ${TRIALS_WAVE} waves deep on a battleground first. The stone does not test the untested.`],
      replies: [MORE],
    },
    // --- the rest of his hub ---
    self: {
      says: ['I came up the valley road as a novice with a borrowed pen, forty winters ago. I still have the pen.'],
      replies: [ask('And the pen?', 'pen'), MORE],
    },
    pen: { says: ['It writes. Not well, and not always what I meant. Rather like novices.'], replies: [MORE] },
    village: {
      says: ['Wardenhollow: small, stubborn, and older than it looks. Most of its stones were something else before they were walls.'],
      replies: [ask('Something else?', 'stones'), MORE],
    },
    stones: {
      says: ['Altar stones, milestones, a gallows or two. Best not to ask which one is your doorstep.'],
      replies: [MORE],
    },
    rumour: {
      says: ['Lean closer. The old charters speak of a sealed door behind the great hall. The masons swear there is nothing there.'],
      replies: [{ ...ask('A sealed door?', 'below'), when: (c) => !c.trialsStarted }, MORE],
    },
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
