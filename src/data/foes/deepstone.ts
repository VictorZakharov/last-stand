// The Deepstone Guardian: the guardian of the stone chamber under the ruins, the boss of the Trial (game/trialFight.ts).
// A towering armoured keeper (near six metres) of slate plate carved in swirls and trimmed in gold, a three-pointed crown with a burning
// slit for a face, and a lantern of cold light shut in its chest behind plates that crack off as it's hurt. Its stats
// at wave 1 (`EnemyDef`; the trial spawns it at `TRIAL_WAVE`), how to fight it (the guide's words) and its numbers
// (`DEEPSTONE`): read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { deepstone: true } }

/** its light: the lantern in its chest, its helm's slit and its beam */
export const DEEPSTONE_LIGHT = 0x5fe8ff;
/** the gold its carvings are traced in before its great attacks */
export const DEEPSTONE_GOLD = 0xffc24a;
/** the two crystals of the cave its shard fan raises, lane by lane */
export const SHARD_COLOURS = [0xc385ff, 0x63daff] as const;

/** The Guardian's attacks' numbers (its warnings' times are its `bossKit`'s). */
export const DEEPSTONE = {
  /** its plain blow up close: how far it reaches (m) and how wide either side of its facing (rad) */
  swipe: { reach: 4.9, arc: 1.0, hurt: 3 },
  /** its smite up close (round 18, Kenneth: "an impressive close attack with wind-up and impact"): both fists locked
   *  together and raised over its helm as its carvings burn gold and its lantern blazes, then hammered down `ahead` m
   *  before it: a hero within `radius` m of where they land is struck for `hurt` of its damage and thrown `throw` m/s
   *  off it, the floor cracking open and crystals bursting up in a ring round it. Every other blow up close, its
   *  warning long (its `bossKit`'s) so a step back or aside clears it. */
  smite: { ahead: 3.1, radius: 3.4, hurt: 5.7, throw: 9, every: 2 },
  /** its slam's fan of crystal lanes: how many and how far apart (rad), start, length and width (m), the delay
   *  between the centre and successive pairs of lanes (s), how fast the
   *  crystals erupt along it (m/s), how far apart they rise (m), and the share of its damage each lane deals */
  shards: { lanes: 5, spread: 0.24, start: 1.2, gap: 0.21, length: 13, width: 1.3, speed: 16, step: 1.7, hurt: 0.9 },
  /** its beam from the lantern in its chest: how far it reaches (m), how wide it burns (m), how long it lasts (s), a tick of
   *  its hurt every `every` s, the share of its damage a tick deals, how long before it fires its aim is locked (s),
   *  how far ahead of a moving hero it's aimed then (s of his way, entities/bossReads.ts),
   *  and how fast it swings after the hero as it burns (rad/s: Kenneth's round 16, "laser eye should follow charecter
   *  around if he moves"; slower than a hero running across it at its middle distance, so running outpaces it and
   *  standing still is caught); its reach 44 m since round 17 (Kenneth: "longer range"; 26 before, short of the
   *  Deep's island, 30 m round its middle), its warning's aim line exactly as long; its width 0.8 since round 18
   *  (Kenneth, of 366.png: the lasers narrower and dimmer, the warning as wide as the hit; 1.3 before, its haze and
   *  ribbons drawn out to twice that), its warning's lane and its glow drawn exactly that wide */
  beam: { reach: 44, width: 0.8, life: 2.6, every: 0.25, hurt: 0.3, lock: 0.45, ahead: 0.6, turn: 0.42 },
  /** its lantern's lights (Kenneth's round 16, "something longer range"): `strikes` bolts of light struck down one
   *  after another, `gap` s apart (under the flash rule's 1.5 a second), each where the hero will be as it lands:
   *  his place and `lead` of his way at his pace by then, at most `most` m ahead; each warned by runes on the floor
   *  `mark` s before it, hurting within `radius` m for `hurt` of its damage. Its choice when he's past `far` m. */
  lights: { strikes: 3, gap: 0.7, lead: 1, most: 12, mark: 0.9, radius: 2.3, hurt: 0.7, far: 11 },
  /** its stamp's ring of runes: how fast it rolls out (m/s), how far (m), the share of its damage, and in its last
   *  phase a second ring after `again` s */
  quake: { speed: 9, reach: 15, hurt: 0.85, again: 0.7 },
  /** a weak-spot window after each of its great attacks from its second phase on, and after its beam in the first (s) */
  opens: { after: 3, beam: 2.2 },
  /** how far ahead of a hero its shard fan is turned at most (m) */
  leadMost: 13,
  /** how long it waits between its attacks (s), by phase */
  rest: [1.6, 1.25, 0.9],
  /** Share of the phase rest after a melee recovery. The full warning still plays. */
  closeRest: 0.2,
} as const;

