// Where the camera stands while the chess panel is up (ui/screens/chess/chess.ts; Kenneth: "Make sure that you can change
// views, where you can see a top down view, etc, should be able to change that"): from the player's own seat, a little
// over his shoulder and behind his side of the board; straight down over the board, his side at the screen's foot;
// from the side, from across the room, or from just in front of the opponent. The board is framed in
// the part of the screen the panel leaves, as a display spot is (ui/screens/curioSpot/spotShot.ts), and
// `core/renderer.ts`'s `stageCamera` glides the camera to it.
import { type Quat, Vec3 } from '../../../engine/api/index.ts';
import type { Shot } from '../../../core/renderer';
import { BOARD, boardWorld, chessTable, sideOf } from '../../../world/chessTable';
import type { Colour } from '../../../chess/rules';
import type { Covered } from '../curioSpot/spotShot';

/** The views, in their keys' order. */
export const VIEWS = ['seat', 'top', 'side', 'room', 'opponent', 'free'] as const;
export type ChessView = (typeof VIEWS)[number];
/** each view's name on its button */
export const VIEW_NAMES: Record<ChessView, string> = { seat: 'Seat', top: 'Top', side: 'Side', room: 'Room', opponent: 'Opponent', free: 'Free' };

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
const SHOT = { back: 0.56, over: 0.61, keep: 0.49, high: 1.9, nudge: 0.004, out: 0.74, sideOver: 0.36, fov: 45 } as const;
const EDGE = BOARD.sq * 4 + BOARD.frame;
// Allow the near corners of the trapezoid to clear the panel, even on a narrow landscape screen.
const SEAT_WIDTH = 0.80;
const OPPONENT_WIDTH = 0.86;

/** The room's shot (m, rad, degrees): how far out from the board's middle, how high over the point looked at, which is
 *  `lift` over the board (the player stood or sat behind it wholly in view: from 1.7 m off, looking at the board, a
 *  hero stood by his stool had his head cut off), how far round from straight across the table toward its h-file side,
 *  the field of view. */
const ROOM = { out: 2.3, up: 1.2, lift: 0.3, turn: 0.55, fov: 52 } as const;

/** Orbit offsets in radians and distance or lens magnification, kept separately for each view. */
export interface Nudge { yaw: number; pitch: number; zoom: number }
/** How far the seat's view turns: each way round, up and down (rad), and the nearest and farthest it goes. */
export const NUDGE = { yaw: 0.35, pitch: 0.2, near: 0.72, far: 1.25 } as const;
/** the seat's view as made, unturned */
export const NO_NUDGE: Nudge = { yaw: 0, pitch: 0, zoom: 1 };
/** the steepest and flattest the seat's view looks down at the board (rad) */
const SEAT_PITCH = { least: 0.3, most: 1.2 } as const;

/** The shot for `view` from `side`'s side of the board (`side` null, both stools taken by others, the seat's view is
 *  the side's), framed in what `covered` leaves of a screen `aspect` wide. */
