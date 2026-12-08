// What the village's folk say when talked to (ui/talk.ts shows it): each speaker's name, what he is, where his talk
// starts (a first meeting's node, another for a visit after), and his talk as nodes, each a few lines he says and the
// replies the hero can pick, each leading to another node or ending it. A line or a reply may read the talk's context
// (whether they've met, what's been asked before, the hero's class and records: `TalkContext`), and a node asked before
// may say something else the second time (`again`). What's been asked is kept in the hero's profile (`Profile.talk`).
// The library's Brother Hollis (entities/models/scholar.ts) is the first; his `rumour` hints at a place behind the
// hall of heroes, which a hero past wave 15 is asked to find (`trials`: the ruins and the stone chamber under them,
// data/trials.ts). The village's names are read from its data, so none goes stale.
import { HOUSES } from './houses';
import { BIOMES } from './biomes';
import { ENEMIES } from './enemies';
import type { ClassDef, Profile } from '../types';
import type { FolkId } from '../ui/guide/folkPortraits';
import { KEEPER } from './tavern';
import { TRIALS_QUEST, TRIALS_WAVE } from './trials';

/** What a talk knows as it's had: whether this is the first meeting, how many times they've talked before, whether a
 *  node was heard (in an earlier talk or this one), the hero's class and his records. */
export interface TalkContext {
  first: boolean;
  visits: number;
  heard: (node: string) => boolean;
  cls: ClassDef;
  records: Profile['records'];
  /** Hollis's hunt (game/hollisQuest.ts, told by ui/talk.ts: data stays pure) */
  questAvailable: boolean;
  questStarted: boolean;
  questDone: boolean;
  /** every page found, the circlet not yet given */
  questFound: boolean;
  questCount: number;
  questNeed: number;
  /** the curio of Odo's the hero asked about at its stand (its name, its line and his price in words), or none */
  curio: { name: string; line: string; price: string } | null;
  /** how many of the day's curios still stand on his spots for this hero */
  curiosLeft: number;
  /** the Trials' quest (game/trialsQuest.ts): offered (wave 15 reached on a battleground), taken up, the chamber found */
  trialsAvailable: boolean;
  trialsStarted: boolean;
  trialsFound: boolean;
}
/** A line, as it is or as the talk's context has it. */
export type Said = string | ((c: TalkContext) => string);
/** What a reply does besides leading on (ui/talk.ts tells main.ts): `ale`, the tavern's keeper pours one;
 *  `quest`, Hollis's hunt is taken up (game/hollisQuest.ts); `reward`, the circlet taken from his hand; `trade`, Odo's
 *  trade opened; `curios`, his curios of the day listed; `buyCurio`, the curio asked about shown to buy
 *  (ui/screens/decor); `trials`, Hollis's quest under the ruins taken up (game/trialsQuest.ts). */
export type TalkAct = 'ale' | 'buyCurio' | 'curios' | 'quest' | 'reward' | 'trade' | 'trials';
/** A reply the hero can pick: what he says, the node it leads to (none: the talk ends), when it's offered, what it
 *  does, and whether it's the quest's own (shown with its mark: ui/talk.ts). */
export interface TalkReply { text: Said; to: string | null; when?: (c: TalkContext) => boolean; act?: TalkAct; quest?: boolean }
/** A node of a talk: what's said (`again` instead when it was heard before), and the replies to it. */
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

