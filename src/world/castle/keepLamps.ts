// The lamps hung in the keep's rooms and the four lights that burn in them. A place has ten lights and no more, and six are
// the hall's and the fires': so the four go with him, to the rooms his doorways show, and the light
// over the hall's lower end is under the musicians' floor or over it as he is. A room out of sight has its lantern
// and no light, until he comes to its door.
import { DOORWAY, HALL, KEEP_PLACES, UPPER } from '../../data/castleKeep';
import { ceilingOf, floorOf, KEEP_ROOMS, type KeepRoomId } from '../../data/castleRooms';
import { Maths, Node, Vec3, type PointLight } from '../../engine/api/index.ts';
import { cage } from './fittings';
import { candleCrown } from './hallPieces';
import type { Shell } from './keep';
import { light, pole, type Yard } from './kit';
import type { CastleMats } from './mats';

/** a big room's lamp, and a small one's: its walls are near, and a light passes through them */
const LAMP = { color: 0xffd69d, intensity: 14, reach: 16 };
const SMALL = { intensity: 8.5, reach: 7.5 };
/** how high a room's lantern hangs over its floor, below and upstairs, and its light under it, far enough from it and the
 *  joists not to burn them white (m) */
const LANTERN = { below: 3.6, above: 3.25, light: 2.45 };

/** where a lantern hangs in each room off the hall (x, z) */
const HUNG: Record<Exclude<KeepRoomId, 'hall'>, { at: readonly [number, number]; small?: boolean }> = {
  // sorted
  armoury: { at: [-10.6, -8.0] },
  bakery: { at: [-9.35, -0.6], small: true },
  beds: { at: [-11.4, 1.35] },
  castellan: { at: [10.6, 0.9] },
  chapel: { at: [10.6, -7.6] },
  council: { at: [KEEP_PLACES.council[0], KEEP_PLACES.council[1]] },
  guardRoom: { at: [8.9, -0.6], small: true },
  guests: { at: [10.9, 10.15] },
  kitchen: { at: [-10.2, 6.8] },
  // (off the window: a metre from it, its glass burned white)
  linenPassage: { at: [-12.0, 10.55], small: true },
  muniments: { at: [KEEP_PLACES.desk[0] - 0.32, KEEP_PLACES.desk[1] - 0.24] },
  pages: { at: [-10.6, 7.4], small: true },
  pantry: { at: [-12.7, -0.9], small: true },
  riders: { at: [-11.4, -7.1] },
  treasury: { at: [13.6, -0.9], small: true },
};
type Lit = keyof typeof HUNG;

/** The rooms the four burn in on either floor, by where he is: in the hall (the kitchen has its fire) or on its galleries,
 *  in the rooms to the west, or to the east. A room in two of them has the same light in both, so it never blinks as he
 *  comes in. */
const BURN = {
  below: {
    hall: ['armoury', 'council', 'guardRoom', 'muniments'],
    west: ['armoury', 'kitchen', 'bakery', 'pantry'],
    east: ['treasury', 'council', 'guardRoom', 'muniments'],
  },
  above: {
    hall: ['riders', 'chapel', 'castellan', 'pages'],
    west: ['riders', 'beds', 'linenPassage', 'pages'],
    east: ['guests', 'chapel', 'castellan', 'pages'],
  },
} as const satisfies Record<'below' | 'above', Record<string, readonly Lit[]>>;
type Where = 'hall' | 'west' | 'east';

/** The hall's lower end: two lanterns under the musicians' floor and over it a crown of candles either side of the rose, one
 *  light for whichever he's by: their feet and its spot (m). (A ring hung in the middle stood across the rose from all the hall.) */
const LOWER_END = { z: 8.3, out: 2, lantern: 3.42, below: 2.5, crown: 6.75, aside: 3.4, above: 6.05 } as const;

