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
      'Its bark is a hand thick, grown ring on ring like any oak\'s: one felled in the old days counted four hundred. Fire only blackens it; an axe must bite the same cut again and again.',
      'The vine it sends is part of its own root. While the vine creeps, the Hulk itself is rooted and cannot turn to slam. Its back is yours while the vine creeps.',
      'Rangers of old cut the vine near its tip: a dash across it, not away from it, is what frees you. Wardens taught it to every forester\'s child before the deep wood.',
    ],
  },
  bellwarden: {
    bonus: 0.06, budget: 63500, read: 28, books: 3, beatenBy: ['bellwarden', 'cantor'],
    facts: [
      'The bells were cast for the ossuary\'s chapel; the ghosts that hold them are the bell-ringers who never left. On still nights the village can hear them practise.',
      'A bell must swing back before it tolls. Count the swing, and step in the moment after the ring fades. The ghost has no breath to hurry it.',
      'Its bronze cracked the night the chapel fell, and every toll it rings since is half a note flat. The Cantor\'s choir never sang in tune with it again.',
    ],
  },
  brute: {
    bonus: 0.07, budget: 79000, read: 34, books: 3,
    facts: [
      'A brute is a cinder that never cooled: its crust cracks open as it slams, baring the molten core beneath. The crypt\'s flagstones still hold the scorched prints of the first one ever seen.',
      'The lava it lobs takes a heartbeat to fall. A brute that has just thrown cannot slam until its arm comes back. Close in while that arm swings back.',
      'Its own heat makes it slow to turn: circle to its flank and it must shuffle round before it can strike. Smiths of the village once begged for its cooling crust to temper blades.',
    ],
  },
  cantor: {
    bonus: 0.05, budget: 52500, read: 26, books: 3, beatenBy: ['cantor'],
    facts: [
      'The Cantor was the ossuary\'s choirmaster. Its bell-heart still keeps the old hours, and it sings on the hour it died. Its songs have no words left.',
      'Its ward is woven from the two bells\' tolls, the old chapel\'s hymn sung round and round without an end. Silence the bells and the hymn falls apart.',
      'When its ribs open after a cast, the bell-heart is bare and every blow rings straight through it. The old choir called that note the last amen.',
    ],
  },
  colossus: {
    bonus: 0.05, budget: 72000, read: 26, books: 3, beatenBy: ['colossus'],
    facts: [
      'The Colossus is hollow: a shell of crypt stone round a void that calls the Voidlings home to it. Strike it and the void inside answers with an echo.',
      'Its magma bolts are its own heat spilling out: the fire that hollowed it still burns where its heart should be. No water ever put it out.',
      'The masons who raised the crypt never cut its stone. The ossuary\'s records say only that it walked in one night. Its footprints end at the crypt\'s door.',
    ],
  },
  dunestinger: {
    bonus: 0.07, budget: 79000, read: 34, books: 3,
    facts: [
      'A Dunestinger sheds its shell every tenth summer, and hides for a week until the new one hardens. Nomads roof their houses with the old plates.',
      'The venom wells up in its tail before each throw. While it glows the pincers hang still, and there is time to come in close.',
      'It hears with its small legs, through the sand. Heroes who stood still heard it stop too, and turn its great head slowly from side to side.',
    ],
  },
  dustdjinn: {
    bonus: 0.08, budget: 29500, read: 40, books: 4,
    facts: [
      'A Dust Djinn is a storm that learnt to talk and has not stopped since. It laughs before it throws, and the laugh takes just as long as the throw.',
      'It has no feet to plant. When it casts it must hold the whole whirl still beneath it, and while it does it cannot slip away.',
      'It watches what is before it and forgets what is beside it. Two heroes who part ways will always find one of them unseen.',
      'The gold is real, and none of it was paid for. Merchants of the old caravans kept lists of what the wind had borrowed.',
    ],
  },
  husk: {
    bonus: 0.09, budget: 39500, read: 46, books: 4,
    facts: [
      'Husks are the crypt\'s old dead, raised hollow: no heart beats in them, so they never tire and never flee. Their own priests would not know the grey, drawn faces now.',
      'Its long reach comes from arms that have stretched in death. The arm rises a full breath before it falls. Step back as the arm goes up and the blow falls on empty floor.',
      'The wrappings they wear were their burial linen. Some still carry the names their families stitched there. The keeper of records copies down every name a hero brings back from the crypt.',
      'They follow the loudest thing they hear. In a fight that is the hero swinging, so they come straight on. Bells were rung at funerals here to drown the noise for them.',
    ],
  },
  imp: {
    bonus: 0.1, budget: 19500, read: 52, books: 4,
    facts: [
      'Voidlings are torn from the dark between places, and they come through it together: none was ever seen alone. Scholars argue whether they are many creatures or one torn into pieces, each still looking for the rest.',
      'They are light as dry leaves: every blow throws them, and a thrown Voidling must find its feet before it claws again. Their claws are what wound, never their weight; there is almost nothing to them at all.',
      'A pack circles to close a ring round its prey. A wall at your back leaves them half a ring to fill. Heroes who fought them in the old wars fought with their backs to standing stones.',
      'Their hide is thin as smoke. A blow that would scratch a husk cuts a Voidling clean through. What is left of one fades in a breath, and leaves only a cold spot behind.',
    ],
  },
  linenbound: {
    bonus: 0.09, budget: 41000, read: 46, books: 4,
    facts: [
      'The Linenbound were the tomb builders\' own guards, wrapped with honour and asked to keep watch a little longer. Nobody ever came to relieve them.',
      'The bindings are wound tight at the shoulder, so the arm goes up slowly. Once it has swung it must gather itself again, and that is the time to strike.',
      'The collar tells its rank: gold for a captain, blue glass for the gate watch. Each wears both, because each was promoted while it slept.',
      'It keeps the old rounds, tomb to tomb, and nods to the statues as it goes by. Travellers who stood very still were nodded to as well.',
    ],
  },
  mossback: {
    bonus: 0.09, budget: 43500, read: 46, books: 4,
    facts: [
      'Mossbacks are grazers of the deep wood that learnt to hunt; the moss on their backs is centuries thick. The oldest were already grazing these woods before the village raised its first wall.',
      'Herbalists of the village once scraped its moss for poultices, from Mossbacks that had died of age. The poultices drew fever from a wound overnight, and the old women still swear by them.',
      'It plants its forefeet before every swing: when they dig in, step back out of its reach. The ground shakes before the swing comes; feel it through your boots and give ground.',
      'Ferns and toadstools grow in the moss of the oldest ones, so a Mossback standing still is taken for a mound. Hunters have walked right up to one and sat down on it to rest.',
    ],
  },
  rootmother: {
    bonus: 0.05, budget: 55500, read: 26, books: 3, beatenBy: ['rootmother'],
    facts: [
      'The Rootmother is older than the Thornwood: every tree in it grew from a seed she let fall. The village calls her the first tree.',
      'Each branch she throws is torn from her own crown, and each grows back by the next spring. Foresters burn the fallen branches, lest they take root.',
      'Her heart opens to breathe. Strike it then, and the whole tree shudders down to its roots. It closes again before long, so be ready.',
    ],
  },
  sandnip: {
    bonus: 0.1, budget: 19500, read: 52, books: 4,
    facts: [
      'Sandnips polish their wing cases on the dunes each dawn. The brighter the case, the older the beetle. The oldest shine so bright that a whole pack will follow one home.',
      'The hard case covers the back alone. Its belly is soft, and it shows that belly each time it rears up to nip.',
      'They steer by the sun and grow muddled at noon, when it stands straight overhead. Caravans used to cross the open sand at midday for that reason.',
      'The wings under the case still buzz but have not lifted one in a thousand years. They hum when it is cross, so a pack is heard before it is seen.',
    ],
  },
  sporecaller: {
    bonus: 0.08, budget: 29000, read: 40, books: 4,
    facts: [
      'A Sporecaller is a mushroom ring that walked away from its circle; it is never far from damp earth. Where it has stood a while, new toadstools come up in a ring.',
      'It must breathe in to throw. Its cap swells before every orb, and that is the moment to step aside. The swelling is slow, and easy to see from afar.',
      'It ducks only what it sees coming at it. A blow from its side or a spreading blast finds it every time. Foragers learnt to come at a ring from the side.',
      'Its spores drift ahead of where you are going. Stop short, or turn back, and the orb flies past. Running straight on is what it counts on.',
    ],
  },
  stag: {
    bonus: 0.05, budget: 41500, read: 26, books: 3, beatenBy: ['stag'],
    facts: [
      'The Stag of Ash was the Thornwood\'s great hart until a fire it fled from caught in its antlers and never went out. The forest still smells of smoke.',
      'It charges down the lane it has burnt, and cannot turn once it runs: whatever stands at the lane\'s end stops it. Stand before a rock.',
      'Stunned against stone, its embers dim. That is when its charred hide is thinnest. Strike hard and quickly before it wakes again from the daze.',
    ],
  },
  thornheart: {
    bonus: 0.05, budget: 75000, read: 26, books: 3, beatenBy: ['thornheart'],
    facts: [
      'The Elder Thornheart is the oldest tree of the wood to wake. Its roar is the sound of its roots tearing loose. The ground shakes with it.',
      'Its spore volleys come in pairs, the second aimed where you are going: change your step between them. Stopping dead fools the second.',
      'The woodcutters of the village marked its trunk with an axe once, generations ago. The scar is still there. Its bark grew round the cut, but never closed it.',
    ],
  },
  thornling: {
    bonus: 0.1, budget: 17000, read: 52, books: 4,
    facts: [
      'Thornlings are the Thornwood\'s brambles given legs; they hunt in packs because alone they are only twigs. In spring they bud with small white flowers, and the foresters cut every clump back before it can walk away.',
      'They are as quick as any hero, but light: a blow sends one tumbling, and it must find its feet again. Their speed is all they have: a Thornling that cannot reach you is no danger to anyone.',
      'A pack spreads round its prey. Give them only one side to come from and they bunch together. The foresters fight them from a gap in a hedge, or with a wall of stone behind them.',
      'Their thorns are sharp but brittle. Anything that strikes a crowd breaks many at once. A wide sweep or a spreading blast clears a pack faster than any careful single strike.',
    ],
  },
  twinslab: {
    bonus: 0.05, budget: 83000, read: 26, books: 3, also: ['twinreliquary'], beatenBy: ['twinslab'],
    facts: [
      'Slab and Reliquary were the ossuary\'s gravediggers, brothers who swore to be buried together. The chain is that oath. Their spades lie by the ossuary still.',
      'Their one life flows both ways along the chain: what one twin takes, the other feels. Strike either, and both of them will fall in the end.',
      'The chain pulls hardest when they stand far apart; keep between them only a moment, never to stand. Its links were forged from the ossuary\'s gate.',
    ],
  },
  witch: {
    bonus: 0.08, budget: 32000, read: 40, books: 4,
    facts: [
      'Rift Witches were the village\'s own seers, who looked too long into the void and stepped through it. Their names were struck from the village rolls after.',
      'She blinks only from what comes at her face. A blow from her side or while she casts lands every time. Her eyes are always on the one she hunts.',
      'Her orbs lead your run. Stop, or turn back, as her arms rise, and they fly past where you would have been. Her arms give the throw away.',
      'The village still keeps the seers\' bowls, though nobody has looked into one since the last of them went. The bowls sit covered, and are never washed.',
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