export function chessShot(view: Exclude<ChessView, 'free'>, side: Colour | null, aspect: number, covered: Covered,
  nudge: Nudge = NO_NUDGE, fourSeat?: number): Shot {
  if (view === 'seat' && !side && fourSeat === undefined) view = 'side';
  const aim = boardWorld().clone();
  const underLoft = chessTable()?.venue === 'home';
  if (view === 'room') aim.y += ROOM.lift;
  const turn = (chessTable()?.white ?? 0) + (fourSeat ?? 0) * Math.PI / 2;
  const s = fourSeat === undefined ? sideOf(side ?? 'w') : { x: Math.cos(turn), z: Math.sin(turn) };
  const pos = aim.clone();
  let fov: number = SHOT.fov;
  if (view === 'opponent') {
    // Reverse the sight line, leaving the player's seat and piece ownership alone.
    // Stay in front of the far player's head even as they lean over the board.
    pos.set(aim.x - s.x * 0.32, aim.y + 0.62, aim.z - s.z * 0.32);
    aim.y += 0.018;
    const free = Math.min(1 - covered.foot, aspect * (1 - covered.side));
    fov = 360 / Math.PI * Math.atan((fourSeat === undefined ? 0.29 : 0.36) / (pos.distanceTo(aim) * free));
  } else if (view === 'seat') {
    // Steepen the view over the extra ranks so the king doesn't cover its pawn.
    const back = fourSeat === undefined ? SHOT.back : 0.46;
    pos.set(aim.x + s.x * back, aim.y + (fourSeat === undefined ? SHOT.over : 0.69), aim.z + s.z * back);
    // (turned round the board's middle, up or down, and nearer or farther, as the player has it)
    const off = pos.clone().sub(aim), dist = off.length() * nudge.zoom;
    const yaw = Math.atan2(off.z, off.x) + nudge.yaw;
    const pitch = Math.max(SEAT_PITCH.least, Math.min(SEAT_PITCH.most, Math.asin(off.y / off.length()) + nudge.pitch));
    pos.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw))
      .multiplyScalar(dist).add(aim);
    // Leave space for the hand resting on the near rim, below the board.
    aim.x += s.x * 0.052;
    aim.z += s.z * 0.052;
    const free = Math.min(1 - covered.foot, aspect * (1 - covered.side));
    fov = 360 / Math.PI * Math.atan(Math.tan((fourSeat === undefined ? 42 : 50) * Math.PI / 360) * Math.max(1, SEAT_WIDTH / free));
  }
  else if (view === 'top') {
    // (as wide as keeps the board whole in the part of the screen the panel leaves, and no wider: from 0.9 m over
    // it at 45 degrees, the board filled a third of the screen, "need a better topdown view", Kenneth's)
    const free = Math.min(1 - covered.foot, aspect * (1 - covered.side));
    const high = underLoft ? 1.16 : fourSeat === undefined ? SHOT.high : 1.4;
    // Stay just off the pole so the camera always has a well-defined up vector.
    // Fit the diagonal as the board turns, and leave clearance for the nearest pieces on a tilt.
    const yaw = Math.atan2(s.z, s.x) + nudge.yaw;
    const tilt = Math.atan(SHOT.nudge / high) - nudge.pitch;
    const span = Math.abs(Math.cos(nudge.yaw)) + Math.abs(Math.sin(nudge.yaw));
    const depth = high - (fourSeat === undefined ? EDGE : 0.33) * span * Math.sin(tilt);
    fov = (360 / Math.PI) * Math.atan((fourSeat === undefined ? SHOT.keep : 0.66) * span / (2 * depth * free));
    pos.set(Math.cos(yaw) * Math.sin(tilt), Math.cos(tilt), Math.sin(yaw) * Math.sin(tilt))
      .multiplyScalar(high).add(aim);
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
  const far = pos.distanceTo(aim);
  // On a phone the sheet occupies the bottom half. Fit the board (or both players) across the narrow dimension.
  if (aspect < 1 && view !== 'top' && view !== 'opponent' && view !== 'seat') {
    const width = view === 'room' ? 1.95 : 0.62;
    fov = Math.max(fov, 360 / Math.PI * Math.atan(width / (2 * far * aspect)));
  }
  // Zoom the lens rather than moving the Side camera into a wall or the tabletop.
  if (view === 'side') fov = 360 / Math.PI * Math.atan(Math.tan(fov * Math.PI / 360) * nudge.zoom);
  return { pos, look: aim, fov };
}

/** Look across both seats. The local chair projects left whichever colour is playing. */
export function gestureShot(side: Colour | null, aspect: number, covered: Covered): Shot {
  const s = sideOf(side ?? 'w');
  const pos = boardWorld(), look = pos.clone();
  // Step back for a longer lens so the near hand and face keep their proportions.
  pos.x += 0.16 * s.x + 1.44 * s.z;
  pos.z += 0.16 * s.z - 1.44 * s.x;
  pos.y += 0.82;
  look.x += s.x * 0.08;
  look.z += s.z * 0.08;
  look.y += 0.34;
  // Fit the two chairs horizontally and raised hands vertically in the uncovered viewport.
  const half = Math.max(1.04 / (aspect * (1 - covered.side)), 0.68 / (1 - covered.foot));
  return { pos, look, fov: 360 / Math.PI * Math.atan(half / pos.distanceTo(look)) };
}

