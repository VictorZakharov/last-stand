// An arrow's and a bolt's stopping power (from Victor: "you hit the enemy, it stops, or get knocked down, depending on
// power and enemy size", "or slows down like when hit in the shoulder, but it should be clear that you hit the shoulder";
// from Kenneth: "hit the leg, enemy starts limping for a few sec", "status effects only on full draw ofc"). A shot at full
// power is weighed against the foe's heft: what's left says whether it falls, stops or only slows. Where it struck says
// how: a leg limps, a shoulder is driven round and slows it, the head counts for more. A boss and a dummy take none.
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import type { XZ } from '../types';
import type { Struck } from './strikes';
import { G } from '../state';
import { fellEnemy, hobbleEnemy, throwOffBalance } from './damage';

/** how hard a shot must be for the foe's heft to do each, and how long each holds (s) */
export const STOPPING = {
  /** a head struck counts for so many times the shot */
  head: 1.25,
  /** off its feet from here up, and not again for so long: a crossbow would keep one foe on the ground for good */
  falls: 1.5, fallsAgain: 6,
  /** stopped dead from here up: for how long, and shoved so far (m) */
  stops: 0.9, stopped: 0.45, shoved: 0.35,
  /** a leg: the limp's length; a shoulder: how long it's slowed, stopped and how far round it's driven (rad) */
  limps: 3.5, shoulder: 1.8, checked: 0.28, turned: 0.75,
  /** a shot too light for more: the body slowed for so long */
  slowed: 0.9,
  /** the least of it that does anything */
  least: 0.35,
};
/** the shots' power: one arrow's, a fan's each, a lance's */
export const SHOT_POWER = { arrow: 1, bolt: 1.2, fan: 0.5, lance: 1.6 };

/** What a foe weighs against a shot: its heft where it has one, else by its body's width (a husk 0.75, a mossback 1.4). */
export const heftOf = (enemy: Enemy): number =>
  enemy.def.heft ?? Math.min(1.4, Math.max(0.75, enemy.def.radius / 0.4));

/** What a full-power shot of `power` going `flight` does to the foe it struck at `struck`, past its damage. */
export function stopFoe(enemy: Enemy, by: Player, power: number, flight: XZ, struck: Struck): void {
  if (!enemy.alive || enemy.boss || enemy.guard || enemy.standIn || enemy.ally || enemy.def.dummy) return;
  const heft = heftOf(enemy), force = power * (struck.head ? STOPPING.head : 1) / heft;
  if (force < STOPPING.least) return;
  const fast = Math.hypot(flight.x, flight.z) || 1, way = { x: flight.x / fast, z: flight.z / fast };
  // (a heavy foe shakes it off sooner)
  const lasts = Math.min(1, 0.4 + 0.6 * force);
  if (struck.part === 'leg') {
    hobbleEnemy(enemy, { limp: STOPPING.limps * lasts, side: struck.side }, by);
    flinch(enemy, way, 0.7, 0.15);
    return;
  }
  if (struck.part === 'arm') {
    // (his left is +x of a foe facing +z: a left shoulder driven back turns it to its left)
    if (force >= STOPPING.stops) throwOffBalance(enemy, way, 0, STOPPING.checked, by, shouldersRound(enemy, way, struck.side ?? 1));
    hobbleEnemy(enemy, { winded: STOPPING.shoulder * lasts, side: struck.side }, by);
    flinch(enemy, way, 1.5, 0.95);
    return;
  }
  const fell = force >= STOPPING.falls && G.time - (enemy.brain.shotDown ?? -Infinity) > STOPPING.fallsAgain;
  if (fell && fellEnemy(enemy, way, by)) { enemy.brain.shotDown = G.time; return; }
  if (force >= STOPPING.stops) throwOffBalance(enemy, way, STOPPING.shoved, STOPPING.stopped, by);
  else hobbleEnemy(enemy, { winded: STOPPING.slowed * lasts, side: 0 }, by);
  flinch(enemy, way, Math.min(1.4, force), struck.head ? 0.95 : 0.6);
}

/** How far round a blow going `way` at the shoulder on `side` drives it (rad): back with it from before, on from behind. */
function shouldersRound(enemy: Enemy, way: XZ, side: number): number {
  const along = way.x * Math.sin(enemy.facing) + way.z * Math.cos(enemy.facing);
  return STOPPING.turned * -side * Math.sign(along || -1);
}

/** Its body rocked by the shot, higher or lower by where it struck. */
function flinch(enemy: Enemy, way: XZ, weight: number, height: number): void {
  enemy.reel(weight, way, { at: G.time, hold: 0.04, down: false, height, rise: 0 }, enemy.action);
}
