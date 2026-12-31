// `lab coop --scenarios chess-chair`'s side on each page (node/coopChair.mjs): a partner drawing a chessboard's
// high-backed chair out, sitting on it and putting it back, as the other game shows him. Each page logs, frame by
// frame, how far that chair is drawn out on its own screen and where the hero at it has his body and his hands
// against it: its own hero on the guest's page, his copy on the host's. Before it was sent, the host saw him step
// into a gap that wasn't there: the chair never moved and his hands hung at his sides.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { Player } from '../../../src/entities/player';
import { poseApartSettled } from '../../../src/entities/poseApart';
import { SIT } from '../../../src/entities/sitting';
import { groundHeight } from '../../../src/world/ground';
import { seatSpot, seatTaken, type Seat } from '../../../src/world/seats';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { filmFrame, type Aim } from './decorShots';
import { InChair, type TooDeep } from './inChair';
import { startOff } from './sit';
import { isHighBacked } from './sitHung';
import type { Frame, Lab } from './lab';

/** how long he stands idle before he goes to the chair he's let sit on (s): not the game's 6, read by nothing here */
const SETS_OFF_AFTER = 0.3;
/** the watcher stands this much further round the chair than the sitter sets off from (rad), to have him in sight */
const WATCHES_FROM = 0.9;
/** a chair is drawn out once it's this far from its place (m) */
const OUT = 0.005;
/** the camera the film is taken by: how far round from ahead of him as he sits (rad), how high over the seat and how
 * far before it it looks, how far off it is (m), and how wide it sees (degrees) */
const VIEW = { round: 0.75, rise: 0.25, up: 0.6, before: 0.4, distance: 4.3, fov: 40 };
/** the game's frames to one of the film's: 30 a second */
const FILMED_EVERY = 2;

type Point = [number, number, number];

/** A frame of the chair and who's at it, as one game shows them. */
export interface ChairFrame {
  /** this page's time on the lab's clock (ms) */
  time: number;
  /** how far the chair is drawn out (m) */
  drawn: number;
  /** where he stands, the way he faces (rad), and how far down he is */
  at: [number, number];
  facing: number;
  down: number;
  /** his wrists and his ankles in the chair's own frame, left then right (m) */
  wrists: [Point, Point];
  ankles: [Point, Point];
  /** how high his head is over the floor (m) */
  head: number;
  /** whether his free hand glows (the mage's), as it does with nothing put by */
  lit: boolean;
  /** his walk's cycle (rad) */
  phase: number;
  /** whether this game's own hero is the one moving the chair */
  own: boolean;
  /** whether this game keeps its own hero off it as taken */
  taken: boolean;
}

/** What of him went into the chair as he drew it: a line of the deepest, and what went deeper than it may. */
export interface ChairInto {
  summary: string;
  tooDeep: TooDeep[];
}

let log: ChairFrame[] = [];
let film: string[] = [];
let inChair: InChair | null = null;
let watching: (() => void) | null = null;
let filming = false;

/** The shown room's high-backed chair he sits on: its first, as `lab sit`'s. */
function chairOf(): Seat {
  const seat = G.arena.seats.find(isHighBacked);
  if (!seat) throw new Error('lab: coop chess-chair: no high-backed chair in the room shown');
  return seat;
}

/** The hero at the chair on this page: its own on the guest's, his copy on the host's. */
function heroAt(who: 'own' | 'partner'): Player | undefined {
  return who === 'own' ? G.player : G.players.find((player) => !player.local);
}

const rounded = ({ x, y, z }: Vec3): Point => [x, y, z];

function frameOf(hero: Player, seat: Seat, who: 'own' | 'partner'): ChairFrame {
  const slide = seat.entry!.slide!;
  const joints = hero.model.joints!;
  const inSlide = (node: { getWorldPosition(to: Vec3): Vec3 }): Point =>
    rounded(slide.worldToLocal(node.getWorldPosition(new Vec3())));
  const spot = seatSpot(seat, G.player.pos.x, G.player.pos.z, G.player.radius);
  const drawn = -slide.position.z;
  return {
    time: window.__labClock.t,
    drawn,
    at: [hero.pos.x, hero.pos.z],
    facing: hero.facing,
    down: (who === 'own' ? hero.sitting.pose?.w : hero.remote.sit.w) ?? 0,
    wrists: [inSlide(joints.handL), inSlide(joints.handR)],
    ankles: [inSlide(joints.ankleL), inSlide(joints.ankleR)],
    head: joints.head.getWorldPosition(new Vec3()).y - groundHeight(hero.pos.x, hero.pos.z),
    lit: (hero.model.heldGlow?.palm ?? 0) > 0,
    phase: hero.phase,
    own: G.player.sitting.seat === seat && G.player.sitting.drawingChair && drawn > OUT,
    // (drawn out, its seat is out from under where he'd sit, so there's no spot on it to take)
    taken: !spot || seatTaken(spot, G.player),
  };
}

