// Crowd drag: the foes in a hero's way slow him, more for more of them and for bigger ones (`CROWD_DRAG`), every
// class alike. Each game drags its own hero against the foes as its own screen shows them (a co-op guest's copies),
// as it moves him; a hero in the open moves as he always did, and a pack never holds him still.
import { G } from '../state';
import { CROWD_DRAG } from '../data/balance';
import { queryFoeRadius } from '../world/foeGrid';
import type { Enemy } from './enemy';

const _dragFoes: Enemy[] = [];

/** Whether foe `e` stands in a hero's way at all: not thrown, carried, rising or under the floor, nor a planted
 *  dummy (he slides round it) or a duel's stand-in. */
const inTheWay = (e: Enemy): boolean => e.alive && !e.spawning && !e.tossed && !e.carried && !e.buried
  && !e.def.dummy && !e.standIn;

/** How hard foe `e` presses on a hero of `radius` at (`x`, `z`) going along (`ux`, `uz`) (normalized): its bulk, by
 *  how close it is and how far ahead of his way it lies. */
function pressOf(e: Enemy, x: number, z: number, radius: number, ux: number, uz: number): number {
  const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.hypot(dx, dz);
  const gap = d - e.radius - radius;
  if (gap >= CROWD_DRAG.reach) return 0;
  const close = Math.min(1, 1 - gap / CROWD_DRAG.reach);
  // (one on top of him is in his way whichever way he goes)
  const ahead = d < 1e-3 ? 1 : (dx * ux + dz * uz) / d;
  const lies = Math.min(1, Math.max(0, CROWD_DRAG.side + (1 - CROWD_DRAG.side) * ahead));
  const bulk = Math.min(CROWD_DRAG.most, (e.radius / CROWD_DRAG.body) ** 2);
  return bulk * close * lies;
}

/** The load of the foes in the way of a hero of `radius` at (`x`, `z`) going along (`gx`, `gz`) (any length; none
 *  going nowhere). */
export function crowdLoad(x: number, z: number, radius: number, gx: number, gz: number): number {
  const go = Math.hypot(gx, gz);
  if (go < 1e-3 || G.arena.room) return 0;
  const ux = gx / go, uz = gz / go;
  let load = 0;
  const count = queryFoeRadius(x, z, radius + CROWD_DRAG.reach, _dragFoes);
  for (let i = 0; i < count; i++) {
    const e = _dragFoes[i];
    if (inTheWay(e)) load += pressOf(e, x, z, radius, ux, uz);
  }
  _dragFoes.length = 0;
  return load;
}

/** The share of his speed a load of foes leaves a hero: 1 in the open, `least` at the very least. */
export const dragOf = (load: number): number =>
  CROWD_DRAG.least + (1 - CROWD_DRAG.least) * Math.exp(-CROWD_DRAG.per * load);

/** A hero's drag eased from `was` to what the crowd asks now (`want`) over `dt`: a body leaning into a press, never a
 *  snap as a foe in his way dies or one steps in. */
export const easeDrag = (was: number, want: number, dt: number): number =>
  want + (was - want) * Math.exp(-dt / CROWD_DRAG.ease);
