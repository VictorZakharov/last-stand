// Where the camera stands while the chess panel is up (ui/screens/chess/chess.ts; Kenneth: "Make sure that you can change
// views, where you can see a top down view, etc, should be able to change that"): from the player's own seat, a little
// over his shoulder and behind his side of the board; straight down over the board, his side at the screen's foot;
// from the board's side, both armies seen side on; or the room as the game's own camera has it. The board is framed in
// the part of the screen the panel leaves, as a display spot is (ui/screens/curioSpot/spotShot.ts), and
// `core/renderer.ts`'s `stageCamera` glides the camera to it.
import { Vec3 } from '../../../engine/api/index.ts';
import type { Shot } from '../../../core/renderer';
import { boardWorld, sideOf } from '../../../world/chessTable';
import type { Colour } from '../../../chess/rules';
import type { Covered } from '../curioSpot/spotShot';

/** The views, in their keys' order (1 to 4). */
export const VIEWS = ['seat', 'top', 'side', 'room'] as const;
export type ChessView = (typeof VIEWS)[number];
/** each view's name on its button */
export const VIEW_NAMES: Record<ChessView, string> = { seat: 'Seat', top: 'Top', side: 'Side', room: 'Room' };

/**
 * The shots' make (m, degrees): from the seat, how far back from the board's middle and how far over its top; from
 * over it, how high and how far toward the player's side (straight down, the camera's up would be undefined); from its
 * side, how far out and how high; the field of view.
 */
const SHOT = { back: 0.66, over: 0.5, high: 0.9, nudge: 0.03, out: 0.74, sideOver: 0.36, fov: 45 } as const;

const _up = new Vec3(0, 1, 0), _fwd = new Vec3(), _right = new Vec3(), _down = new Vec3();

/** The shot for `view` from `side`'s side of the board (null: the room's own camera), framed in what `covered`
 *  leaves of a screen `aspect` wide. */
export function chessShot(view: ChessView, side: Colour, aspect: number, covered: Covered): Shot | null {
  if (view === 'room') return null;
  const aim = boardWorld();
  const s = sideOf(side);
  const pos = aim.clone();
  if (view === 'seat') pos.set(aim.x + s.x * SHOT.back, aim.y + SHOT.over, aim.z + s.z * SHOT.back);
  else if (view === 'top') pos.set(aim.x + s.x * SHOT.nudge, aim.y + SHOT.high, aim.z + s.z * SHOT.nudge);
  // (from the player's left hand: his own army on the screen's right, the other's on its left)
  else pos.set(aim.x - s.z * SHOT.out, aim.y + SHOT.sideOver, aim.z + s.x * SHOT.out);
  // (the board set in the middle of what the panel leaves: from the seat and the side the look turned off it,
  // `spotShot`'s turn; from overhead the whole shot slid over instead, since a look turned that far off straight down
  // would roll the picture round, the player's side no longer at its foot)
  const far = pos.distanceTo(aim);
  const half = Math.tan((SHOT.fov * Math.PI) / 360);
  _fwd.copy(aim).sub(pos).normalize();
  _right.crossVectors(_fwd, _up).normalize();
  _down.crossVectors(_right, _fwd).normalize().multiplyScalar(-1);
  const shift = new Vec3()
    .addScaledVector(_right, far * half * aspect * covered.side)
    .addScaledVector(_down, far * half * covered.foot);
  if (view === 'top') pos.add(shift);
  return { pos, look: aim.clone().add(shift), fov: SHOT.fov };
}
