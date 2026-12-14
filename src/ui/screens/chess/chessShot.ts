// Where the camera stands while the chess panel is up (ui/screens/chess/chess.ts; Kenneth: "Make sure that you can change
// views, where you can see a top down view, etc, should be able to change that"): from the player's own seat, a little
// over his shoulder and behind his side of the board; straight down over the board, his side at the screen's foot;
// from the board's side, both armies seen side on; or across the table, the player, the board and the room round them. The board is framed in
// the part of the screen the panel leaves, as a display spot is (ui/screens/curioSpot/spotShot.ts), and
// `core/renderer.ts`'s `stageCamera` glides the camera to it.
import { Quat, Vec3 } from '../../../engine/api/index.ts';
import type { Shot } from '../../../core/renderer';
import { boardWorld, chessTable, sideOf } from '../../../world/chessTable';
import type { Colour } from '../../../chess/rules';
import type { Covered } from '../curioSpot/spotShot';

/** The views, in their keys' order. */
export const VIEWS = ['seat', 'top', 'side', 'room', 'close'] as const;
export type ChessView = (typeof VIEWS)[number];
/** each view's name on its button */
export const VIEW_NAMES: Record<ChessView, string> = { seat: 'Seat', top: 'Top', side: 'Side', room: 'Room', close: 'Detail' };

/**
 * The shots' make (m, degrees): from the seat, how far back from the board's middle and how far over its top; from
 * over it, how wide a square round the board's middle it keeps in what the panel leaves (the board 0.42 across, the
 * rest a margin round it), how high over it it stands, and how far toward the player's side (straight down, the
 * camera's up would be undefined: this little tells it which way is up); from its side, how far out and how high; the
 * field of view. Overhead the view is narrowed to keep the board from that height: from 0.8 m over it at 45 degrees
 * the pieces round the edge were seen half side on, leaning out ("the top-down view still renders pieces at an
 * angle", Kenneth's). At 1.9 m the edge's lean is 6 degrees, and the camera stays under the chandelier (3.0 m up,
 * 0.7 m off the table's middle) and the tavern's beams.
 */
const SHOT = { back: 0.6, over: 0.65, keep: 0.47, high: 1.9, nudge: 0.004, out: 0.74, sideOver: 0.36, fov: 45 } as const;

/** The room's shot (m, rad, degrees): how far out from the board's middle, how high over the point looked at, which is
 *  `lift` over the board (the player stood or sat behind it wholly in view: from 1.7 m off, looking at the board, a
 *  hero stood by his stool had his head cut off), how far round from straight across the table toward its h-file side,
 *  the field of view. */
const ROOM = { out: 2.3, up: 1.2, lift: 0.3, turn: 0.55, fov: 52 } as const;

const _up = new Vec3(0, 1, 0), _fwd = new Vec3(), _right = new Vec3(), _down = new Vec3();

/** The seat's view turned by the player (Kenneth's: "Allow to move cam around a bit, not too much though, and allow to
 *  zoom with scroll wheel, only for that view"): how far round the board (rad), how far up or down (rad), and how
 *  near (a share of the seat's distance). */
export interface Nudge { yaw: number; pitch: number; zoom: number }
/** How far the seat's view turns: each way round, up and down (rad), and the nearest and farthest it goes. */
export const NUDGE = { yaw: 0.35, pitch: 0.2, near: 0.72, far: 1.25 } as const;
/** the seat's view as made, unturned */
export const NO_NUDGE: Nudge = { yaw: 0, pitch: 0, zoom: 1 };
/** the steepest and flattest the seat's view looks down at the board (rad) */
const SEAT_PITCH = { least: 0.3, most: 1.2 } as const;

/** The shot for `view` from `side`'s side of the board (`side` null, both stools taken by others, the seat's view is
 *  the side's), framed in what `covered` leaves of a screen `aspect` wide. */