/** Centre the board in the viewport. Slide the lens only as far as needed to clear the panel.
 * Moving the overhead camera itself made the pieces lean and froze the panel's opening width into the shot. */
export function chessLens(view: ChessView, side: Colour | null, covered: Covered, aspect: number): { x: number; y: number } {
  if (covered.foot || !covered.side || view === 'free' || view === 'room' || view === 'side' || (view === 'seat' && !side)) {
    return { x: 0, y: covered.foot };
  }
  const width = view === 'top' ? 2 * EDGE / SHOT.keep : view === 'seat' ? SEAT_WIDTH : OPPONENT_WIDTH;
  // Widths are shares of screen height. On a narrow screen use the width the shot fitted instead.
  const free = Math.min(1, aspect * (1 - covered.side));
  const halfBoard = (view === 'seat' ? Math.min(width, free) : width * free) / aspect;
  const gap = 0.02 / aspect;
  const shift = Math.min(covered.side, Math.max(0, halfBoard + gap + 2 * covered.side - 1));
  return { x: -shift, y: 0 };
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

let sidePath: 'down' | 'up' | undefined;
let gesturePath: { from: Vec3; to: Vec3 } | undefined;
let glideFrom: Pose | null = null, glideTo: Pose | null = null, glideAt = 0, glideLong = 0;

/** The camera set going to `shot` from where `cam` stands now (`cut`: there at once). */
export function glideCamera(shot: Shot, cam: { position: Vec3; quaternion: Quat; fov: number }, now: number, cut: boolean,
  path?: 'down' | 'up' | 'emote'): void {
  sidePath = path === 'emote' ? undefined : path;
  gesturePath = path === 'emote' ? { from: cam.position.clone(), to: shot.pos.clone() } : undefined;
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
  // A hands-free round trip should feel gentler than a deliberate view change.
  glideLong = path === 'emote' ? 1.25 + 0.4 * turn : LONG.least + (LONG.most - LONG.least) * turn;
}

/** Whether the camera is on its way to a shot. */
export const cameraGliding = (now: number): boolean => !!glideTo && now - glideAt < glideLong * 1000;

/** Where the camera is on its way, as a shot to stand on (followed at once: the way's own easing is the glide). */
export function cameraNow(now: number): Shot | null {
  if (!glideTo || !glideFrom) return null;
  const t = glideLong > 0 ? Math.min(1, (now - glideAt) / (glideLong * 1000)) : 1;
  const k = smoother(t), z = smoother(Math.max(0, (t - NARROW_FROM) / (1 - NARROW_FROM)));
  const a = glideFrom, b = glideTo;
  // For Top ↔ Side turn high above the chairs, then descend along the open edge.
  // Run the same arc in reverse on the way up, including from a tilted Top view.
  const up = Math.abs(a.pitch) > HIGH, over = Math.abs(b.pitch) > HIGH;
  const early = smoother(clamp01(t / (1 - LEAD))), late = smoother(clamp01((t - LEAD) / (1 - LEAD)));
  const turnFirst = sidePath ? sidePath === 'down' : over && !up;
  const tipFirst = sidePath ? sidePath === 'up' : up && !over;
  const yawK = turnFirst ? early : tipFirst ? late : k;
  const pitchK = turnFirst ? late : tipFirst ? early : k;
  const look = a.look.clone().lerp(b.look, k);
  const yaw = a.yaw + turnOf(a.yaw, b.yaw) * yawK, pitch = a.pitch + (b.pitch - a.pitch) * pitchK;
  const travel = sidePath ? pitchK : k;
  const dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * travel);
  const pos = new Vec3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw))
    .multiplyScalar(dist).add(look);
  // Take the direct path to the gesture and back, keeping the eased turn.
  if (gesturePath) {
    look.sub(pos);
    pos.lerpVectors(gesturePath.from, gesturePath.to, k);
    look.add(pos);
  }
  // Arms reach in world space all the way to the lens. The usual 30 cm plane
  // cuts through the sleeve, especially as the elbow rises to clear the pieces.
  return { pos, look, fov: a.fov + (b.fov - a.fov) * (sidePath ? travel : z), near: 0.03, worldArms: true, glide: 1e4 };
}
