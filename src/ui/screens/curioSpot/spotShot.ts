// Where the camera stands to show a display spot while its dialog is up (ui/screens/curioSpot/curioSpot.ts; from
// Victor's review of #1076: "show dialog on side, and have camera animate/fly to that location", "item should be
// visible in real room"): in front of the spot, the way its piece faces the room, a little over it and looking down
// at it, inside the room's walls; the spot framed in the part of the screen the dialog leaves, left of the side panel
// or above the sheet at the foot of an upright phone. The shot is the room's frame turned into the world's by the
// room's own group (`homeToWorld`), and `core/renderer.ts`'s `stageCamera` glides the camera to it.
import { Vec3 } from '../../../engine/api/index.ts';
import type { Shot } from '../../../core/renderer';
import { DECOR, HOME_LOFT, type DecorId, type SpotId } from '../../../data/decor';
import { placedSpot } from '../../../world/furniture';
import { HOUSES, sceneBounds } from '../../../data/houses';
import { homeToWorld } from '../../../world/homeDecor';

/**
 * The shot's make (m, degrees): how far out from the spot the camera stands (a grand spot further), how far over the
 * spot's top it stands and the lowest it stands over the floor, the height over the top it aims at (a piece's middle,
 * a grand piece's higher), how far inside the room's walls it keeps, and its field of view.
 */
const FRAME = { out: 1.45, grand: 0.45, up: 0.55, lowest: 1.0, aim: 0.14, grandAim: 0.26, inside: 0.4, fov: 50 };

/** Where the dialog covers the screen: its side panel's share of the width, from the right, or its sheet's share of
 *  the height, from the foot. */
export interface Covered { side: number; foot: number }

/**
 * The spots whose shot stands another way than their piece faces, where the room stands in the way from there
 * (`npm run lab -- spotview` holds every spot's shot clear):
 * - the loft's bedside stand faces the room over the loft's railing, and the shot from there looks through it: it
 *   stands west of the spot along the loft instead, inside the railing, looking east at it;
 * - the ledgers by the trophies stand out before the hearth's chimney breast, which covered a third of the stack
 *   from in front (from play, Kenneth's: "kinda blocked by fireplace collumn"): the shot stands off to the west,
 *   looking past the breast's corner at it.
 */
const SHOT_TURNS: Partial<Record<SpotId, number>> = {
  'loft-stand': -Math.PI / 2,
  'stack-2': -Math.PI / 4,
};

const _up = new Vec3(0, 1, 0), _fwd = new Vec3(), _right = new Vec3(), _down = new Vec3();

/** The shot of `spot` with `id` standing on it (or none), framed in what `covered` leaves of a screen `aspect` wide. */
export function spotShot(spot: SpotId, id: DecorId | null, aspect: number, covered: Covered): Shot {
  const at = placedSpot(spot);
  const grand = 'grand' in at && !!id && !!DECOR[id].grand;
  const [hx, hz] = HOUSES.home.half;
  const floor = at.at[1] >= HOME_LOFT.top ? HOME_LOFT.top : 0;
  const out = FRAME.out + (grand ? FRAME.grand : 0);
  const turn = SHOT_TURNS[spot] ?? at.turn;
  const pos = new Vec3(
    clampTo(at.at[0] + Math.sin(turn) * out, hx - FRAME.inside),
    Math.max(at.at[1] + FRAME.up, floor + FRAME.lowest),
    Math.max(-hz + FRAME.inside, Math.min(sceneBounds('home').z1 - FRAME.inside, at.at[2] + Math.cos(turn) * out)),
  );
  const aim = new Vec3(at.at[0], at.at[1] + (grand ? FRAME.grandAim : FRAME.aim), at.at[2]);
  // (the look turned off the spot so it stands in the middle of what the dialog leaves: right of it for a side panel,
  // under it for a sheet at the foot)
  const far = pos.distanceTo(aim);
  const half = Math.tan((FRAME.fov * Math.PI) / 360);
  _fwd.copy(aim).sub(pos).normalize();
  _right.crossVectors(_fwd, _up).normalize();
  _down.crossVectors(_right, _fwd).normalize().multiplyScalar(-1);
  const look = aim.clone()
    .addScaledVector(_right, far * half * aspect * covered.side)
    .addScaledVector(_down, far * half * covered.foot);
  return { pos: homeToWorld(pos), look: homeToWorld(look), fov: FRAME.fov };
}

/** `v` kept within `most` either side of the room's middle. */
const clampTo = (v: number, most: number): number => Math.max(-most, Math.min(most, v));
