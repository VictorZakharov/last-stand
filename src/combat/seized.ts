// A foe wrenched round by the free hand of a hero with one weapon (Turnabout): for a moment its back is open to him, and his
// next blow into it, with an edge or a head as well as a point, is a stab in the back.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';

const _grip = new Vec3(), _across = new Vec3(), _from = new Vec3();
/** how far under the shoulders, and how far to his side of them, his hand lies (m) */
const HOLD = { under: 0.12, near: 0.02 };
/** Where the hand of `by` has hold of `foe`: on the line of its shoulders, wherever that's nearest his own. Its right one as it faces
 *  him, on his left, drawn across him as it's turned; then his palm on its back. `eyes`: and where that is on his screen. (The hand
 *  went out to nowhere and the foe turned by itself; and kept to the one shoulder, it was left half a metre short as that went round.) */
export function gripOn(foe: Enemy, eyes: boolean, by?: Player): { at: Vec3; seen?: readonly [number, number] } {
  const at = new Vec3(), shoulder = foe.hasRig ? foe.model.joints?.shoulderR : undefined;
  const other = shoulder && foe.model.joints?.shoulderL;
  if (shoulder) shoulder.getWorldPosition(at);
  else at.set(foe.pos.x - Math.cos(foe.facing) * foe.radius * 0.6, foe.worldY + foe.height * 0.76, foe.pos.z + Math.sin(foe.facing) * foe.radius * 0.6);
  if (!eyes) {
    const own = by?.model.joints?.shoulderL;
    if (!own || !other) return { at };
    own.getWorldPosition(_from);
    other.getWorldPosition(_across).sub(at);
    at.addScaledVector(_across, Math.max(0, Math.min(1, _grip.copy(_from).sub(at).dot(_across) / Math.max(1e-6, _across.lengthSq()))));
    at.y -= HOLD.under * foe.height / 1.9;
    at.addScaledVector(_from.sub(at).setY(0).normalize(), HOLD.near);
    return { at };
  }
  const { x, y } = _grip.copy(at).project(G.camera);
  return { at, seen: [Math.max(-0.7, Math.min(0.7, x)), Math.max(-0.75, Math.min(0.4, y))] };
}

const seized = new WeakMap<Enemy, { by: Player; until: number }>();
/** the last foe each hero turned */
const turnedBy = new WeakMap<Player, Enemy>();

/** `foe`'s back is open to `by` for `seconds`. */
export function openBack(foe: Enemy, by: Player, seconds: number): void {
  seized.set(foe, { by, until: G.time + seconds });
  turnedBy.set(by, foe);
}

/** The foe whose back is open to `by` now, within `reach` m of its edge: his next blow is for it, though he dragged it well off
 *  where he points. */
export function openedBy(by: Player, reach: number): Enemy | undefined {
  const foe = turnedBy.get(by), open = foe && seized.get(foe);
  if (!foe?.alive || !open || open.by !== by || G.time > open.until) return undefined;
  return Math.hypot(foe.pos.x - by.pos.x, foe.pos.z - by.pos.z) - foe.radius <= reach ? foe : undefined;
}

/** Whether `foe`'s back is still open to `by`: once, the blow that asks has it. */
export function takeOpenBack(foe: Enemy, by: Player): boolean {
  const open = seized.get(foe);
  if (!open || open.by !== by) return false;
  seized.delete(foe);
  return G.time <= open.until;
}