/** how much of the crowns' light the two lanterns under the musicians' floor give, which is nearer it */
const UNDER = 0.62;
/** how near a doorway in the hall he's taken for being in the rooms past it, and how far off for having left them (m) */
const AT_DOOR = { near: 1.9, far: 2.5 };
/** how long a light takes to go out and to come up again (s), and how far he comes in a frame only by being put there (m) */
const EASE = 0.22, PUT = 2;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The lanterns on their poles from the rooms' joists, cut away with them. */
function* hang(shell: Shell, mats: CastleMats): Generator<void> {
  for (const id of Object.keys(HUNG) as Lit[]) {
    const room = KEEP_ROOMS[id];
    const [x, z] = HUNG[id].at;
    const from = room.up ? shell.ceiling : shell.storey;
    const foot = floorOf(room) + (room.up ? LANTERN.above : LANTERN.below);
    cage(from, mats, x, foot, z);
    pole(from, V(x, foot + 0.3, z), V(x, ceilingOf(room), z), 0.012, mats.iron, 5);
    yield;
  }
  const { z, out, lantern, crown, aside } = LOWER_END;
  for (const side of [-1, 1]) {
    cage(shell.storey, mats, side * out, lantern, z);
    pole(shell.storey, V(side * out, lantern + 0.3, z), V(side * out, UPPER.top - 0.2, z), 0.012, mats.iron, 5);
    yield;
  }
  for (const side of [-1, 1]) {
    const node = new Node();
    node.position.set(side * aside, crown, z);
    shell.ceiling.add(node);
    candleCrown(node, mats, HALL.high - crown);
    yield;
  }
}

/** Which rooms are lit for a hero at (x, z) on a floor, who `was` in some before. */
function whereNow(x: number, z: number, up: boolean, was: Where): Where {
  if (Math.abs(x) > HALL.half) return x < 0 ? 'west' : 'east';
  const side = x < 0 ? 'west' : 'east';
  const reach = was === side ? AT_DOOR.far : AT_DOOR.near;
  const doors: readonly number[] = up ? DOORWAY.above[side] : side === 'west' ? DOORWAY.below : [...DOORWAY.below, DOORWAY.guard];
  return doors.some((door) => Math.hypot(HALL.half - Math.abs(x), door - z) < reach) ? side : 'hall';
}

/** The rooms' lamps, lit for where he is. */
export class KeepLamps {
  private readonly lights: PointLight[];
  /** the room each burns in, and how much of its strength it's at */
  private readonly rooms: Lit[] = [...BURN.below.hall];
  private readonly share = [1, 1, 1, 1];
  private where: Where = 'hall';
  private up = false;
  private readonly last = V(0, 0, 0);

  /** `lower`: the light over the hall's lower end, and what it burns at */
  static *build(yard: Yard, shell: Shell, lower: PointLight, bright: number): Generator<void, KeepLamps> {
    yield* hang(shell, yard.mats);
    return new KeepLamps(yard, lower, bright);
  }

  private constructor(yard: Yard, private readonly lower: PointLight, private readonly bright: number) {
    this.lights = this.rooms.map(() => light(yard, LAMP, 0, LANTERN.light, 0));
    for (const slot of this.lights.keys()) this.stand(slot);
  }

  private stand(slot: number): void {
    const id = this.rooms[slot];
    const { at: [x, z], small } = HUNG[id];
    this.lights[slot].position.set(x, floorOf(KEEP_ROOMS[id]) + LANTERN.light, z);
    this.lights[slot].distance = small ? SMALL.reach : LAMP.reach;
  }

  /** A frame of `dt`: the hero at (x, z), on the upper floor or not, `strength` of the lamps' light there (they're dimmed as
   *  he passes from one floor to the other). */
  update(dt: number, x: number, z: number, up: boolean, strength: number): void {
    const put = Math.hypot(x - this.last.x, z - this.last.z) > PUT || up !== this.up;
    this.up = up;
    this.lower.position.set(0, up ? LOWER_END.above : LOWER_END.below, LOWER_END.z);
    this.lower.intensity = this.bright * strength * (up ? 1 : UNDER);
    this.last.set(x, 0, z);
    this.where = whereNow(x, z, up, this.where);
    for (const [slot, id] of BURN[up ? 'above' : 'below'][this.where].entries()) {
      if (this.rooms[slot] !== id) {
        this.share[slot] = put ? 0 : this.share[slot] - dt / EASE;
        if (this.share[slot] <= 0) {
          this.rooms[slot] = id;
          this.stand(slot);
          this.share[slot] = put ? 1 : 0;
        }
      } else this.share[slot] = Math.min(1, this.share[slot] + dt / EASE);
      const bright = HUNG[this.rooms[slot]].small ? SMALL.intensity : LAMP.intensity;
      this.lights[slot].intensity = bright * strength * Maths.smoothstep(this.share[slot], 0, 1);
    }
  }
}
