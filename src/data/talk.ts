// What the village's folk say when talked to (ui/screens/talk shows it): each speaker's name, what he is, where his
// talk starts, and his talk as nodes, each what he says and the replies the hero can pick, each leading to another
// node or ending it. A talk opens straight on what can be done (from play: "why do you need to click to get to the
// next text option... Just get right to it, remove some fluff"): a line or two, shown with the replies. First what the
// player gets (a quest, a reward, a beer, a trade), then a few things to ask about (from play: "Too much empty space,
// fill bottom with just dialog. Like about him etc"), each answered in a line or two with every choice still up, so
// none leads further in or back, and no goodbye (the × and Esc end it). A line or a reply may read the talk's context (`TalkContext`),
// and a node heard before may say something else (`again`). What's been heard is kept in the hero's profile
// (`Profile.talk`).
// A line says how he looks as he says it, in braces where that begins (`{worried}The wind tore ten pages… {warm}Bring
// them back.`: `data/moods.ts`), with nothing else to do for it; none, and his face is plain.
import type { BertramLine } from '../audio/bertram/poses';
import { PLAYERS, type Villager } from '../chess/villagers';
import { CASTLE_SPEAKERS } from './castleTalk';
import { RARITIES } from './items';
import { ALE_BOOST, BREW_IDS, BREWS, KEEPER, type BrewId } from './tavern';
import { HOLLIS_QUEST } from './quests/hollis';
import { RUINS_KEY, TRIALS_QUEST, TRIALS_WAVE } from './sunkenTrials';

function chessNote(id: Villager): string {
  const { difficulty, prize } = PLAYERS[id];
  return `${difficulty} · Win ${RARITIES.find(r => r.id === prize)!.name} gear`;
}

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
  /** the Trials' quest (game/trialsQuest.ts): offered (wave 15 reached on a battleground), taken up, the chamber found */
  trialsAvailable: boolean;
  doorTried?: boolean;
  trialsStarted: boolean;
  trialsFound: boolean;
  /** the sunken door opened by the key (round 20): the stair goes down */
  ruinsOpen: boolean;
  /** the ruins' waking seen by the player, with any hero (game/discovered.ts): they show awake to every hero */
  ruinsSeen: boolean;
  /** Odo's quest in the Hall's attic (game/atticQuest.ts): he'd ask it of this hero, it's under way, it's done */
  atticAvailable: boolean;
  atticStarted: boolean;
  atticDone: boolean;
}
/** A line, as it is or as the talk's context has it. */
export type Said = string | ((c: TalkContext) => string);
/** What a reply does besides leading on (ui/talk.ts tells main.ts): `ale`, the tavern's keeper pours one;
 *  `quest`, Hollis's hunt is taken up (game/hollisQuest.ts); `reward`, the circlet taken from his hand;
 *  `challengeReward`, the Marshal's Medallion given for the war table's challenges (his hand-over,
 *  ui/screens/artifact/handOver.ts); `trade`, Odo's trade opened; `curios`, his curios of the day listed; `buyCurio`,
 *  the curio asked about shown to buy (ui/screens/decor). `furniture` opens Odo’s catalogue.
 *  `trials` starts the quest under the ruins, `attic` Odo's in the Hall's attic. */
export type TalkAct = BrewId | 'attic' | 'buyCurio' | 'challengeReward' | 'chessHere' | 'curios' | 'furniture' | 'quest' | 'reward' | 'trade' | 'trials';
/** A reply the hero can pick: what he says, the node it leads to (none: the talk ends), when it's offered, what it
 *  does, and whether it's the quest's own (shown with its mark: ui/talk.ts). One with a `note` is a thing to choose
 *  (a beer): its name over what it gives, three to a row. One that's `chat` is a thing to ask about, under the rest. */
export interface TalkReply {
  text: Said; to: string | null; note?: Said; when?: (c: TalkContext) => boolean; act?: TalkAct; quest?: boolean;
  chat?: boolean;
  /** the main thing to do (its edge in gold: buying the curio asked about) */
  main?: boolean;
  /** the one chosen as he says it, wherever it stands across the room (none: the first) */
  first?: boolean;
  /** what the talk's order button says with it chosen, its words where they say it already */
  order?: Said;
  /** the way out, added to every talk's list (talkCard.ts), last of what can be asked */
  leave?: boolean;
}
/** How many of how many, drawn as pips under the fact (pages found, stones lit). */
export interface Tally { have: number; need: number }
/** A node of a talk: what's said, a paragraph each (`again` instead when it was heard before), the replies, and
 *  the heading of its follow-ups' row (`label`). */
