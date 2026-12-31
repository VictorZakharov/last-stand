// An open book held up to read standing, in both hands: Brother Hollis's hold (world/scholarRounds.ts `readHands`) and a
// hero's in the library's study (readPose.ts), one rule for both. Each palm behind the middle of its own half, low on
// it, one either side of the spine and mirrored, each palm to the cover's back and its fingers up it, a little out
// from the spine: the book stands on his hands, nothing past its edges. The heroes once had a hold of their own, each hand at a
// board's outer edge with its palm turned away from the cover (the hand's turn read with the palm's way reversed), so
// their hands stood out beside the book palm down, holding nothing (from Kenneth's play: "That's not how Hollis reads
// his books, fix", "Why are hands other way").
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';

/** how far under the open book's origin its cover's underside is (m: library.ts builds it 2 cm down), and how far under
 *  that a palm's aim is (m: half a palm's thickness, and a hair) */
export const OPEN_UNDER = 0.02, PALM_UNDER = 0.027;
/** the open book's size at a scale of 1 (m: across both halves, its block's depth, down a page), the room's model of it
 *  (library.ts `OPEN_HELD` wide), each hand's place on it as a share of that (across from the spine, toward his left;
 *  down from its middle), and how far its fingers lean out from the spine (a share across) */
export const OPEN_SIZE = new Vec3(0.26, 0.04, 0.2);
/** how far up the page from its middle a hand's fingertips reach at most (a share of the page's height): a hand longer
 *  than Hollis's on a shelf's small book ran its fingers past the book's top edge, so its wrist goes lower, its palm
 *  under the book's foot */
const TIPS_UP = 0.35;
/** how far down from the page's middle a wrist goes at most for its place on it (m): on a book 31 cm tall his hands were
 *  so low that they folded back 63 degrees from his forearms */
const DOWN_MOST = 0.11;
/** how far under the book's foot a wrist goes (m) */
const HOLD = tunable('openHold', { below: 0.05 });
/** each hand in the middle of its own half, one either side of the spine and mirrored (a half's middle is a quarter
 *  of the whole across from the spine): from Kenneth, of the hands beside the book's middle, the left under the spine
 *  and the right past its half's middle, "centred on the page covers, one on each side of the spine, evenly placed" */
const HANDS = {
  L: { across: 0.25, down: 0.4, lean: 0.115 },
  R: { across: -0.25, down: 0.4, lean: -0.115 },
};
/** the hands' places before (the left by the spine, the right past its half's middle), which the lab's canary puts
 *  back (`holdPlant.offCentre`) */
const OFF_CENTRE = {
  L: { across: 0.05, down: 0.42, lean: 0.08 },
  R: { across: -0.3, down: 0.38, lean: -0.15 },
};
/** a harness's planted fault (`lab insights --hands --canary`): the hands back where they were, off the middle */
export const holdPlant = { offCentre: false };

/** A hand's aim on the book: where its wrist goes, the way its palm faces and its fingers point. */
export interface BookHand { wrist: Vec3; palm: Vec3; fingers: Vec3 }

const _x = new Vec3(), _y = new Vec3(), _up = new Vec3();

/**
 * Each hand's aim holding the open book at `at` turned `turn` (its pages its +y, its lines its +x, the tops of its pages
 * its -z), its size `open` (m: `OPEN_SIZE` by the book's scale), its palms `behind` its origin (m), into `out`, in the
 * frame `at` and `turn` are in; `hand` the hand's length from its wrist to its fingertips (m: none, Hollis's, as his
 * places on the book were set for).
 */
export function openBookHands(at: Vec3, turn: Quat, open: Vec3, behind: number, out: { L: BookHand; R: BookHand },
  hand = 0): void {
  // (`_x` to his left: the book's -x, its lines running to his right)
  _y.set(0, 1, 0).applyQuaternion(turn);
  _x.set(-1, 0, 0).applyQuaternion(turn);
  _up.set(0, 1, 0).addScaledVector(_y, -_y.y).normalize();
  for (const side of ['L', 'R'] as const) {
    const aim = out[side], place = (holdPlant.offCentre ? OFF_CENTRE : HANDS)[side];
    const down = Math.max(Math.min(open.z * place.down, DOWN_MOST), hand - open.z * TIPS_UP, open.z / 2 + HOLD.below);
    aim.wrist.copy(at).addScaledVector(_x, open.x * place.across).addScaledVector(_up, -down).addScaledVector(_y, -behind);
    aim.palm.copy(_y);
    aim.fingers.copy(_up).addScaledVector(_x, place.lean);
  }
}

/** A hand's aim made once (filled by `openBookHands`). */
export const newBookHand = (): BookHand => ({ wrist: new Vec3(), palm: new Vec3(), fingers: new Vec3() });
