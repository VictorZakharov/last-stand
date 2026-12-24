// What the ladder's first bosses (the `boss` ai: the Hollow Colossus, the Elder Thornheart) read of the hero they go
// for, where the fight is simulated, so they answer how he plays and not only where he stands: his pace and the turn of
// his way, eased. From it they put a slam's ring ahead of him and throw their second fan
// where he'll be. (Walking to where he'd be, to cut him off, let a runner go: 30 bolts a minute on him, 42 walking
// straight at him; `lab bosshabits`.) Their damage, their warnings and
// the first fan (at where he stands) are what they were, and a ring is never put where he couldn't walk out of it.
// His pace is read from where he stands frame to frame, never his `vel` or his stats: a dedicated server's copy of him
// (headless/heroCopy.ts) is placed by his reports alone and has neither. Kept in the boss's `brain`, as numbers, so a saved fight has them.
import { ARENA } from '../data/balance';
import { BOSS_AI } from '../data/enemies';
import type { Enemy } from './enemy';
import type { Player } from './player';

const R = BOSS_AI.reads;
/** a dash is read as no more than this many times a walk; faster than this he was put there (a blink), not moving (m/s) */
const DASHES = 1.2;
const PUT = 20;
/** how much deeper in a hero walking up to it gets before he sees a ring (m) */
const WALKS_IN = 0.5;
/** the most his way is taken to turn (rad/s), and the steps an arc is walked in (s) */
const TURNS = 2;
const STEP = 0.1;

type Spot = { x: number; z: number };

/** Each frame: hero `p`'s pace and the turn of his way, as boss `e` reads them. Another hero is read afresh. */
export function readHero(e: Enemy, p: Player, dt: number): void {
  const b = e.brain;
  if (dt <= 0) return;
  if (b.readOf !== p.slot) { b.readOf = p.slot; b.readX = b.readZ = b.readTurn = 0; b.readAtX = p.pos.x; b.readAtZ = p.pos.z; }
  let px = (p.pos.x - b.readAtX) / dt, pz = (p.pos.z - b.readAtZ) / dt;
  if (Math.hypot(px, pz) > PUT) px = pz = 0;
  b.readAtX = p.pos.x; b.readAtZ = p.pos.z;
  const keep = Math.exp(-dt / R.ease), wasX = b.readX, wasZ = b.readZ;
  b.readX = wasX * keep + px * (1 - keep);
  b.readZ = wasZ * keep + pz * (1 - keep);
  const moved = Math.hypot(wasX, wasZ) > 1 && Math.hypot(b.readX, b.readZ) > 1;
  const turn = moved ? Math.atan2(wasZ * b.readX - wasX * b.readZ, wasX * b.readX + wasZ * b.readZ) / dt : 0;
  b.readTurn = b.readTurn * keep + Math.max(-TURNS, Math.min(TURNS, turn)) * (1 - keep);
}

/** Where hero `p` will be `t` s on, on along his way as it turns, at most `most` m on and inside the wall. */
export function heroIn(e: Enemy, p: Player, t: number, most: number): Spot {
  const b = e.brain;
  const pace = Math.hypot(b.readX ?? 0, b.readZ ?? 0), fastest = R.walks * DASHES, slowed = pace > fastest ? fastest / pace : 1;
  let vx = (b.readX ?? 0) * slowed, vz = (b.readZ ?? 0) * slowed, x = 0, z = 0;
  // (his eased pace lags his way by about the easing: turned on by it)
  const turn = b.readTurn ?? 0, lag = turn * R.ease;
  [vx, vz] = turned(vx, vz, lag);
  for (let left = t; left > 1e-6; left -= STEP) {
    const s = Math.min(STEP, left);
    x += vx * s; z += vz * s;
    [vx, vz] = turned(vx, vz, turn * s);
  }
  const long = Math.hypot(x, z), k = long > most ? most / long : 1;
  const at = { x: p.pos.x + x * k, z: p.pos.z + z * k };
  const out = Math.hypot(at.x, at.z), inside = ARENA.radius - p.radius;
  if (out > inside) { at.x *= inside / out; at.z *= inside / out; }
  return at;
}

/** (x, z) turned `a` rad, the way a facing grows. */
const turned = (x: number, z: number, a: number): [number, number] =>
  [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];

/** Where a fan thrown now should be aimed to meet him as its bolts reach him. */
export function fanAt(e: Enemy, p: Player): Spot {
  const speed = e.def.projectile!.speed;
  let at: Spot = p.pos;
  // (its flight depends on where it's aimed: twice round is near enough)
  for (let i = 0; i < 2; i++) at = heroIn(e, p, (Math.hypot(at.x - e.pos.x, at.z - e.pos.z) / speed) * R.lead, R.leadMost);
  return at;
}

/** Where a slam begun now has its ring's middle: from the boss towards where he'll be, `slamOn` m at most, and only as
 *  far as leaves him time to walk out of it, from where he stands and from where he'll be as he sees it (one turning
 *  back is still where he stood). Null where he'd be out of its ring
 *  anyway, or is walking in so fast he couldn't leave even one round the boss itself. */
export function slamSpot(e: Enemy, p: Player, radius: number): Spot | null {
  const to = heroIn(e, p, e.def.windup * R.slamLead, R.leadMost);
  const dx = to.x - e.pos.x, dz = to.z - e.pos.z, d = Math.hypot(dx, dz) || 1e-6;
  const room = Math.max(0, e.def.windup - R.sees) * R.walks;
  const seen = heroIn(e, p, R.sees, R.leadMost);
  const inside = (of: Spot, at: Spot): number => radius + p.radius - Math.hypot(of.x - at.x, of.z - at.z);
  for (let on = Math.min(R.slamOn, d); ; on -= 0.25) {
    const at = { x: e.pos.x + (dx / d) * Math.max(0, on), z: e.pos.z + (dz / d) * Math.max(0, on) };
    if (Math.max(inside(p.pos, at), inside(seen, at)) > room) {
      if (on > 0) continue;
      if (inside(seen, at) > inside(p.pos, at) + WALKS_IN) return null;
    }
    return d - Math.max(0, on) < radius - R.slamIn ? at : null;
  }
}
