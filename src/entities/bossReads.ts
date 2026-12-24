// What a boss reads of the heroes, where the fight is simulated, so it answers how they play and not only where they
// stand: each one's pace and the turn of his way, eased. The ladder's first bosses (the `boss` ai: the Hollow Colossus,
// the Elder Thornheart) put a slam's ring ahead of him by it (`slamSpot`) and throw their second fan where he'll be
// (`fanAt`); the later ones aim their own attacks by `meetHero` (cantor.ts, twins.ts, stag.ts, deepstone.ts; the
// Rootmother has her own, rootVolleys.ts). (Walking to where he'd be, to cut him off, let a runner go: 30 bolts a
// minute on him, 42 walking straight at him; `lab bosshabits`.) His pace is read from where he stands frame to frame,
// never his `vel` or his stats: a dedicated server's copy of him (headless/heroCopy.ts) is placed by his reports alone
// and has neither. Kept in the boss's `brain`, as numbers, so a saved fight has them.
import { G } from '../state';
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

/** What is kept of a hero in the boss's `brain`: where he stood a frame ago, his pace and its turn, and over the longer
 *  `R.habit` s the middle of where he's been, his way on the whole and how fast he's been. */
interface Keys { atX: string; atZ: string; x: string; z: string; turn: string;
  midX: string; midZ: string; wayX: string; wayZ: string; fast: string }
const KEYS: Keys[] = [];
const keysOf = (slot: number): Keys => (KEYS[slot]
  ??= { atX: `readAtX${slot}`, atZ: `readAtZ${slot}`, x: `readX${slot}`, z: `readZ${slot}`, turn: `readTurn${slot}`,
    midX: `readMidX${slot}`, midZ: `readMidZ${slot}`, wayX: `readWayX${slot}`, wayZ: `readWayZ${slot}`, fast: `readFast${slot}` });

/** Each frame: hero `p`'s pace and the turn of his way, as boss `e` reads them. */
export function readHero(e: Enemy, p: Player, dt: number): void {
  const b = e.brain, k = keysOf(p.slot);
  if (dt <= 0) return;
  let px = (p.pos.x - (b[k.atX] ?? p.pos.x)) / dt, pz = (p.pos.z - (b[k.atZ] ?? p.pos.z)) / dt;
  if (Math.hypot(px, pz) > PUT) px = pz = 0;
  b[k.atX] = p.pos.x; b[k.atZ] = p.pos.z;
  const keep = Math.exp(-dt / R.ease), wasX = b[k.x] ?? 0, wasZ = b[k.z] ?? 0;
  const x = b[k.x] = wasX * keep + px * (1 - keep);
  const z = b[k.z] = wasZ * keep + pz * (1 - keep);
  const moved = Math.hypot(wasX, wasZ) > 1 && Math.hypot(x, z) > 1;
  const turn = moved ? Math.atan2(wasZ * x - wasX * z, wasX * x + wasZ * z) / dt : 0;
  b[k.turn] = (b[k.turn] ?? 0) * keep + Math.max(-TURNS, Math.min(TURNS, turn)) * (1 - keep);
  const long = Math.exp(-dt / R.habit);
  const ease = (key: string, to: number, from = 0): void => { b[key] = (b[key] ?? from) * long + to * (1 - long); };
  ease(k.midX, p.pos.x, p.pos.x); ease(k.midZ, p.pos.z, p.pos.z);
  ease(k.wayX, px); ease(k.wayZ, pz); ease(k.fast, Math.hypot(px, pz));
}

/** The middle of a hero's to and fro, where he moves but gets nowhere; null of one who's going somewhere or stands. */
function toAndFro(e: Enemy, k: Keys): Spot | null {
  const b = e.brain, fast = b[k.fast] ?? 0;
  if (fast < MOVES || Math.hypot(b[k.wayX] ?? 0, b[k.wayZ] ?? 0) > fast * GETS_ON) return null;
  return { x: b[k.midX]!, z: b[k.midZ]! };
}
/** the pace over which he's on the move (m/s), and the share of it his way must make for him to be going somewhere */
const MOVES = 2;
const GETS_ON = 0.45;

/** Each frame: every hero standing read so. */
export function readHeroes(e: Enemy, dt: number): void {
  for (const p of G.players) if (p.active) readHero(e, p, dt);
}

/** Where hero `p` will be `t` s on, on along his way as it turns, at most `most` m on and inside the wall. */
export function heroIn(e: Enemy, p: Player, t: number, most: number): Spot {
  const b = e.brain, keys = keysOf(p.slot), readX = b[keys.x] ?? 0, readZ = b[keys.z] ?? 0;
  const pace = Math.hypot(readX, readZ), fastest = R.walks * DASHES, slowed = pace > fastest ? fastest / pace : 1;
  let vx = readX * slowed, vz = readZ * slowed, x = 0, z = 0;
  // (his eased pace lags his way by about the easing: turned on by it)
  const turn = b[keys.turn] ?? 0, lag = turn * R.ease;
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

/** Where a later boss's blow `t` s off should meet hero `p`: where he'll be, or for one who runs to and fro, given time
 *  to turn back, the middle of it. (Not for a slam's ring round the boss: one who steps out and back in is to and fro
 *  too, and a ring put on the middle of it couldn't be left.) */
export const meetHero = (e: Enemy, p: Player, t: number, most: number): Spot =>
  (t > R.turnsIn ? toAndFro(e, keysOf(p.slot)) : null) ?? heroIn(e, p, t, most);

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
