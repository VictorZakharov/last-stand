// The view turned with him as he walks where the large map was clicked (game/journey.ts), over his shoulder and through his eyes (from
// the owner: "make him walk when clicked on map rotating naturally towards where he's going, in 1st and 3rd person"). Nothing turned it
// before: through his eyes he faced where he looked and went off sideways or backwards. It turns as a head does, toward a spot
// a couple of metres along his way, so a corner is looked round as he comes to it; begun and ended gently, never flicked. Through his
// eyes he waits on it: he walks off once he has mostly turned. A look of the player's own takes the view back at once, and it's his till
// he has left it alone for a while. From above nothing turns: he does by himself.
import { cameraFaced, cameraStaged, cameraYaw, lookBy, viewMode, viewPitch, type ViewMode } from '../core/renderer';
import { CAMERA } from '../data/balance';
import { G } from '../state';
import { clamp, turnBetween } from '../util';
import { journeyEnds, onJourney } from './journey';

/** How it's turned: `ahead` m along his way it looks, not turned any more within `near` m of its end; `pull` how fast for how far it's
 *  off (1/s), at the `most` (rad/s), gaining and losing `gain` rad/s². */
const TURN = { ahead: 2, near: 0.8, pull: 4, most: 3, gain: 9 };
/** How far off the view's own tilt he may leave it (rad), and how fast it comes back to that (1/s): looking at the floor or the sky he
 *  sees nothing of his way. */
const TILT = { left: 0.35, pull: 2.5 };
/** Through his eyes: his pace, whole with his way within `free` rad of where he looks, `slow` of it from `held` on. */
const PACE = { free: 0.5, held: 1.2, slow: 0.08 };
/** The player's own look: so much of it (rad), forgotten at so much a second, and it's his till he has left it alone so long (s).
 *  As he sets out it takes more, till he has faced his way once: the hand still on the mouse from the click kept him looking away. */
const OWN = { from: 0.05, setsOut: 0.8, forgot: 0.12, lasts: 2.2 };

/** where the view was left the frame before, till something else puts it elsewhere */
let left: { yaw: number; tilt: number; faced: number; view: ViewMode } | null = null;
/** the walk he has faced the way of once since he set out on it */
let facedOn: object | null = null;
/** how fast it turns now (rad/s, more turns left) */
let rate = 0;
/** how much of a look of his own there has been, and till when the view is his (`G.time`) */
let looked = 0, hisTill = -Infinity;

/** Held as it was before, for the lab's canary: nothing turns. */
export const WALK_VIEW = { still: false };

const hasFaced = (): boolean => !!facedOn && facedOn === G.player.walkTo;

/** Whether the player has just looked round himself, or did a moment ago. */
function looksHimself(dt: number, yaw: number, tilt: number): boolean {
  // (a door that opens at once puts him in the next place, facing its way, in the frame his next leg begins: taken for a look
  // of his own, he walked sideways from it for a second)
  // (and another view has a tilt of its own)
  if (left && (left.faced !== cameraFaced() || left.view !== viewMode())) left = null;
  const moved = left ? Math.abs(turnBetween(left.yaw, yaw)) + Math.abs(tilt - left.tilt) : 0;
  looked = Math.max(0, looked - OWN.forgot * dt) + moved;
  if (moved && looked > (hasFaced() ? OWN.from : OWN.setsOut)) hisTill = G.time + OWN.lasts;
  return G.time < hisTill;
}

/** How far the view is from his way (rad, to the left more than 0), or null where there's no telling: he's all but there. */
function offHisWay(yaw: number): number | null {
  const { pos } = G.player, spot = G.player.wayAhead(TURN.ahead, journeyEnds());
  if (!spot) return null;
  const x = spot[0] - pos.x, z = spot[1] - pos.z;
  return Math.hypot(x, z) < TURN.near ? null : turnBetween(yaw + Math.PI, Math.atan2(x, z));
}

/** How fast it should turn for `off` still to go: slower as it comes to it, to stop there with what it can lose. */
function rateFor(off: number): number {
  const far = Math.abs(off);
  return Math.sign(off) * Math.min(TURN.most, TURN.pull * far, Math.sqrt(2 * TURN.gain * far));
}

/** A frame of it, after the village's own (which sends him) and before he walks. */
export function stepWalkView(dt: number): void {
  const { player } = G, view = viewMode();
  player.walkShare = 1;
  if (view === 'top' || cameraStaged() || WALK_VIEW.still || !dt) {
    rate = 0;
    left = null;
    return;
  }
  const walks = onJourney();
  if (!walks && !rate) {
    left = null;
    return;
  }
  const yaw = cameraYaw(), tilt = viewPitch();
  const own = looksHimself(dt, yaw, tilt), off = walks ? offHisWay(yaw) : null;
  if (off !== null && Math.abs(off) < PACE.free) facedOn = player.walkTo;
  if (own) rate = 0;
  const wants = off === null || own ? 0 : rateFor(off);
  rate += clamp(wants - rate, -TURN.gain * dt, TURN.gain * dt);
  // (once he has, he walks on as the player looks about him, as anyone does)
  if (off !== null && view === 'first' && !(own && hasFaced())) {
    player.walkShare = 1 - (1 - PACE.slow) * clamp((Math.abs(off) - PACE.free) / (PACE.held - PACE.free), 0, 1);
  }
  const rest = CAMERA[view].pitch, meant = clamp(tilt, rest - TILT.left, rest + TILT.left);
  const tilts = off === null || own ? 0 : (meant - tilt) * Math.min(1, TILT.pull * dt);
  if (rate || tilts) lookBy(-rate * dt / CAMERA.lookSpeed, tilts / CAMERA.lookSpeed);
  left = { yaw: cameraYaw(), tilt: viewPitch(), faced: cameraFaced(), view };
}