const BYE: TalkReply = { text: 'Farewell, Brother.', to: null };
const MORE: TalkReply = { text: 'Something else...', to: 'more' };
/** the topics he can be asked about, the third the rumour (lab `houses` asks it by its key) */
const TOPICS: TalkReply[] = [
  { text: 'Tell me about yourself.', to: 'self' },
  { text: 'Tell me about the village.', to: 'village' },
  { text: 'Heard anything strange lately?', to: 'rumour' },
  { text: 'What waits on the battlegrounds?', to: 'fields' },
  // (once the hero has fought: there's something to say of him)
  { text: 'What do you make of me?', to: 'me', when: (c) => c.records.runs > 0 },
  // (his side quest, once wave 10 stands anywhere: a marked quest option, issue #929)
  { text: 'A loose page? (Quest)', to: 'quest', when: (c) => c.questAvailable && !c.questDone && !c.questFound, quest: true },
  // (every page found: handed in to him, and the circlet given, issue #929)
  { text: 'I found all ten pages. (Quest)', to: 'questHand', when: (c) => c.questFound, quest: true },
  { text: 'About the circlet. (Quest)', to: 'questDone', when: (c) => c.questDone, quest: true },
  // (the way into the Trials, once wave 15 stands on a battleground: from Kenneth's design)
  { text: 'The ruins behind the hall? (Quest)', to: 'trials', when: (c) => c.trialsAvailable && !c.trialsStarted, quest: true },
  { text: 'About the ruins. (Quest)', to: 'trialsOn', when: (c) => c.trialsStarted, quest: true },
  BYE,
];

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** what he makes of each class on sight (a class not here: what he says of anyone) */
const OF_CLASS: Record<string, string> = {
  mage: 'One of the arcane sort. You smell faintly of thunder. Kindly keep it away from the paper.',
  warrior: 'Plate and steel. You clank, you know. In a library.',
  ranger: 'A hunter, by the bow. You walk softly, at least. The books are grateful.',
};
const ofClass = (c: TalkContext): string => OF_CLASS[c.cls.id] ?? 'You have the look of someone who argues with monsters.';

/** his greeting on a visit after the first: by how often they've talked, and what's been asked */
function welcomeBack(c: TalkContext): string {
  if (c.heard('behind')) return 'Ah, my fellow conspirator. Any word of that door? No? Nor from me.';
  if (c.visits === 1) return 'Back so soon? Good. Most people visit a library once, to be polite.';
  if (c.visits < 5) return 'You again. Sit, if you can find a chair that is not holding a book.';
  return 'My most faithful reader. The shelves have started to expect you.';
}

/** what he makes of the hero's records */
function ofRecords(c: TalkContext): string {
  const r = c.records;
  if (r.bestWave === 0) return `${plural(r.runs, 'venture')} out, and no wave cleared yet. Every chronicle begins with a blank page.`;
  const banked = r.banked ? `and your spoils banked ${plural(r.banked, 'time')}` : 'and nothing banked yet. Brave, or careless';
  return `${plural(r.runs, 'venture')}, wave ${r.bestWave} at your best, ${banked}. ${HOUSES.records.name} keeps the sums; I keep the gossip.`;
}

