// What a blow swung round a hero meets, by its reach and its arc: the cleaves' own test (`skills/cleave.ts`), which an
// AI hero's brain asks too as it chooses where to swing, and whether another skill is worth more (`entities/heroBrain.ts`).
import { angleBetween, turnBetween } from '../util.ts';

/** a body this near his own (m, from its edge) is met whichever way he swings */
const AT_HAND = 0.6;

/** A blow's reach (m) and arc (rad). */
export interface Blow { range: number; arc: number }

/** A body by where it stands from him (m). */
export interface Body { dx: number; dz: number; radius: number }

/** Whether a blow swung at heading `facing` meets a body of `radius` that stands (dx, dz) from him. */
export function blowMeets(blow: Blow, facing: number, dx: number, dz: number, radius: number): boolean {
  const far = Math.hypot(dx, dz);
  if (far > blow.range + radius) return false;
  return far <= radius + AT_HAND || angleBetween(Math.atan2(dx, dz), facing) <= blow.arc / 2;
}

/** The turns off a foe's way a swing is chosen from: so many `turns` either side, out to a share (`most`) of half its arc. */
export interface SwingChoice { turns: number; most: number }

/** The turn off `foe`'s way at which a blow strikes the most `bodies`, `foe` always among them, and how many. Of turns
 *  that strike as many, the way he swings already (`now`, a heading), else the least: chosen afresh each time, a quick
 *  level's aim went from side to side and its blows landed between. With no other in it, straight at him: kept, one
 *  who walked round him was fought from the blow's edge. */
export function widestSwing(
  blow: Blow, foe: Body, bodies: readonly Body[], now: number | null, choice: SwingChoice,
): { turn: number; foes: number } {
  const way = Math.atan2(foe.dx, foe.dz);
  const most = (blow.arc / 2) * choice.most;
  const best = { turn: 0, foes: 0 };
  const weigh = (turn: number): void => {
    const meets = (body: Body): boolean => blowMeets(blow, way + turn, body.dx, body.dz, body.radius);
    if (!meets(foe)) return;
    const foes = bodies.filter(meets).length;
    if (foes > best.foes) { best.turn = turn; best.foes = foes; }
  };
  const kept = now === null ? 0 : turnBetween(way, now);
  if (Math.abs(kept) <= most) weigh(kept);
  weigh(0);
  for (let step = 1; step <= choice.turns; step++) {
    weigh((step * most) / choice.turns);
    weigh((-step * most) / choice.turns);
  }
  if (best.foes <= 1) best.turn = 0;
  return best;
}
