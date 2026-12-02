// Insights (#964): what a hero learns of a foe by studying it in the library (game/insights.ts, game/study.ts), and the
// small, temporary edge it gives him against that foe alone. Every number to tune is here, in one table: the bonus
// (+5 to 10% damage, smaller for the big foes and the bosses), how much damage dealt to that foe it lasts for (its
// budget: from Kenneth, an Insight lasts "for an amount of DAMAGE dealt to that foe, not waves and not kills"), and
// how long its study takes (longer for the weak foes, whose bonus is bigger); with the facts and tips his books tell
// him as he reads, newly written for each foe (shown in the guide once learned).
import type { EnemyId } from './enemies';

// (the library's object of it: the scroll shelf, whose menu's tabs pick a study and switch the Insights:
// data/houses/library.ts, ui/screens/study)
declare module './village' { interface VillageUses { study: true } }

/** One foe's Insight: its damage bonus (a share: 0.08 is +8%), the damage he deals that foe it lasts for, how long
 *  its first study's reading takes (s, all its books together: the walks between them add a few), how many books
 *  it's read from, the foes it also counts against (a boss's twin), the bosses whose fall lets it be studied (none:
 *  met is enough, or its own fall for a boss), and what the books tell. */
export interface InsightDef {
  bonus: number;
  /** the damage the hero deals that foe (its kind, and `also`) while it's on before it runs out: its life at wave 10
   *  (`SCALING.life(10)`, x4.6) times how many of it the Insight lasts for. A common foe's is some three of it a
   *  fight for as many fights as it lasted when it was counted in fights (20 to 22, a fight a wave he struck it in), a
   *  big foe's (the Brute, the Barkhide Hulk) 1.2 a fight, as fewer come, and a boss's three of its lives; rounded to
   *  500. Life grows with the wave, so at wave 20 it runs out in some 40% of that, at wave 5 lasts twice as long, and
   *  a party's foes have more life to spend it on. */
  budget: number;
  read: number;
  books: number;
  also?: readonly EnemyId[];
  beatenBy?: readonly EnemyId[];
  /** one line read from each book, in order (as many as `books`, at least) */
  facts: readonly string[];
}

/** what holds for every Insight: the most switched on at once, the share of a first study's reading a study again
 *  takes, and its books (one fewer, two at least); how long the leave prompt stays with no more input (s) */
export const INSIGHTS = { mostOn: 5, again: 0.5, prompt: 2.5 };