export interface TalkNode {
  says: Said[]; again?: Said[]; replies: TalkReply[]; label?: string;
  /** what's plainly so, told apart from his words (a quest's goal, what a gift does), and its tally */
  fact?: Said;
  tally?: (c: TalkContext) => Tally | null;
  /** A sequence of voiced stories, one per visit to this topic. Keep the text and clip together. */
  takes?: [clip: BertramLine, text: string, followUp?: string][];
}
/** Someone talked to: his name, what he is, the node his talk starts at, and his nodes. */
export interface Speaker {
  id: string; name: string; title: string;
  /** what heads the things to ask him */
  askLabel: string;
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
const TAKE_MEDALLION: TalkReply = { text: 'Take the medallion.', to: null, act: 'challengeReward', quest: true,
  when: (c) => c.challengeReady };
const pagesFound = (c: TalkContext): Tally | null =>
  (c.questStarted && !c.questDone ? { have: c.questCount, need: c.questNeed } : null);
const stonesLit = (c: TalkContext): Tally | null =>
  (c.challengeDone || c.challengeReady ? { have: c.challengeCount, need: c.challengeNeed } : null);
const HOLLIS_HUB: TalkReply[] = [
  // (his offers from the left of his desk to the right, as each stands over its scroll, his book or his stack
  // (`TALK_SHOTS`' pins): numbered as listed, the hunt first, they read 2, 1 across the room and the arrows went back)
  // (the way into the Trials, once wave 15 stands on a battleground: from Kenneth's design; `lab trials` walks it)
  { text: 'The ruins behind the hall?', to: 'ruins', quest: true, when: trialsOffered },
  { text: 'About the ruins.', to: 'ruinsOn', quest: true, when: (c) => c.trialsStarted },
  { text: 'What kind of work?', to: 'pages', quest: true, first: true, when: huntOffered },
  { text: 'Where should I look?', to: 'pagesWhere', quest: true, first: true, when: huntOn },
  { text: 'Take the circlet.', to: null, act: 'reward', quest: true, first: true, when: (c) => c.questFound && !c.questDone },
  TAKE_MEDALLION,
  ask('The challenges', 'challenges'),
  ask('How did you get here?', 'self'),
  ask('Who built the wall?', 'village'),
  ask('Any ghost stories?', 'rumour'),
  ask('Chess, Brother?', 'chess'),
  { ...ask('You heard the horn?', 'horn'), when: (c) => c.atticDone },
];
export const HOLLIS: Speaker = {
  id: 'scholar',
  name: 'Brother Hollis',
  title: 'Keeper of the Library',
  askLabel: 'Ask Hollis',
  start: (c) => (c.doorTried && trialsOffered(c) ? 'door'
    : c.questFound && !c.questDone ? 'questHand' : c.challengeReady ? 'challengeHand'
    : c.questDone ? 'questDone' : c.questAvailable ? 'quest' : 'none'),
  nodes: {
    door: {
      says: ['{surprised}You found the Sunken Door behind the hall. {grave}I keep its key.'],
      replies: [
        { text: 'How do I open the Sunken Door?', to: 'key', quest: true, first: true },
        ...HOLLIS_HUB.filter((r) => r.to !== 'ruins'),
      ],
    },
    // --- where his talk opens, and Something else's way back ---
    none: { says: ['{worried}Mind the candle! {wistful}Last time a sleeve caught fire, {amused}we lost three kings and half a dynasty. {warm}Reach wave ten and I’ll trust you with a little work.'], replies: HOLLIS_HUB },
    chess: {
      says: ['{wistful}Bertram won my glass chess set off me once. {amused}He brought it back the next morning. {curious}Said the horses kept turning to watch him sleep. {wry}Shall we see which way they look at you?'],
      replies: [
        { text: 'Play Hollis', note: chessNote('hollis'), act: 'chessHere', to: null },
        MORE,
      ],
    },
    quest: {
      says: [
        c => c.questStarted
          ? '{curious}I asked Bertram if he’d seen a page. {wry}He lifted his mug to check. {calm}Look indoors as well. {amused}One blew straight back into my own library.'
          : '{worried}The wind tore ten pages from our oldest charter. I caught one… {wry}then let go to catch my hat. {warm}Bring them back and the circlet’s yours.',
      ],
      fact: c => c.questStarted
        ? `${c.questCount} of ${c.questNeed} pages · Water, board, fire, fence, both roads, the stair and three indoors.`
        : 'Hollis’s Lost Parchments · Find 10 pages for Hollis’s Circlet (+2% movement speed for every hero, forever).',
      tally: pagesFound,
      replies: HOLLIS_HUB,
    },
    // He holds the gift out while he speaks. Keep the reward visible even if the player skips the story.
    questHand: {
      says: ['{glad}All ten! {curious}Oh, look. A little boot print, right across the founding of Wardenhollow. {amused}I think I’ll leave it. {warm}Here, take the circlet.'],
      fact: 'Hollis’s Circlet · +2% movement speed for every hero, forever.',
      replies: HOLLIS_HUB,
    },
    questDone: {
      says: ['{calm}A little girl came in to ask if she’d made it into the history of Wardenhollow. {amused}I showed her the boot print she’d left on the charter. {warm}She signed it.'],
      fact: 'Your circlet grants every hero +2% movement speed, forever.',
      replies: HOLLIS_HUB,
    },
    hub: { says: ['{curious}What else?'], replies: HOLLIS_HUB },
    // --- the lost pages (his hunt, #929) ---
    pages: {
      label: 'The pages',
      says: [`{worried}Quest: ${HOLLIS_QUEST.title}. Bring me all 10 pages of my chronicle, scattered by one gust and one careless novice.`,
        '{thoughtful}They are somewhere round the village and its houses. {wistful}I would like them back.'],
      replies: [ask('Where might they be?', 'pagesWhere'), ask('What do I get?', 'pagesReward'), TAKE_HUNT, MORE],
    },
    pagesWhere: {
      label: 'The pages',
      says: [(c) => `${c.questStarted ? `${c.questCount} of ${c.questNeed} found. ` : ''}By water, board, fire, fence, `
        + '{thoughtful}both roads, the stair, and four indoors. {cross}Novices are thorough in their carelessness.'],
      replies: [ask('What do I get?', 'pagesReward'), TAKE_HUNT, MORE],
    },
    pagesReward: {
      label: 'The pages',
      says: ['{proud}Hollis’s Circlet. Set it in your homestead: {calm}+2% movement speed for every hero of yours. Forever.'],
      replies: [{ ...ask('Where might they be?', 'pagesWhere'), when: (c) => !c.questDone }, TAKE_HUNT, MORE],
    },
    // --- the ruins and the way down (the Trials' quest) ---
    ruins: {
      label: 'The ruins',
      says: [(c) => (c.ruinsSeen
        ? `You stood ${TRIALS_WAVE} waves deep. {surprised}And you have seen the ruins wake: {grave}the way down stands open to the eye, not yet to you.`
        : `You stood ${TRIALS_WAVE} waves deep. {proud}Then you are ready for what lies behind the hall of heroes: {grave}old ruins, and a sunken stair.`)],
      replies: [ask('What is down there?', 'below'), MORE],
    },
    below: {
      label: 'The ruins',
      says: [`{grave}The charters call it the way down to the Waking Stone. {worried}Its guardians test whoever comes. Quest: ${TRIALS_QUEST.title}.`],
      replies: [ask('Who sealed it?', 'sealer'), { ...ask('And the key?', 'key'), when: trialsOffered },
        { ...ask('Can I go down?', 'notYet'), when: (c) => !c.trialsAvailable }, MORE],
    },
    sealer: {
      label: 'The ruins',
      says: ['{thoughtful}No one knows. The door is older than the village. {wry}The masons built round it and swore it was a wall.'],
      replies: [{ ...ask('And the key?', 'key'), when: trialsOffered },
        { ...ask('Can I go down?', 'notYet'), when: (c) => !c.trialsAvailable }, MORE],
    },
    key: {
      label: 'The ruins',
      says: [`{grave}I have it: the ${RUINS_KEY.name}, left in my keeping by the keeper before me. {worried}Turn it at the stair’s foot, and stand back.`],
      replies: [TAKE_KEY, MORE],
    },
    keyGiven: {
      label: 'The ruins',
      says: [`{grave}Take it, then: the ${RUINS_KEY.name}. Taken up: ${TRIALS_QUEST.title}.`],
      replies: [ask('What will I find?', 'ruinsOn'), MORE],
    },
    ruinsOn: {
      label: 'The ruins',
      says: [(c) => (c.trialsFound
        ? '{glad}You found the chamber! {grave}Touch the stone, and listen: its guardians stir only when it is ready.'
        : c.ruinsOpen
          ? '{thoughtful}The old stair among the ruins, behind the great hall: down it, all the way. {worried}Mind the dark.'
          : `{thoughtful}The door at the foot of the old stair, behind the great hall: the ${RUINS_KEY.name} opens it. {worried}Then stand back.`)],
      replies: [ask('Who sealed it?', 'sealer'), MORE],
    },
    notYet: {
      label: 'The ruins',
      says: [`{grave}Not yet. Stand ${TRIALS_WAVE} waves deep on a battleground first. {cross}The stone does not test the untested.`],
      replies: [MORE],
    },
    // --- the rest of his hub ---
    self: {
      says: ['{amused}Oh… Forty winters ago? {wistful}I was a novice then. This whole library was a cart with a broken wheel. {warm}I stopped to mend it, opened a book, and… {amused}well, the wheel’s still broken.'],
      replies: [ask('What did you bring?', 'pen'), MORE],
    },
    pen: { says: ['{warm}A borrowed pen. I still have it. It writes. {wry}Not well, and not always what I meant. Rather like novices.'], replies: [MORE] },
    village: {
      says: ['{grave}When the old wall fell, we rebuilt it with headstones. {thoughtful}We turned the names inwards, so the dead could keep an eye on us. {wistful}My mother’s by the gate. {warm}I tell her the news on my way home.'],
      replies: [ask('What other stones did you use?', 'stones'), MORE],
    },
    horn: {
      says: ['{surprised}I was at my desk, and my feet had me at the door before I knew it. {thoughtful}Forty years, and they still knew what it was for. {wistful}I told Mother. {warm}I expect she’d heard.'],
      replies: [MORE],
    },
    stones: {
      says: ['{thoughtful}Altar stones, milestones, a gallows or two. {wry}Best not to ask which one is your doorstep.'],
      replies: [MORE],
    },
    rumour: {
      says: ['{grave}The old charter mentions a sealed door behind the great hall. {curious}I knocked on it once. Three quick taps, two slow. {worried}Last night I heard the very same knock. {afraid}From inside this table.'],
      replies: [{ ...ask('A sealed door?', 'below'), when: (c) => !c.trialsStarted }, MORE],
    },
    challengeHand: {
      says: [
        c => c.challengeCount === c.challengeNeed
          ? '{surprised}Every stone? Where’s my pen? {proud}I promised the Marshal I’d write down the name of the first person to light them all.'
          : '{warm}Hold out your hand. {curious}Feel that? The first stone beats a little faster than your heart. {warm}There. It’s keeping time with you now.',
      ],
      fact: c => `Marshal’s Medallion · ${c.challengeCount} of ${c.challengeNeed} stones lit. +${c.challengeCount}% max energy for every hero.`,
      tally: stonesLit,
      replies: HOLLIS_HUB,
    },
    challenges: {
      says: [c => {
        if (c.challengeDone && c.challengeCount === c.challengeNeed) {
          return '{wistful}Do you know what I miss? The click each stone made when you lit it. {warm}I kept count from this very chair. {proud}I stayed up for the last one.';
        }
        if (c.challengeDone) return '{wistful}I used to rub that dark stone on my sleeve for luck. {amused}Wore a hole clean through the elbow. {wry}Try a new challenge at the War Table instead.';
        if (c.challengeReady) return '{cross}That ticking kept me up all night. {wry}I took two clocks apart before I thought to check the medallion. {warm}Please, take it. I’d like some sleep.';
        return '{grave}The Marshal kept a pebble for every battle she lost. {wistful}One winter we played them all out on the War Table. {wry}I won two. Win {warm}one challenge at home and I’ll give you her medallion.';
      }],
      fact: c => c.challengeDone || c.challengeReady
        ? `${c.challengeCount} of ${c.challengeNeed} stones lit · +1% max energy per stone for every hero.`
        : 'War Table · Homestead · +1% max energy per new challenge won.',
      tally: stonesLit,
      replies: [TAKE_MEDALLION, MORE],
    },
  },
};

/** The tavern's keeper (entities/models/keeper.ts): his free beers, each its name and what it gives. */
const BEERS: TalkReply[] = BREW_IDS.map((id) => ({ text: BREWS[id].def.name, note: BREWS[id].gives,
  order: `Take the ${BREWS[id].def.name}`, to: null, act: id }));
const TUNWELL_REPLIES: TalkReply[] = [
  ...BEERS,
  ask('Your first shift?', 'self'),
  ask('The Ember & Oak', 'house'),
  ask('Any advice?', 'advice'),
  ask('Chess', 'chess'),
  { ...ask('The horn at the gate', 'horn'), when: (c) => c.atticDone },
];
export const TUNWELL: Speaker = {
  id: 'keeper',
  name: KEEPER.name,
  title: KEEPER.title,
  askLabel: 'Ask Bertram',
  start: () => 'start',
  nodes: {
    start: {
      says: [],
      fact: `Free drinks · Lasts the first ${ALE_BOOST.waves} waves of your next run.`,
      takes: [
        ['start1', '{glad}Welcome to the Ember and Oak! First mug’s on the house. {curious}Which’ll it be?'],
        ['start2', '{glad}Oh, there you are! I kept your place. {amused}Had to sit in it myself for a bit.'],
        ['start3', '{glad}Come in, come in. You can tell me where you’ve been {amused}once your teeth stop rattling.'],
        ['start4', '{cross}Elbows on the bar, please. {amused}I’ve just scrubbed the tables.'],
      ],
      replies: TUNWELL_REPLIES,
    },
    self: {
      says: [],
      takes: [
        ['self1', '{proud}Bertram Tunwell. Twenty winters behind this bar. {wistful}Dad did thirty. {warm}First time he let me serve, I had to stand on a keg. {amused}Served the whole room before I worked out why I was getting shorter.', 'Your father?'],
        ['self2', '{warm}Dad used to whistle down the cellar stairs. Three notes, and I’d send up another barrel. {wistful}First night on my own, I caught myself waiting down there in the dark.', 'Heard it since?'],
        ['self3', '{wistful}That little tune of Dad’s? I heard it last market day. {warm}A lad was whistling it to his dog. {amused}I gave him an apple. The lad, I mean.', 'Retell your story'],
      ],
      replies: TUNWELL_REPLIES,
    },
    house: {
      says: [],
      takes: [
        ['house1', '{calm}The oak was a tree right here in the taproom. {cross}Mum wanted it cut down. {warm}Dad wanted a tavern. {amused}You’re leaning on the compromise.', 'And the fire?'],
        ['house2', '{proud}Folks say this fire’s never gone out. True enough. {grave}The winter the roof fell in, {warm}Mum carried the last coal to the bakehouse in a soup ladle.', 'What did it cost?'],
        ['house3', '{cross}Know what the baker charged us for keeping that coal alive? {wistful}A seat by the fire, for life. {warm}That’s why I keep the stool nearest it free.', 'Retell the tale'],
      ],
      replies: TUNWELL_REPLIES,
    },
    horn: {
      says: ['{surprised}First time it went, I dropped a full tray. {wistful}Mum used to tell me about that horn. She ran out with the soup ladle. {warm}Now I hear it and I start pouring.'],
      replies: TUNWELL_REPLIES,
    },
    advice: {
      says: [],
      takes: [
        ['advice1', '{curious}Had a fellow come in with a sack of gold once. {grave}Went back for the matching sack. {wistful}I’m still looking after his hat. {warm}Bank your haul when it’s good.', 'Another tip?'],
        ['advice2', '{thoughtful}If you start naming the things you’ll buy when you get home, that’s your cue. {grave}Bank what you’ve got. {warm}Go home and buy them.', 'One last tip?'],
        ['advice3', '{grave}When you’re down to your last breath, ask yourself who’s going to tell the tale if you stay. {warm}I’d rather hear it from you.', 'Advice again?'],
      ],
      replies: TUNWELL_REPLIES,
    },
    chess: {
      says: [],
      takes: [
        ['chess1', '{glad}A game? Aye, take a stool. {calm}Odo carved those knights to pay off a tab. {wry}One’s got my nose.'],
        ['chess2', '{curious}Hollis told you about the glass horses, did he? {grave}I put them facing the wall. {afraid}Come morning, there they were, looking right at me. {wry}We’ll use the wooden ones.'],
        ['chess3', '{warm}I learnt to play on this bar with buttons and bottle corks. {wistful}Mum took my queen and sewed it back on my coat. {glad}Shall we?'],
      ],
      replies: [{ text: 'Play Bertram', note: chessNote('bertram'), act: 'chessHere', to: null }],
    },
  },
};

/** Odo behind his counter (entities/models/merchant.ts): his trade and his curios, each bought through him (from
 *  Victor's review of #1076: a curio used walks the hero to the counter and he talks of it, then the buy; his talk has
 *  a Curios choice). His id is his counter's object's, which opens it (data/houses/merchant.ts). */
/** Odo's own quest is offered: a wave stood, and not yet taken up. */
const atticOffered = (c: TalkContext): boolean => !c.curio && c.atticAvailable && !c.atticStarted;
const ATTIC_YES: TalkReply = { text: 'Let’s go and find it', note: 'He leads the way', order: 'Go with Odo', to: null, act: 'attic', quest: true, main: true, first: true };
const ODO_REPLIES: TalkReply[] = [
  { text: 'What isn’t for sale?', note: 'Something is on his mind', order: 'Ask him', to: 'attic', quest: true, when: atticOffered },
  // (asked of a curio at its stand: the buy first, then the rest of his stock)
  { text: 'I’ll take it', note: (c) => `${c.curio?.name ?? 'The curio'} · ${c.curio?.price ?? 'gear'}`, to: null, act: 'buyCurio',
    when: (c) => !!c.curio, main: true },
  { text: 'Other curios', note: 'The rest of today’s stock', order: 'See the other curios', to: null, act: 'curios', when: (c) => !!c.curio },
  { text: 'Today’s curios', note: 'What stands on his spots', order: 'See today’s curios', to: null, act: 'curios', when: (c) => !c.curio && c.curiosLeft > 0 },
  { text: 'Swap gear', note: 'Your gear for his', to: null, act: 'trade' },
  { text: 'Furniture', note: 'Order for your home', order: 'Order furniture', to: null, act: 'furniture', when: c => !c.curio },
  ask('Yourself', 'self'),
  ask('The village', 'village'),
  ask('How curios work', 'wares'),
  ask('Chess', 'chess'),
  { ...ask('Your father’s horn', 'horn'), when: (c) => c.atticDone },
];
export const ODO: Speaker = {
  id: 'shopCounter',
  name: 'Odo',
  title: 'Merchant of fine things',
  askLabel: 'Ask Odo',
  start: (c) => (c.curio ? 'ask' : 'start'),
  nodes: {
    attic: {
      says: ['{thoughtful}You noticed. Everything in this shop has its price. {grave}There’s one thing I never put a price on, and it isn’t in the shop.'],
      replies: [{ text: 'Where is it?', to: 'atticWhere', quest: true, first: true }, ask('Another time', 'start')],
      label: 'Ask Odo',
    },
    atticWhere: {
      says: ['{thoughtful}The Hall of Heroes. Up in the attic, where I left it when I was seven. {worried}I’ve walked past that ladder for forty years.'],
      replies: [{ text: 'Why ask me?', to: 'atticWhy', quest: true, first: true }, ATTIC_YES],
      label: 'Ask Odo',
    },
    horn: {
      says: ['{warm}I stop serving when I hear it. Customers think I’m being rude. {wistful}I’m counting. {proud}So far, everybody’s come home.'],
      replies: ODO_REPLIES,
    },
    atticWhy: {
      says: ['{warm}Because you’ve stood out there in the dark and held. I never have. {grave}It was a warden’s, and it ought to be a warden who’s there when it’s found.'],
      replies: [ATTIC_YES, ask('Another time', 'start')],
      label: 'Ask Odo',
    },
    start: {
      says: [(c) => (atticOffered(c) ? '{thoughtful}Gear for gear, no coin. {worried}Sorry. My mind’s up a ladder today.' : c.curiosLeft > 0 ? '{curious}Gear for gear. What will it be?'
        : '{worried}Gear for gear, no coin. Curios are sold out today.')],
      replies: ODO_REPLIES,
    },
    ask: {
      says: [(c) => `{proud}The ${c.curio?.name ?? 'piece'}: ${c.curio?.price ?? 'gear'}, or gear worth as much. {cross}No change given.`],
      replies: ODO_REPLIES,
    },
    ...answers(ODO_REPLIES, {
      self: '{glad}Odo, at your service! Gear for gear and no coin: {wry}coin is for people without taste.',
      village: '{thoughtful}Good people, plain shelves. {warm}Hollis has books, Bertram has beer, {proud}and I have everything worth looking at.',
      wares: '{proud}A fresh lot every day. {warm}What you buy goes to your homestead, to stand where you like.',
    }),
    chess: {
      says: ['{proud}Gold and silver on blue stone. My finest set. {curious}Shall we play a game here?'],
      replies: [
        { text: 'Play Odo', note: chessNote('odo'), act: 'chessHere', to: null },
      ],
    },
  },
};

export const SPEAKERS: Record<string, Speaker> = { ...CASTLE_SPEAKERS, keeper: TUNWELL, scholar: HOLLIS, shopCounter: ODO };