/** The camera beside the chair, ahead of him as he sits and to the side he comes from. */
function aimAt(seat: Seat): Aim {
  const spot = seatSpot(seat, seat.ax, seat.az, G.player.radius)!;
  const across = (spot.fx - spot.x) * Math.cos(spot.yaw) - (spot.fz - spot.z) * Math.sin(spot.yaw);
  const round = spot.yaw + Math.sign(across) * VIEW.round;
  const before = new Vec3(Math.sin(spot.yaw), 0, Math.cos(spot.yaw)).multiplyScalar(VIEW.before);
  return {
    at: new Vec3(seat.ax, (seat.floor ?? 0) + VIEW.up, seat.az).add(before),
    from: new Vec3(Math.sin(round), VIEW.rise, Math.cos(round)).normalize(),
    distance: VIEW.distance,
    fov: VIEW.fov,
  };
}

/** This page's hero stood off the chair: the sitter where he sets off for it, the watcher further round it, looking at
 *  it, so the sitter's copy is in his sight. */
export function coopChairStand(_lab: Lab, { watches }: { watches: boolean }): void {
  const seat = chairOf();
  const { at, facing } = startOff(seat);
  let [x, z] = at;
  let faces = facing;
  if (watches) {
    const [dx, dz] = [x - seat.ax, z - seat.az];
    const round = Math.atan2(dx, dz) + WATCHES_FROM;
    const off = Math.hypot(dx, dz);
    [x, z] = [seat.ax + Math.sin(round) * off, seat.az + Math.cos(round) * off];
    faces = Math.atan2(seat.ax - x, seat.az - z);
  }
  G.player.walkTo = null;
  G.player.sits = false;
  G.player.place(new Vec3(x, groundHeight(x, z), z), faces);
  faceCamera(faces);
  settleCamera(G.player.pos);
}

/** This page's hero let go and sit on the chair by himself. */
export function coopChairSit(): void {
  SIT.auto = true;
  SIT.after = SETS_OFF_AFTER;
  G.player.sitting.only = chairOf();
  G.player.sits = true;
}

/** This page's hero up from it as the board's closing gets him up, and held from sitting again. */
export function coopChairRise(): void {
  G.player.sits = false;
  document.querySelector<HTMLElement>('#chess:not(.hidden) .ch-close')?.click();
  G.player.sitting.stand();
}

/** Where this page's own hero is with the chair: how far it's out, whether he's sat, and whether he's done with it. */
export interface ChairNow {
  drawn: number;
  sat: boolean;
  under: boolean;
}

/** Snapshot the chess chair on the current party page. */
export function coopChairNow(): ChairNow {
  const seat = G.arena.seats.find(isHighBacked);
  const { sitting } = G.player;
  return { drawn: -(seat?.entry?.slide?.position.z ?? 0), sat: sitting.sat, under: sitting.under };
}

/** Starts this page's log of the chair and `who` is at it, its film with it (`filmed`). */
export function coopChairWatch(lab: Lab, { who, filmed }: { who: 'own' | 'partner'; filmed: boolean }): void {
  coopChairStop(lab);
  const seat = chairOf();
  const aim = aimAt(seat);
  const shown = heroAt(who);
  inChair = shown ? new InChair(shown.model, seat) : null;
  let frame = 0;
  filming = filmed;
  watching = (): void => {
    const hero = heroAt(who);
    if (!hero) return;
    const now = frameOf(hero, seat, who);
    log.push(now);
    const drawing = who === 'own' ? hero.sitting.drawingChair : !!hero.chair?.at;
    if (drawing) inChair?.observe(`${log.length}`, now.down);
    if (filming && frame++ % FILMED_EVERY === 0) film.push(filmFrame(lab, aim, who === 'own'));
  };
  lab.beforeFrame.push(watching);
}

/** Whether this page logs the chair now. */
export const coopChairWatched = (): boolean => watching !== null;

/** `Lab.step` with the pose workers waited for before each frame, as a game at 60 a second has a pose back by its next
 *  frame: stepped a turn at a time, his copy was posed once in eight frames. */
export async function stepPosed(
  lab: Lab, frames: number, inputOf: (frame: number) => Frame, record: (frame: number) => void,
): Promise<void> {
  for (let frame = 0; frame < frames; frame++) {
    if (!await poseApartSettled()) throw new Error('lab: coop chess-chair: the pose workers never sent a pose back');
    await lab.step(1, () => inputOf(frame), () => record(frame));
  }
}

/** Ends this page's log. */
export function coopChairStop(lab: Lab): void {
  if (watching) lab.beforeFrame.splice(lab.beforeFrame.indexOf(watching), 1);
  watching = null;
  filming = false;
  log = [];
  film = [];
}

/** The frames logged since the last read, and what went into the chair over them. */
export function coopChairLog(): { frames: ChairFrame[]; into: ChairInto | null } {
  const frames = log;
  log = [];
  const into = inChair && { summary: inChair.summary(), tooDeep: inChair.tooDeep() };
  return { frames, into };
}

/** The film's frames taken since the last read, JPEGs in base64. */
export function coopChairFilm(): string[] {
  const frames = film;
  film = [];
  return frames;
}

/** The canary: this page's copies of its partners never told how far they've drawn a chair, as before it was sent. */
export function coopChairDeaf(): void {
  for (const partner of G.players) {
    if (partner.local) continue;
    Object.defineProperty(partner.remote, 'chair', { get: () => 0, set: () => undefined, configurable: true });
  }
}

/** The canary of the reading once he's gone: the chair pushed out of its place. */
export function coopChairPush(_lab: Lab, { out }: { out: number }): void {
  chairOf().entry!.slide!.position.z = -out;
}