export function chessShot(view: ChessView, side: Colour | null, aspect: number, covered: Covered,
  nudge: Nudge = NO_NUDGE): Shot {
  if (view === 'seat' && !side) view = 'side';
  const aim = boardWorld().clone();
  const underLoft = chessTable()?.venue === 'home';
  if (view === 'room') aim.y += ROOM.lift;
  const s = sideOf(side ?? 'w');
  const pos = aim.clone();
  let fov: number = SHOT.fov;
  if (view === 'close') {
    // High enough to separate the ranks, tight enough to read the carving.
    aim.y += 0.023;
    pos.set(aim.x + s.x * 0.44, aim.y + 0.45, aim.z + s.z * 0.44);
    const free = Math.max(0.2, aspect * (1 - covered.side));
    fov = 360 / Math.PI * Math.atan(Math.max(0.334, 0.477 / free));
  } else if (view === 'seat') {
    pos.set(aim.x + s.x * SHOT.back, aim.y + SHOT.over, aim.z + s.z * SHOT.back);
    // (turned round the board's middle, up or down, and nearer or farther, as the player has it)
    const off = pos.clone().sub(aim), dist = off.length() * nudge.zoom;
    const yaw = Math.atan2(off.z, off.x) + nudge.yaw;
    const pitch = Math.max(SEAT_PITCH.least, Math.min(SEAT_PITCH.most, Math.asin(off.y / off.length()) + nudge.pitch));
    pos.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw))
      .multiplyScalar(dist).add(aim);
    // Leave space for the hand resting on the near rim, below the board.
    aim.x += s.x * 0.052;
    aim.z += s.z * 0.052;
    fov = 42;
  }
  else if (view === 'top') {
    // (as wide as keeps the board whole in the part of the screen the panel leaves, and no wider: from 0.9 m over
    // it at 45 degrees, the board filled a third of the screen, "need a better topdown view", Kenneth's)
    const free = Math.min(1 - covered.foot, aspect * (1 - covered.side));
    const high = underLoft ? 1.16 : SHOT.high;
    fov = (360 / Math.PI) * Math.atan(SHOT.keep / (2 * high * free));
    pos.set(aim.x + s.x * SHOT.nudge, aim.y + high, aim.z + s.z * SHOT.nudge);
  }
  // (from the board's h-file side whoever looks, black's left hand and white's right: the candle and the watcher's stool
  // stand by its a-file, and from there the candle stood before the board, "Side view should be form other side where
  // candle not blocking anything", Kenneth's; past the catches, the pieces taken seen beside the board)
  // (the room: from across the table and off toward its h-file side, the player facing the camera over the board, his
  // foe's stool, the candle and the room round them in view. The game's own camera had it from high over the player's
  // back, the board a few dozen pixels across and his shoulders over half of it, "room view seems off", Kenneth's)
  else if (view === 'room' && underLoft) {
    // From inside the nook, before the stair enclosure and below the joists.
    pos.set(aim.x + (side === 'b' ? 0.23 : -0.23), aim.y + 0.62, aim.z + 1.26);
    fov = 70;
  }
  else if (view === 'room') {
    const across = sideOf(side === 'b' ? 'w' : 'b'), b = sideOf('b');
    const turn = Math.abs(b.x) > 0.99 ? 1.35 : ROOM.turn;
    const x = across.x * Math.cos(turn) - b.z * Math.sin(turn);
    const z = across.z * Math.cos(turn) - Math.abs(b.x) * Math.sin(turn);
    const flat = Math.hypot(x, z) || 1;
    pos.set(aim.x + (x / flat) * ROOM.out, aim.y + ROOM.up, aim.z + (z / flat) * ROOM.out);
    fov = ROOM.fov;
  } else {
    const b = sideOf('b');
    pos.set(aim.x - b.z * SHOT.out, aim.y + SHOT.sideOver, aim.z + (underLoft ? 1 : -1) * Math.abs(b.x) * SHOT.out);
  }
  // (the board set in the middle of what the panel leaves: from the side the look turned off it, `spotShot`'s turn;
  // from overhead and from the seat the whole shot slid over instead. Overhead, a look turned that far off straight
  // down would roll the picture round, the player's side no longer at its foot; from the seat, the board seen askew
  // with the panel up and square with it made small, "When the menu is opened (from seat view), I would like the board
  // to be cenetred ... thats how it should be when its maximized as well", Kenneth's)
  const far = pos.distanceTo(aim);
  // On a phone the sheet occupies the bottom half. Fit the board (or both players) across the narrow dimension.
  if (aspect < 1 && view !== 'top') {
    const width = view === 'room' ? 1.95 : 0.62;
    fov = Math.max(fov, 360 / Math.PI * Math.atan(width / (2 * far * aspect)));
  }
  const half = Math.tan((fov * Math.PI) / 360);
  _fwd.copy(aim).sub(pos).normalize();
  _right.crossVectors(_fwd, _up).normalize();
  _down.crossVectors(_right, _fwd).normalize().multiplyScalar(-1);
  const shift = new Vec3()
    .addScaledVector(_right, far * half * aspect * covered.side)
    .addScaledVector(_down, far * half * covered.foot);
  if (view === 'top') pos.add(shift);
  // (from the seat the camera stays straight behind the board and its lens slides instead (`chessLens`): slid over, the
  // board was seen from off its right, askew, "instead of having a slight angled view looking to the left, have it
  // more cenetred, even with big menu open", Kenneth's)
  if (view !== 'top' && covered.foot) aim.addScaledVector(_down, far * half * covered.foot);
  return { pos, look: view === 'top' ? aim.clone().add(shift) : aim, fov };
}