/** the Insights by foe (a foe without one can't be studied) */
export const INSIGHT_DEFS: Partial<Record<EnemyId, InsightDef>> = {
  // (by foe, in their names' order)
  barkhulk: {
    bonus: 0.07, budget: 84000, read: 34, books: 3,
    facts: [
      'Its bark is a hand thick, but the seams where its limbs bend are soft green wood: blows that land there bite deep.',
      'The vine it sends is part of its own root. While the vine creeps, the Hulk itself is rooted and cannot turn to slam.',
      'Rangers of old cut the vine near its tip: a dash across it, not away from it, is what frees you.',
    ],
  },
  bellwarden: {
    bonus: 0.06, budget: 63500, read: 28, books: 3, beatenBy: ['bellwarden', 'cantor'],
    facts: [
      'The bells were cast for the ossuary\'s chapel; the ghosts that hold them are the bell-ringers who never left.',
      'A bell must swing back before it tolls. Count the swing, and step in the moment after the ring fades.',
      'Its bronze is cracked: struck while it is still ringing, it loses its voice for a breath.',
    ],
  },
  brute: {
    bonus: 0.07, budget: 79000, read: 34, books: 3,
    facts: [
      'A brute is a cinder that never cooled: its crust cracks open as it slams, baring the molten core beneath.',
      'The lava it lobs takes a heartbeat to fall. A brute that has just thrown cannot slam until its arm comes back.',
      'Its own heat makes it slow to turn: circle to its flank and it must shuffle round before it can strike.',
    ],
  },
  cantor: {
    bonus: 0.05, budget: 52500, read: 26, books: 3, beatenBy: ['cantor'],
    facts: [
      'The Cantor was the ossuary\'s choirmaster. Its bell-heart still keeps the old hours, and it sings on the hour it died.',
      'Its ward is woven from the two bells\' tolls: with one bell silent, the ward is half as thick.',
      'When its ribs open after a cast, the bell-heart is bare and every blow rings straight through it.',
    ],
  },
  colossus: {
    bonus: 0.05, budget: 72000, read: 26, books: 3, beatenBy: ['colossus'],
    facts: [
      'The Colossus is hollow: a shell of crypt stone round a void that calls the Voidlings home to it.',
      'Its magma bolts are its own heat spilling out. After two volleys it must cool, and closes in to slam.',
      'The stone of its legs is the oldest and the most cracked: heroes who struck low wore it down fastest.',
    ],
  },
  husk: {
    bonus: 0.09, budget: 39500, read: 46, books: 4,
    facts: [
      'Husks are the crypt\'s old dead, raised hollow: no heart beats in them, so they never tire and never flee.',
      'Its long reach comes from arms that have stretched in death. The arm rises a full breath before it falls.',
      'A husk turns slowly once it has begun to swing: step past its shoulder and the blow falls on nothing.',
      'They follow the loudest thing they hear. In a fight that is the hero swinging, so they come straight on.',
    ],
  },
  imp: {
    bonus: 0.1, budget: 19500, read: 52, books: 4,
    facts: [
      'Voidlings are torn from the dark between places. Away from their pack they lose heart and their claws grow weak.',
      'They are light as dry leaves: every blow throws them, and a thrown Voidling must find its feet before it claws again.',
      'A pack circles to close a ring round its prey. A wall at your back leaves them half a ring to fill.',
      'Their hide is thin as smoke. A blow that would scratch a husk cuts a Voidling clean through.',
    ],
  },
  mossback: {
    bonus: 0.09, budget: 43500, read: 46, books: 4,
    facts: [
      'Mossbacks are grazers of the deep wood that learnt to hunt; the moss on their backs is centuries thick.',
      'The moss soaks up blows on its back. Struck from the front, where the hide is bare, it is far softer.',
      'It plants its forefeet before every swing: when they dig in, step back out of its reach.',
      'They tire on long chases. A Mossback that has walked far swings slower, and its wind-up grows longer.',
    ],
  },
  rootmother: {
    bonus: 0.05, budget: 55500, read: 26, books: 3, beatenBy: ['rootmother'],
    facts: [
      'The Rootmother is older than the Thornwood: every tree in it grew from a seed she let fall.',
      'Each branch she throws is torn from her own crown. As her crown thins, so does her aim.',
      'Her heart opens to breathe. Strike it then, and the whole tree shudders down to its roots.',
    ],
  },
  sporecaller: {
    bonus: 0.08, budget: 29000, read: 40, books: 4,
    facts: [
      'A Sporecaller is a mushroom ring that walked away from its circle; it is never far from damp earth.',
      'It must breathe in to throw. Its cap swells before every orb, and that is the moment to step aside.',
      'It ducks only what it sees coming at it. A blow from its side or a spreading blast finds it every time.',
      'Its spores drift ahead of where you are going. Stop short, or turn back, and the orb flies past.',
    ],
  },
  stag: {
    bonus: 0.05, budget: 41500, read: 26, books: 3, beatenBy: ['stag'],
    facts: [
      'The Stag of Ash was the Thornwood\'s great hart until a fire it fled from caught in its antlers and never went out.',
      'It charges down the lane it has burnt, and cannot turn once it runs: whatever stands at the lane\'s end stops it.',
      'Stunned against stone, its embers dim. That is when its charred hide is thinnest.',
    ],
  },
  thornheart: {
    bonus: 0.05, budget: 75000, read: 26, books: 3, beatenBy: ['thornheart'],
    facts: [
      'The Elder Thornheart is the oldest tree of the wood to wake. Its roar is the sound of its roots tearing loose.',
      'Its spore volleys come in pairs, the second aimed where you are going: change your step between them.',
      'Its bark splits after a slam. The wood beneath is green and soft for a moment before it closes again.',
    ],
  },
  thornling: {
    bonus: 0.1, budget: 17000, read: 52, books: 4,
    facts: [
      'Thornlings are the Thornwood\'s brambles given legs; they hunt in packs because alone they are only twigs.',
      'They are as quick as any hero, but light: a blow sends one tumbling, and it must find its feet again.',
      'A pack spreads round its prey. Give them only one side to come from and they bunch together.',
      'Their thorns are sharp but brittle. Anything that strikes a crowd breaks many at once.',
    ],
  },
  twinslab: {
    bonus: 0.05, budget: 83000, read: 26, books: 3, also: ['twinreliquary'], beatenBy: ['twinslab'],
    facts: [
      'Slab and Reliquary were the ossuary\'s gravediggers, brothers who swore to be buried together. The chain is that oath.',
      'Their one life flows both ways along the chain: what one twin takes, the other feels.',
      'The chain pulls hardest when they stand far apart; keep between them only a moment, never to stand.',
    ],
  },
  witch: {
    bonus: 0.08, budget: 32000, read: 40, books: 4,
    facts: [
      'Rift Witches were the village\'s own seers, who looked too long into the void and stepped through it.',
      'She blinks only from what comes at her face. A blow from her side or while she casts lands every time.',
      'Her orbs lead your run. Stop, or turn back, as her arms rise, and they fly past where you would have been.',
      'Each blink costs her. A witch that has just blinked is slow to blink again.',
    ],
  },
};

/** the foes `id`'s Insight counts against: itself, and a boss's twin */
export const insightFoes = (id: EnemyId): readonly EnemyId[] => [id, ...(INSIGHT_DEFS[id]?.also ?? [])];

/** the foe whose Insight counts against `id` (the twin's for Reliquary), or null */
export function insightOf(id: EnemyId): EnemyId | null {
  if (INSIGHT_DEFS[id]) return id;
  for (const [key, def] of Object.entries(INSIGHT_DEFS) as [EnemyId, InsightDef][]) if (def.also?.includes(id)) return key;
  return null;
}