export const HOLLIS: Speaker = {
  id: 'scholar',
  name: 'Brother Hollis',
  title: 'Keeper of the Library',
  portrait: 'scholar',
  start: (c) => (c.first ? 'meet' : 'back'),
  nodes: {
    meet: {
      says: ['Mm? Ah. A visitor. A new face, too.',
        'Hollis. Brother Hollis, keeper of these shelves. Mind the candle, if you would: these pages are older than the village.',
        ofClass],
      replies: TOPICS,
    },
    back: {
      says: [welcomeBack, 'What shall it be today?'],
      replies: TOPICS,
    },
    more: {
      says: ['Ask, then. I have all the time in the world, and most of it in writing.'],
      replies: TOPICS,
    },

    // --- himself, and his scripture ---
    self: {
      says: ['I keep the books, and the books keep me.',
        'I came up the valley road as a novice, with a satchel of candles and a borrowed pen. That was forty winters ago. I still have the pen.'],
      again: ['Still Hollis. Still keeping the books. The pen is still borrowed.'],
      replies: [{ text: 'What are you reading?', to: 'scripture' }, { text: 'Why stay here?', to: 'stay' }, MORE, BYE],
    },
    scripture: {
      says: ['The Concordance of the Wardens. Half of it is prayers, and the other half is arguments about the prayers.',
        'The arguments are better written. Brother Ansel\'s margins alone run to three volumes, mostly insults.'],
      replies: [{ text: 'What do the Wardens teach?', to: 'wardens' }, MORE, BYE],
    },
    wardens: {
      says: ['That a light kept is worth more than a light carried. That every wall was a door once.',
        'And that one should never lend a book to a mason. That last is not scripture. It is experience.'],
      replies: [{ text: 'Every wall was a door?', to: 'rumour' }, MORE, BYE],
    },
    stay: {
      says: ['Where else? The battlegrounds take the brave and give back stories. Someone must write them down before they grow in the telling.',
        'Tell me what you fight out there, and I will. The Codex at the back wall remembers what we forget.'],
      replies: [MORE, BYE],
    },

    // --- the village and its houses ---
    village: {
      says: ['Wardenhollow. Small, stubborn, and older than it looks. Most of its stones were something else before they were walls.'],
      replies: [{ text: 'And its houses?', to: 'houses' }, { text: 'The great hall on the terrace?', to: 'hall' }, MORE, BYE],
    },
    houses: {
      says: [
        `${HOUSES.records.name}, across the square: the ledgers of every run banked, kept by people who cannot keep their own accounts.`,
        `${HOUSES.tavern.name} pours a fair ale and a poor philosophy. Odo trades gear for gear at ${HOUSES.merchant.name}, no coin. Count your fingers after.`,
        'And this one you know. Mind the third shelf. It bites.'],
      replies: [{ text: 'The great hall on the terrace?', to: 'hall' }, MORE, BYE],
    },
    hall: {
      says: ['The great hall keeps the heroes who have stood in this village. You may find a familiar face among them.',
        'Change your road there, if you tire of the one you walk. I am told it is a very modern custom.'],
      replies: [{ text: 'And behind the hall?', to: 'rumour' }, MORE, BYE],
    },

    // --- the secret behind the great hall ---
    rumour: {
      says: ['Strange? Lean closer. The walls of a library have very good ears.',
        'The oldest charters speak of a door behind the great hall. Not its front: behind it, where the hall backs onto the hill.',
        'Sealed since before my time. The masons swear there is nothing there. Masons swear a great deal.'],
      again: ['The door again? You have the itch, then. So have I.',
        'Still sealed, still behind the great hall, still sworn at by masons.'],
      replies: [{ text: 'What lies behind it?', to: 'behind' }, { text: 'Who sealed it?', to: 'sealed' }, MORE, BYE],
    },
    behind: {
      says: ['If I knew, I would not be whispering.',
        'Every book that mentions it has a page torn out. Every one. When I find the key, you will be the first to hear of it.'],
      replies: [{ text: 'Can I help you find the key?', to: 'key' }, { text: 'Who sealed it?', to: 'sealed' }, MORE,
        { text: 'Between us. Farewell.', to: null }],
    },
    sealed: {
      says: ['The charters say the Wardens did, the year the first battleground opened. They say it in very small letters, as if hoping no one would read that far.',
        'I read that far. I always read that far.'],
      replies: [{ text: 'What lies behind it?', to: 'behind', when: (c) => !c.heard('behind') }, MORE, BYE],
    },
    key: {
      says: ['Help? Bring me what you learn out there, and listen when I read it back. Keys are rarely keys. Usually they are a sentence someone did not finish.',
        'And keep it between us. The masons talk.'],
      replies: [MORE, { text: 'Between us. Farewell.', to: null }],
    },

    // --- the battlegrounds and their bosses ---
    fields: {
      says: [`Two are open to us: ${BIOMES.crypt.title}, under the old chapel, and ${BIOMES.forest.title}, past the campfire road.`,
        'Each gives up its spoils for a while. Then something larger comes to take them back.'],
      replies: [{ text: `${BIOMES.crypt.title}?`, to: 'crypt' }, { text: `${BIOMES.forest.title}?`, to: 'forest' },
        { text: 'Why bank, and not press on?', to: 'bank' }, MORE, BYE],
    },
    crypt: {
      says: [`${BIOMES.crypt.title} was a resting place before it was a battleground. Now nothing rests there.`,
        `At its deepest waits ${ENEMIES.colossus.name}. Bones, mostly, but organised. I find that the worst kind.`],
      replies: [{ text: `${BIOMES.forest.title}?`, to: 'forest' }, MORE, BYE],
    },
    forest: {
      says: [`${BIOMES.forest.title} grew over a road the Wardens built. The road is still under there, being strangled politely.`,
        `Its heart is ${ENEMIES.thornheart.name}: old wood, and an older temper. Bring fire, and bring friends.`],
      replies: [{ text: `${BIOMES.crypt.title}?`, to: 'crypt' }, MORE, BYE],
    },
    bank: {
      says: ['Because the dead keep nothing. After every wave you choose: carry home what you have, or go deeper for better.',
        'I have written a great many stories that ended one wave too late. Write me one that ends at the right moment.'],
      replies: [MORE, BYE],
    },

    // --- his lost parchments (the side quest, issue #929) ---
    quest: {
      says: [(c) => c.questStarted
        ? `You carry ${c.questCount} of ${c.questNeed} pages. The rest lie where the village left them: by water and board, by fire and fence, on both roads out, at the stair's foot, and four within doors, among shelves and ledgers and ale.`
        : 'Ten pages, torn from the charters, scattered by a draught I refuse to blame. Find every one, and the charters are whole.',
      'Quest: Hollis’s Lost Parchments. Objective: bring home all 10 lost parchments, round the village and its houses. Reward: Hollis’s Circlet, +2% movement speed, every hero, forever.'],
      again: [(c) => `Still ${c.questNeed - c.questCount} pages out, then. Water, board, fire, fence, both roads, the stair, and four within doors.`],
      replies: [{ text: 'I’ll find them all.', to: 'questTake', act: 'quest', quest: true }, MORE, BYE],
    },
    questTake: {
      says: ['Then look low and look high, and mind the shelves that bite. Taken up: Hollis’s Lost Parchments (0 of 10).'],
      replies: [MORE, BYE],
    },
    // (he holds the circlet out to the hero while this shows: world/scholarRounds.ts `offer`, told by ui/talk.ts)
    questHand: {
      says: ['All ten? Let me see. Water-stained, boot-printed, and every one of them here. The charters are whole again.',
        'Then this is yours to keep: the circlet of the first wardens, waiting in my drawer for feet worth quickening. It is not for wearing. Set it on its cushion in your homestead, among your trophies, and every hero who lives here will move the lighter for it.'],
      again: ['The circlet still waits for you to carry it to your homestead.'],
      replies: [{ text: 'Take the circlet.', to: null, act: 'reward', quest: true }, { text: 'Not yet.', to: null }],
    },
    questDone: {
      says: ['The charters are whole, and the circlet rests on its cushion in your homestead. No one wears it: it is kept, and its blessing goes with every hero who lives here, +2% movement speed, forever.',
        'Keep it dusted, and keep it from the masons.'],
      replies: [MORE, BYE],
    },

    // --- the way under the ruins (the Trials' quest, from Kenneth's design) ---
    trials: {
      says: [`You have stood ${TRIALS_WAVE} waves deep. Then you are the one I have been waiting for, and did not dare ask.`,
        'Behind the great hall, where it backs onto the hill, there are old ruins, and among them a stair going down into the hill. The masons call it a cellar. The charters call it the way down to the Waking Stone.',
        'Something sleeps under the village. The Wardens set guardians over it, and they say the guardians test whoever comes, and give the worthy something of their own.',
        `Quest: ${TRIALS_QUEST.title}. Objective: go down the sunken stair in the ruins behind the hall of heroes, and find the chamber below.`],
      replies: [{ text: 'I’ll go down and see.', to: 'trialsTake', act: 'trials', quest: true }, MORE, BYE],
    },
    trialsTake: {
      says: [`Hold fast to the rock as you go: it gives way only to the willing. Taken up: ${TRIALS_QUEST.title}.`],
      replies: [MORE, BYE],
    },
    trialsOn: {
      says: [(c) => (c.trialsFound
        ? 'You found it! The chamber, the stone, all of it, under our feet the whole time. Did it wake? Did anything wake?'
        : 'The old stair among the ruins, behind the great hall: down it, all the way. Tell me everything you see.'),
      (c) => (c.trialsFound
        ? 'The charters say its guardians stir only when the stone is ready. Touch it, and listen; and come back to me when it answers.'
        : 'And mind the dark. The Wardens did not build that place to be comfortable.')],
      replies: [MORE, BYE],
    },

    // --- the hero himself ---
    me: {
      says: [ofClass, ofRecords],
      replies: [MORE, BYE],
    },
  },
};