/** how far toward the middle of what the panel leaves the seat's view sets the board (1: its very middle; less, nearer
 *  the screen's: "have the chess board slightly closer to ceneter, to the rights", Kenneth's) */
const SEAT_CENTRE = 0.26;

/** Where the board's middle is set on the screen by sliding the lens (the screen's middle 0, its edges 1, up and right
 *  the way on): from the seat, toward the middle of what `covered` leaves; else nowhere off it. */
export function chessLens(view: ChessView, side: Colour | null, covered: Covered): { x: number; y: number } {
  if (covered.foot) return { x: 0, y: 0 };
  if (view !== 'close' && (view !== 'seat' || !side)) return { x: 0, y: 0 };
  return { x: -(view === 'close' ? 1 : SEAT_CENTRE) * covered.side, y: SEAT_CENTRE * covered.foot };
}

// --- the camera's way from one shot to the next ------------------------------------------------------------------

/**
 * How the camera goes from where it is to a shot (Kenneth: "cam has trouble adjusting to the scene, zooms in too early,
 * does too many turn, its nausiating", "stop rotating the board a bunch of times, especially when going in top down").
 * The renderer's own glide eased where the camera stood and the point it looked at each toward the shot apart, most of
 * the way in the first half second: it rushed in at once, and going over the board, straight down, the look's way
 * round was settled by the few millimetres it stood off the middle, so the board spun as those passed through it.
 * Now each shot is a place round the point looked at (its way round, how far up, how far off, the view's width), and
 * the camera goes round that point from where it is to where it's going: the shorter way round, once, in one eased
 * move (`smoother`), there in `LONG.least` s and up to `LONG.most` for half a turn, the view narrowing only as it
 * arrives. Overhead its way round is the player's side, so the board comes down under it with his side at the foot,
 * and doesn't turn.
 */
const LONG = { least: 0.7, most: 1.1 } as const;
/** how far into the move (0 to 1) the view starts to narrow or widen */
const NARROW_FROM = 0.35;
/** how far up (rad) a shot is taken as overhead, and how much of the move (0 to 1) tipping leads going round there */
const HIGH = 1.3, LEAD = 0.3;
const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));

