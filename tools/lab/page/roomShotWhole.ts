// `lab minimap --shot`: the Homestead's minimap as he walks in. From play: "when homestead map initially loads it loads
// blank", filling in after a while: the rooms' picture from above (src/ui/roomShot.ts) was asked for 0.6 s of the
// game's time after he came in, every time, and till it came the minimap showed its plan's bare planks. Two parts:
// - `first`: into the living room as a player walks in (the page's time flowing, the browser let go every frame), the
//   frames counted till the minimap has the picture of its ground floor, held to `FIRST_MOST`;
// - `held`: in again with a box of a blending of its own on the floor and every pipeline asked for held back (as a busy
//   GPU's process holds them): its draw is left out of the picture, so no picture may be taken while it's held, and
//   one must come once it's let go. A picture taken from a draw that left something out is kept till a curio moves.
// `--canary` plays both as they were (`ROOM_SHOT.atOnce`, `ROOM_SHOT.whole` false): each part must fail.
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { PIPELINES, releaseHeld } from '../../../src/engine/pipelinesAside';
import { ROOM_SHOT, roomShotRevision, roomShotsShown } from '../../../src/ui/roomShot';
import { roomFrame } from '../../../src/ui/roomMinimap';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { AdditiveBlending, BackSide, Mesh, shapes, UnlitMaterial } from './sceneApi.ts';
import { standAt } from './draws';
import { closeUp } from './minimapPictures';

/** the village's hour he walks in at: the late afternoon of the minimap's other pictures */
const DAY = 16;
/** the most frames the minimap may show its plan's bare planks after he comes in */
const FIRST_MOST = 3;
/** the frames watched for the first picture: past the 0.6 s it was asked after */
const WATCHED = 90;
/** the frames stepped with the pipelines held: past any wait the picture might have */
const HELD_FRAMES = 60;
/** the frames given the picture to come once they're let go */
const AFTER_MOST = 10;
/** frames for the door to open, and for the village to settle after he's out */
const DOOR_FRAMES = 240;
const OUT_FRAMES = 12;

/** What `--shot` reads: its lines, its problems, its pictures. */
export interface ShotRead {
  lines: string[];
  problems: string[];
  moments: Pictured[];
}

/** `count` frames in words, `none` where it's -1 (never). */
const framesSaid = (count: number, none: string): string => (count < 0
  ? none
  : `${count} frame${count === 1 ? '' : 's'}`);

/** One frame stepped, the page's time flowing into it and the browser let go after it, as a player's frame. */
async function playedFrame(lab: Lab): Promise<void> {
  await lab.step(1);
  await window.__labClock.realFrame();
}

/** The frames till `done` holds (`limit` at most): how many were stepped, or -1 where it never did. */
async function framesTill(lab: Lab, done: () => boolean, limit: number): Promise<number> {
  for (let frame = 1; frame <= limit; frame++) {
    await playedFrame(lab);
    if (done()) return frame;
  }
  return -1;
}

/** The minimap's close-up pictured, named `name`. */
async function pictureMinimap(lab: Lab, name: string, read: ShotRead): Promise<void> {
  const clip = closeUp();
  if (clip) read.moments.push(await lab.screen(name, [], clip));
  else read.problems.push(`${name}: no minimap drawn`);
}

/** Into the living room by its door, till it shows. */
async function walkIn(lab: Lab): Promise<void> {
  enterRoom('home');
  await lab.until(() => G.arena.room === 'home', DOOR_FRAMES, 'the living room never opened');
}

/** Out of the room, into the village, settled. */
async function walkOut(lab: Lab): Promise<void> {
  leaveRoom();
  for (let frame = 0; frame < OUT_FRAMES; frame++) await playedFrame(lab);
}

/** `first`: the frames the minimap shows its bare plan after he comes in. */
async function firstPicture(lab: Lab, canary: boolean, read: ShotRead): Promise<void> {
  ROOM_SHOT.atOnce = !canary;
  try {
    await walkIn(lab);
    await playedFrame(lab);
    // (as the player first sees it: the bare plan here, where the picture is waited for)
    await pictureMinimap(lab, 'the living room a frame after he comes in', read);
    const shown = roomShotsShown().ground !== null;
    const waited = shown ? 1 : await framesTill(lab, () => roomShotsShown().ground !== null, WATCHED);
    const said = framesSaid(waited, `none in ${WATCHED} frames`) + (waited < 0 ? '' : ' after he came in');
    read.lines.push(`first: the ground floor's picture ${said}`);
    await pictureMinimap(lab, 'the living room as he first comes in', read);
    const late = waited < 0 || waited > FIRST_MOST;
    if (late && !canary) read.problems.push(`first: the bare plan shown ${said}, over ${FIRST_MOST}`);
    if (!late && canary) read.problems.push('first: the canary (the picture waited for 0.6 s) went unseen');
  } finally {
    ROOM_SHOT.atOnce = true;
  }
}

/** A box of a blending, side and depth no other material has together, on the room's floor in the picture's
 *  view: its pipeline asked for afresh, so held back with the rest. */
function plantedBox(): Mesh {
  const material = new UnlitMaterial({ color: 0xff00ff, blending: AdditiveBlending, side: BackSide, depthWrite: true });
  const box = new Mesh(shapes.box(0.5, 0.5, 0.5), material);
  const middle = roomFrame('home', 200);
  box.position.set(middle.x, 0.5, middle.z);
  return box;
}

/** `held`: in again with the box's pipeline held back: no picture taken while its draw is left out, one after. */
async function heldPicture(lab: Lab, canary: boolean, read: ShotRead): Promise<void> {
  ROOM_SHOT.whole = !canary;
  const box = plantedBox();
  const unready = PIPELINES.unready;
  try {
    // (the box stands where the room will, before he comes in: the first picture is asked as it shows)
    G.scene.add(box);
    PIPELINES.hold = true;
    const taken = roomShotRevision();
    await walkIn(lab);
    try {
      for (let frame = 0; frame < HELD_FRAMES; frame++) await playedFrame(lab);
    } finally {
      releaseHeld();
    }
    const leftOut = PIPELINES.unready - unready;
    const takenHeld = roomShotRevision() - taken;
    const after = await framesTill(lab, () => roomShotsShown().ground !== null, AFTER_MOST);
    read.lines.push(`held: ${leftOut} draws left out, ${takenHeld} pictures taken meanwhile, `
      + `the ground floor's ${framesSaid(after, `none in ${AFTER_MOST} frames`)} after they were let go`);
    if (leftOut === 0) read.problems.push('held: nothing was left out with the pipelines held, so nothing was checked');
    if (takenHeld > 0 && !canary) read.problems.push(`held: ${takenHeld} pictures taken from draws left out`);
    if (takenHeld === 0 && canary) read.problems.push('held: the canary (a picture from any draw) went unseen');
    if (after < 0 && !canary)
      read.problems.push(`held: no picture ${AFTER_MOST} frames after the pipelines were let go`);
  } finally {
    PIPELINES.hold = false;
    G.scene.remove(box);
    box.geometry.dispose();
    (box.material as UnlitMaterial).dispose();
    ROOM_SHOT.whole = true;
  }
}

/** Both parts, from the village's square by day. */
export async function roomShotWhole(lab: Lab, canary: boolean): Promise<ShotRead> {
  const read: ShotRead = { lines: [], problems: [], moments: [] };
  await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour: DAY });
  lab.drawing = true;
  window.__labClock.flow(true);
  try {
    await firstPicture(lab, canary, read);
    await walkOut(lab);
    await heldPicture(lab, canary, read);
  } finally {
    window.__labClock.flow(false);
  }
  return read;
}