/** The tavern's keeper (entities/models/keeper.ts): a free ale offered, and a word about himself and his house. */
const BEER: TalkReply = { text: 'A free beer? Aye, pour me one!', to: null, act: 'ale' };
const DONE: TalkReply = { text: 'Another time, Bertram.', to: null };
export const TUNWELL: Speaker = {
  id: 'keeper',
  name: KEEPER.name,
  title: KEEPER.title,
  portrait: 'bertram',
  start: () => 'start',
  nodes: {
    start: {
      says: ['Well now! Come in, come in, shut that door on the cold.',
        'You\'ve the look of someone just back through a portal. First one\'s on the house: a free beer?'],
      replies: [BEER, { text: 'Who are you?', to: 'who' }, { text: 'Tell me about this place.', to: 'house' }, DONE],
    },
    who: {
      says: ['Bertram Tunwell. Twenty winters behind this bar, and my father thirty before me.',
        'Heroes come in muddy and go out singing. Keeping it that way is the whole of the job.'],
      replies: [BEER, { text: 'Tell me about this place.', to: 'house' }, DONE],
    },
    house: {
      says: ['The Ember & Oak. The fire\'s never once gone out, and the oak is the bar you\'re leaning on.',
        'Parties gather at the round table by the hearth, and the board by the door has their notices. And the ale is my own brew.'],
      replies: [BEER, { text: 'Who are you?', to: 'who' }, DONE],
    },
  },
};

