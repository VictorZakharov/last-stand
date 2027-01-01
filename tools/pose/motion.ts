// A motion as its file says it (motions/*.json): what a hero holds, what he sits on, and a few keys of where his hands
// and his gear are. Places are said as a person would (the axe lies here, its head pointing there), and his arm is
// solved to them, never typed as angles. In metres, his hips sat are at the
// middle, facing +z, his left +x.
import type { Stance } from '../../src/entities/models/stance.ts';
import type { StrikeBody } from './strikeBody.ts';
import { checkTimes, type Key } from './tracks.ts';

/** Three coordinates in scene order. */
export type Point = [number, number, number];

/** When a piece leaves for a place, and how long it takes there (s) if it isn't as the place says. */
export type PieceKey = readonly [at: number, where: string, takes?: number];

/** Where a piece goes. */
export interface Place {
  /** its grip; on the ground or the seat, how high it lies is worked out */
  grip: Point;
  /** the way it points: a blade or an axe to its head, a shield, a staff or a bow up its length */
  points: Point;
  /** the way its own front goes, if it matters (a shield's face) */
  faces?: Point;
  /** lying on something: its lowest point is put there */
  on?: 'ground' | 'seat';
  /** leaning on what he sits on: how far ahead it stands is worked out, its `points` its tilt */
  leans?: boolean;
  /** his grip loosened on the way, the piece swings in his hand to how it stands here: an axe let hang head down, which
   *  no wrist points there. How long it takes to (s) */
  swings?: number;
  /** his hand stays closed on the piece here, and as it goes on from here: a sword stood up, then tipped
   *  back. `here`: only while it's here, not as it goes on from here */
  kept?: boolean | 'here';
  /** his hand holds it so far up its length from its grip here (m; the way it points): slid along the haft or the staff
   *  while he keeps his hand on it */
  holds?: number;
  /** his left hand so far up a two-hander's haft from where it carries it (m): both slide up to bear its head */
  holdsLeft?: number;
  /** his fist the other way up on it here, his thumb to its butt: a sword stood on its point is held so */
  flipped?: boolean;
  /** on the way here his fist opens, turns and takes the piece again, his other hand bearing it meanwhile */
  regrips?: boolean;
  /** his elbow kept down as his hand is up there, as a pole is held */
  low?: boolean;
  /** the swing is over so long before he lets go (s): a staff kept upright as his fist goes on behind his shoulder */
  swung?: number;
  /** round: it may lie turned any way about its face (a shield) */
  round?: boolean;
  /** its foot where that other place has it: stood up there, then tipped to lean */
  foot?: string;
  /** his empty hand on the top of the other hand's or his own shield as that place has it, `grip` how far from
   *  there, and which way his fingers go the other way from `points`; `open`, only passing it */
  rim?: string;
  open?: boolean;
  /** his empty hand on his thigh, so far along it to the knee (0 to 1), `grip` how far from there */
  thigh?: number;
  /** how long it takes to come there once let go (s): slid down onto its hook, not dropped */
  takes?: number;
  /** gone through on its way to the next place, never stopped at: a heavy thing let down or swung up is one move */
  through?: boolean;
  /** carried by his chest from then on (his back), the numbers measured from his chest */
  chest?: boolean;
  /** carried by his hips from then on (his belt), the numbers measured from his hips */
  belt?: boolean;
  /** on the hook at his left or his right hip (`Stowed.belt`): `grip` how far from where it hangs there, 0 hanging */
  hook?: 'L' | 'R';
}

/** An arm at a key: as he stood holding it all, as his body's own pose has it, reaching a place (by its name), or
 *  reaching with nothing said of the place but the piece's grip and way. */
export type ArmKey = 'stood' | 'rest' | string | Place;

/** The pose tracks and props of one performance. */
export interface Motion {
  hero: 'warrior' | 'ranger' | 'mage';
  /** Portrait close-up. Head turn, chin down, tilt and chest turn in degrees over his idle. */
  portrait?: Key<[number, number, number, number]>[];
  weapon?: string;
  twoHanded?: boolean;
  shield?: boolean;
  offWeapon?: string;
  /** what he sits on: the ground, or a seat with its top so high and so deep (a stool as wide as it's deep); none, he
   *  stands */
  seat?: { kind: 'ground' | 'log' | 'bench' | 'stool'; top?: number; depth?: number };
  seconds: number;
  /** the stretches his left hand is on a two-hander's haft too (s): he carries it on his shoulder in his right alone */
  both?: [from: number, to: number][];
  places: Record<string, Place>;
  /** how far sat he is (0 to 1) */
  sit?: Key<number>[];
  /** how he stands to a load (`src/entities/models/stance.ts`): feet apart, hips down and back over them */
  stance?: Key<Stance>[];
  /** his back over that pose (degrees): bent forward, turned to his left, leaned to his right */
  back?: Key<Point>[];
  armL?: Key<ArmKey>[];
  armR?: Key<ArmKey>[];
  /** the warrior's held strikes, none of the rest said: when each is pressed, which it is (`right`, `left`,
   *  `overhead`, or `low`, a thrust or an upswing by what he holds), how long the button is down, and when in that the
   *  mouse has been pulled far enough to tell (s; 0.12 with none said: past 0.16 he has begun the low one by then) */
  strikes?: [number, 'right' | 'left' | 'overhead' | 'low', number, number?][];
  /** the warrior's tapped chain: when its first tap comes, and how many follow in rhythm */
  taps?: [number, number];
  /** Try body keys for a two-handed chain on the existing hit clock. */
  strikeBody?: StrikeBody;
  /** A single punch, starting at this second and lasting this many seconds. */
  punch?: [number, number];
  /** Show the hero's face for checking sight lines in a strike. */
  face?: boolean;
  /** when Twin Fangs is cast (s) */
  fangs?: number[];
  /** when Steel Tempest is held, from and to (s), and how fast he turns (rad/s) */
  spin?: [number, number, number];
  /** when Rampage is held, from and to (s): his hands are empty */
  rampage?: [number, number];
  /** the chain's first cut is the one straight out of the sheath (a lone Sword's), the chain's own three after it */
  drawn?: boolean;
  /** the chain meets nobody: no weapon is checked in a body */
  misses?: boolean;
  /** a strike let go is stepped into this fast (a share of his run) */
  steps?: number;
  /** foes are about: his guard is up between his strikes */
  guard?: boolean;
  /** his shield raised, from when to when */
  block?: [number, number][];
  /** who stands before him: how far to his left and ahead (m; one 1.75 m ahead with none said) */
  foes?: [number, number][];
  /** where each piece is from a moment on: `hand`, or a place by its name */
  pieces?: { weapon?: PieceKey[]; offhand?: PieceKey[] };
}

/** `motion` checked: its keys in order, and every place it names one it has. */
export function checkMotion(motion: Motion): Motion {
  if (motion.portrait) checkTimes('portrait', motion.portrait);
  const { sit, back, stance, armL, armR, pieces = {} } = motion;
  for (const [name, keys] of Object.entries({ sit, back, stance, armL, armR, ...pieces })) {
    if (keys) checkTimes(name, keys as Key<unknown>[]);
  }
  const named = [...(armL ?? []), ...(armR ?? []), ...(pieces.weapon ?? []), ...(pieces.offhand ?? [])]
    .map(([, value]) => value)
    .filter((value): value is string => typeof value === 'string');
  const missing = named.find((name) => !['stood', 'rest', 'hand'].includes(name) && !motion.places[name]);
  if (missing) throw new Error(`no place named ${missing} (the places: ${Object.keys(motion.places).join(', ')})`);
  return motion;
}