interface Pose { look: Vec3; yaw: number; pitch: number; dist: number; fov: number }
const poseFrom = (pos: Vec3, look: Vec3, fov: number): Pose => {
  const off = pos.clone().sub(look), dist = Math.max(0.05, off.length());
  return { look: look.clone(), yaw: Math.atan2(off.z, off.x), pitch: Math.asin(Math.max(-1, Math.min(1, off.y / dist))), dist, fov };
};
const smoother = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
/** an angle's change the shorter way round (rad) */
const turnOf = (from: number, to: number): number => ((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

let glideFrom: Pose | null = null, glideTo: Pose | null = null, glideAt = 0, glideLong = 0;

/** The camera set going to `shot` from where `cam` stands now (`cut`: there at once). */
export function glideCamera(shot: Shot, cam: { position: Vec3; quaternion: Quat; fov: number }, now: number, cut: boolean): void {
  const to = poseFrom(shot.pos, shot.look, shot.fov);
  if (cut) { glideFrom = glideTo = to; glideLong = 0; return; }
  // (from where the camera is, mid-move too: what it looks at taken as far off as the board)
  const fwd = new Vec3(0, 0, -1).applyQuaternion(cam.quaternion);
  const far = Math.max(0.3, cam.position.distanceTo(shot.look));
  const from = poseFrom(cam.position, cam.position.clone().addScaledVector(fwd, far), cam.fov);
  // (near straight down its way round is read off which way the picture's top points, not off the few millimetres it
  // stands off the middle: taken as the way it's going to, the picture turned a quarter round in one frame going from
  // over the board to its side, "Going from Views 2 to 3 is laggy and janky", Kenneth's)
  if (Math.abs(from.pitch) > HIGH) {
    const up = new Vec3(0, 1, 0).applyQuaternion(cam.quaternion);
    if (Math.hypot(up.x, up.z) > 1e-3) from.yaw = Math.atan2(-up.z * Math.sign(from.pitch), -up.x * Math.sign(from.pitch));
  }
  const turn = Math.min(1, Math.abs(turnOf(from.yaw, to.yaw)) / Math.PI + Math.abs(to.pitch - from.pitch) / Math.PI);
  glideFrom = from;
  glideTo = to;
  glideAt = now;
  glideLong = LONG.least + (LONG.most - LONG.least) * turn;
}

/** Whether the camera is on its way to a shot. */
export const cameraGliding = (now: number): boolean => !!glideTo && now - glideAt < glideLong * 1000;

/** Where the camera is on its way, as a shot to stand on (followed at once: the way's own easing is the glide). */
export function cameraNow(now: number): Shot | null {
  if (!glideTo || !glideFrom) return null;
  const t = glideLong > 0 ? Math.min(1, (now - glideAt) / (glideLong * 1000)) : 1;
  const k = smoother(t), z = smoother(Math.max(0, (t - NARROW_FROM) / (1 - NARROW_FROM)));
  const a = glideFrom, b = glideTo;
  // (from overhead it tips down first and goes round after, and going overhead the other way: round while looking
  // straight down is the picture spinning on the screen, which it did as the two went together)
  const up = Math.abs(a.pitch) > HIGH, over = Math.abs(b.pitch) > HIGH;
  const yawK = up && !over ? smoother(clamp01((t - LEAD) / (1 - LEAD))) : over && !up ? smoother(clamp01(t / (1 - LEAD))) : k;
  const pitchK = up && !over ? smoother(clamp01(t / (1 - LEAD))) : over && !up ? smoother(clamp01((t - LEAD) / (1 - LEAD))) : k;
  const look = a.look.clone().lerp(b.look, k);
  const yaw = a.yaw + turnOf(a.yaw, b.yaw) * yawK, pitch = a.pitch + (b.pitch - a.pitch) * pitchK;
  const dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * k);
  const pos = new Vec3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw))
    .multiplyScalar(dist).add(look);
  // Arms reach in world space all the way to the lens. The usual 30 cm plane
  // cuts through the sleeve, especially as the elbow rises to clear the pieces.
  return { pos, look, fov: a.fov + (b.fov - a.fov) * z, near: 0.03, worldArms: true, glide: 1e4 };
}
