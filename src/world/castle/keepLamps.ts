// The lamps hung in the keep's rooms and the four lights that burn in them. A place has ten lights and no more, and six are
// the hall's and the fires': so the four go with him, to the rooms his doorways show. A room out of sight has its lantern
// and no light, until he comes to its door.
import { DOORWAY, HALL, KEEP_PLACES } from '../../data/castleKeep';
import { ceilingOf, floorOf, KEEP_ROOMS, type KeepRoomId } from '../../data/castleRooms';
import { Maths, Vec3, type PointLight } from '../../engine/api/index.ts';
import { cage } from './fittings';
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
  chamber: { at: [11, -7.4] },
  council: { at: [KEEP_PLACES.council[0], KEEP_PLACES.council[1]] },
  guardRoom: { at: [8.9, -0.6], small: true },
  kitchen: { at: [-10.2, 6.8] },
  muniments: { at: [KEEP_PLACES.desk[0] - 0.32, KEEP_PLACES.desk[1] - 0.24] },
  pantry: { at: [-12.7, -0.9], small: true },
  riders: { at: [-10.4, -6.8] },
  solar: { at: [-10.2, 6.8] },
  stars: { at: [11.08, 6.16] },
  treasury: { at: [13.6, -0.9], small: true },
};
type Lit = keyof typeof HUNG;

/** The rooms the four burn in, by where he is: in the hall (the kitchen has its fire), in the rooms to the west, to the
 *  east, or upstairs. A room in two of them has the same light in both, so it never blinks as he comes in. */
const BURN = {
  hall: ['armoury', 'council', 'guardRoom', 'muniments'],
  west: ['armoury', 'kitchen', 'bakery', 'pantry'],
  east: ['treasury', 'council', 'guardRoom', 'muniments'],
  above: ['riders', 'chamber', 'solar', 'stars'],
} as const satisfies Record<string, readonly Lit[]>;
type Where = keyof typeof BURN;

/** how near a doorway in the hall he's taken for being in the rooms past it, and how far off for having left them (m) */
const AT_DOOR = { near: 1.9, far: 2.5 };
/** how long a light takes to go out and to come up again (s), and how far he comes in a frame only by being put there (m) */
const EASE = 0.22, PUT = 2;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The lanterns on their poles from the rooms' joists, cut away with them. */
function hang(shell: Shell, mats: CastleMats): void {
  for (const id of Object.keys(HUNG) as Lit[]) {
    const room = KEEP_ROOMS[id];
    const [x, z] = HUNG[id].at;
    const from = room.up ? shell.ceiling : shell.storey;
    const foot = floorOf(room) + (room.up ? LANTERN.above : LANTERN.below);
    cage(from, mats, x, foot, z);
    pole(from, V(x, foot + 0.3, z), V(x, ceilingOf(room), z), 0.012, mats.iron, 5);
  }
}

/** Which rooms are lit for a hero at (x, z) downstairs, who `was` in some before. */
function whereNow(x: number, z: number, was: Where): Where {
  if (Math.abs(x) > HALL.half) return x < 0 ? 'west' : 'east';
  const side = x < 0 ? 'west' : 'east';
  const reach = was === side ? AT_DOOR.far : AT_DOOR.near;
  const doors = side === 'west' ? DOORWAY.below : [...DOORWAY.below, DOORWAY.guard];
  return doors.some((door) => Math.hypot(HALL.half - Math.abs(x), door - z) < reach) ? side : 'hall';
}

/** The rooms' lamps, lit for where he is. */
export class KeepLamps {
  private readonly lights: PointLight[];
  /** the room each burns in, and how much of its strength it's at */
  private readonly rooms: Lit[] = [...BURN.hall];
  private readonly share = [1, 1, 1, 1];
  private where: Where = 'hall';
  private readonly last = V(0, 0, 0);

  constructor(yard: Yard, shell: Shell) {
    hang(shell, yard.mats);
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
    const put = Math.hypot(x - this.last.x, z - this.last.z) > PUT || up !== (this.where === 'above');
    this.last.set(x, 0, z);
    this.where = up ? 'above' : whereNow(x, z, this.where);
    for (const [slot, id] of BURN[this.where].entries()) {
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
