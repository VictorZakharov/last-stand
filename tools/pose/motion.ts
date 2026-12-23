// A motion as its file says it (motions/*.json): what a hero holds, what he sits on, and a few keys of where his hands
// and his gear are. Places are said as a person would (the axe lies here, its head pointing there), and his arm is
// solved to them, never typed as angles. In metres, his hips sat are at the
// middle, facing +z, his left +x.
import { checkTimes, type Key } from './tracks.ts';

export type Point = [number, number, number];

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
  /** round: it may lie turned any way about its face (a shield) */
  round?: boolean;
  /** how long it takes to come there once let go (s): slid down onto its hook, not dropped */
  takes?: number;
  /** carried by his chest from then on (his back), the numbers measured from his chest */
  chest?: boolean;
}

/** An arm at a key: as he stood holding it all, as his body's own pose has it, reaching a place (by its name), or
 *  reaching with nothing said of the place but the piece's grip and way. */
export type ArmKey = 'stood' | 'rest' | string | Place;

export interface Motion {
  hero: 'warrior' | 'ranger' | 'mage';
  weapon?: string;
  twoHanded?: boolean;
  shield?: boolean;
  offWeapon?: string;
  /** what he sits on: the ground, or a seat with its top so high and so deep; none, he stands */
  seat?: { kind: 'ground' | 'log' | 'bench'; top?: number; depth?: number };
  seconds: number;
  places: Record<string, Place>;
  /** how far sat he is (0 to 1) */
  sit?: Key<number>[];
  /** his back over that pose (degrees): bent forward, turned to his left, leaned to his right */
  back?: Key<Point>[];
  armL?: Key<ArmKey>[];
  armR?: Key<ArmKey>[];
  /** where each piece is from a moment on: `hand`, or a place by its name */
  pieces?: { weapon?: Key<string>[]; offhand?: Key<string>[] };
}

/** `motion` checked: its keys in order, and every place it names one it has. */
export function checkMotion(motion: Motion): Motion {
  const { sit, back, armL, armR, pieces = {} } = motion;
  for (const [name, keys] of Object.entries({ sit, back, armL, armR, ...pieces })) {
    if (keys) checkTimes(name, keys as Key<unknown>[]);
  }
  const named = [...(armL ?? []), ...(armR ?? []), ...(pieces.weapon ?? []), ...(pieces.offhand ?? [])]
    .map(([, value]) => value)
    .filter((value): value is string => typeof value === 'string');
  const missing = named.find((name) => !['stood', 'rest', 'hand'].includes(name) && !motion.places[name]);
  if (missing) throw new Error(`no place named ${missing} (the places: ${Object.keys(motion.places).join(', ')})`);
  return motion;
}