/** Odo behind his counter (entities/models/merchant.ts): his trade and his curios, each bought through him (from
 *  Victor's review of #1076: a curio used walks the hero to the counter and he talks of it, then the buy; his talk has
 *  a Curios choice). His id is his counter's object's, which opens it (data/houses/merchant.ts). */
const TRADE: TalkReply = { text: 'Show me your gear.', to: null, act: 'trade' };
const CURIOS: TalkReply = { text: 'Show me your curios.', to: null, act: 'curios', when: (c) => c.curiosLeft > 0 };
const SO_LONG: TalkReply = { text: 'Not today, Odo.', to: null };
export const ODO: Speaker = {
  id: 'shopCounter',
  name: 'Odo',
  title: 'Merchant of fine things',
  portrait: 'odo',
  start: (c) => (c.curio ? 'ask' : 'start'),
  nodes: {
    start: {
      says: [(c) => (c.first ? 'Welcome, welcome! Odo, at your service. Gear for gear here, no coin: coin is for people without taste.'
        : 'Back again! Odo never forgets a face, or what it traded.'),
      (c) => (c.curiosLeft > 0 ? 'Gear for your gear, or one of my curios for a look at your gear. What will it be?'
        : 'Gear for your gear, then. My curios are all spoken for today.')],
      replies: [TRADE, CURIOS, { text: 'Tell me about your curios.', to: 'curios' }, SO_LONG],
    },
    curios: {
      says: ['Fine things, from far places. A few on show at a time, four at most, and a fresh lot every day at the turn of the day.',
        'Bought, a piece is gone from its stand till the next lot, and it goes to your homestead, by the notice board, to stand in its living room.',
        'Seen one you own already? Buy it again: a pair on a mantel looks very well.'],
      replies: [TRADE, CURIOS, SO_LONG],
    },
    ask: {
      says: [(c) => `Ah, the ${c.curio?.name ?? 'piece'}. You have an eye.`, (c) => c.curio?.line ?? '',
        (c) => `For that one I ask ${c.curio?.price ?? 'gear'}, or any gear worth as much. And no change given, mind.`],
      replies: [{ text: 'I\'ll take it.', to: null, act: 'buyCurio' },
        { text: 'Show me your other curios.', to: null, act: 'curios' }, TRADE, SO_LONG],
    },
  },
};

export const SPEAKERS: Record<string, Speaker> = { keeper: TUNWELL, scholar: HOLLIS, shopCounter: ODO };