export const FOES: FoeFile = {
  deepstone: {
    def: {
      name: 'The Deepstone Guardian', model: 'deepstone', ai: 'deepstone',
      life: 2600, damage: 46, damageType: 'arcane', speed: 2.3, radius: 1.05,
      range: 4.4, windup: 0.8, recover: 0.8, cooldown: 1.6,
      cost: 0, score: 0, knockbackResist: 1, freezeResist: 0.8, heft: 6, boss: true, accent: DEEPSTONE_LIGHT,
      bossKit: {
        phases: [
          { below: 1 },
          { below: 0.66, banner: 'Its plates crack: the lantern shows through' },
          { below: 0.33, banner: 'The lantern blazes' },
        ],
        attacks: {
          swipe: { warn: 0.75, recover: 0.65 },
          smite: { warn: 1.35, recover: 1.1 },
          shards: { warn: 1.45, recover: 1.0 },
          beam: { warn: 1.9, recover: 1.9 },
          lights: { warn: 1.0, recover: 1.6 },
          quake: { warn: 1.6, recover: 1.1 },
        },
        weak: { taken: 1.75, edge: DEEPSTONE_LIGHT, spot: { y: 3.6, wide: 0.9, high: 0.9, taken: 1.5 } },
      },
    },
    note: {
      role: 'Guardian of the Stone Chamber',
      does: 'An ancient keeper of the cave under the ruins, nearly six metres of carved slate trimmed in gold, runes of cold light cut into its plates and a lantern of it shut in its chest. It kneels asleep behind the stone, and rises from its knee the moment you come close to it, strike it, or bring down all four of its sentinels. Up close it sweeps its gauntlet through a wide arc, and on every second close attack locks its fists over its helm and smites the floor before it, throwing you back; further off it slams the floor and sends a fan of crystals erupting along the ground, gathers light into its lantern and burns a spiralling beam from it that swings after you as it burns, raises its gauntlet to strike bolts of light down where you are running to, and stamps out a ring of runes that throws up the floor as it rolls.',
      strengths: ['Its crystals and carvings brighten as it charges. Each great attack covers a lot of ground.', 'Its beam reaches 44 metres, across the whole island, lands where its warning line ends, and follows you while it burns; its aim runs just ahead of you.', 'Far off, it strikes bolts of light ahead of where you are running.', 'Its smite up close hits harder than anything else it does, and throws you off your feet.', 'Cannot be knocked back and shakes off freezes quickly.', 'In its last phase it attacks faster and its stamp rings out twice.'],
      weaknesses: ['Every attack is warned: lanes on the floor for the crystals, an aim line for the beam, runes for the stamp and the bolts.', 'Its smite is the slowest of its blows: when its fists lock over its helm, get out of the ring before it.', 'Its beam turns slower than you run: turn back as its line locks, then keep moving across it. Stop or turn as its bolts are warned and they miss.', 'Its beam stops at the ruined pillars: step behind one.', 'Its chest plates crack off as it is hurt, and after a great attack its lantern lies open to heavier blows.'],
      beat: ['Keep your distance and your shots off it while it kneels: deal with its sentinels first, one at a time.', 'Watch the carvings: when they glow gold, get ready to move.', 'The middle crystal lane erupts first, then each pair farther out. Step into a gap or jump across the wave.', 'When the aim line locks and the lantern blazes, put a pillar between you and it.', 'Jump or dash through the stamp\'s ring, or be far away when it reaches you.', 'Spend your strongest blows while the lantern is open.'],
      vs: {
        warrior: 'Face the Guardian and raise your shield to block its beam or swipe. Step out of the gold ring before its fists slam down.',
        mage: 'Keep at range between the crystal lanes and burn it down while it recovers from its beam.',
        ranger: 'Aim for the lantern in its chest while it is open: struck there your arrows hit harder.',
      },
    },
  },
};
