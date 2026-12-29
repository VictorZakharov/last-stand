// `lab insights --look`: the mouse moved hard every way through the eyes while a hero takes, reads and puts back a
// shelf's book (#964, from play: "when moving the mouse, you can still mess up the animation, should be disabled
// completely, you should be able to move camera around (not locked), instead of moving the body of the character...
// Could look up down mostly, and a bit to the side"). The same read is played three times from the same start: left
// alone twice (the second its control: the two must agree, or the start isn't the same and nothing is judged), and
// with the mouse thrown right, left, up, down and round under the pointer lock, as the browser sends a hand's moves.
// Every bone of his (each node under his model's root, its place, turn and size, the root's own among them) must be
// the same in every frame as in the read left alone; the view must look up, down and to the side, within its limits,
// held softly at them (no swing back as the mouse pushes on), and settle back when the mouse is left alone. Its canary
// lets the mouse reach his body as it did before (`studyPlant.lookTurnsBody`, the free look off), which must be found.
import { middleOf } from './lab';
import type { Lab, Pictured } from './lab';
import { Node, Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { goTo } from '../../../src/game/village';
import { leaveStudy, studyPlant, studying } from '../../../src/game/study';
import { readAtBook } from './insightsWalk';
import { dropReaders, readerOf, sourcePlant, standWorld } from '../../../src/game/studyBooks';
import type { Source } from '../../../src/game/studyBooks';
import { intoView } from './insightsEyes';
import { WORLD_LAYER } from '../../../src/core/layers';
import { builtRoom } from './roomFrame';

/** the most frames a read is followed (its walk, take, read and put-back) */
const MOST = 60 * 60;
/** the frames the click is given to take the pointer */
const LOCK_FRAMES = 30;
/** the seed every read starts from */
const SEED = 964;
/** the frames he stands still at the start before a read, for what his pose carries from the last to settle (each
 *  read put back to the start again after them) */
const SETTLE = 360;
/** the most frames Hollis is waited for to sit back down at his table */
const HOLLIS_SEATED = 6000;
/** the hand's move a frame thrown hard (css px: a fast flick, under the browser's jump the game drops) */
const HARD = 45;
/** the mouse's round, in frames from the take: each way thrown hard for a stretch, round in circles, then left alone
 *  long enough to settle */
const ROUND = [
  { way: 'right', frames: 60 }, { way: 'left', frames: 60 }, { way: 'up', frames: 60 }, { way: 'down', frames: 60 },
  { way: 'round', frames: 90 }, { way: 'still', frames: 210 },
] as const;
/** a circle's frames, thrown round */
const CIRCLE = 14;
/** how far the bones may differ between two reads and still be the same (m, or a quaternion's parts) */
const SAME = 1e-6;
/** the least the view must look each way through the read (rad from where the read's own look has it) */
const LOOKS_LEAST = { up: 0.6, down: 0.4, side: 0.4 };
/** the most it may look to the side (rad: about 37 degrees, the soft limit's own reach) */
const SIDE_MOST = 0.65;
/** what's left of the look after the mouse is left alone, as a share of the most it had (rad) */
const SETTLED_MOST = 0.08;
/** the body's picture: how far over his hips it's aimed and from how far (m), his head and feet in it */
const BODY_SHOT = { up: 0.15, distance: 3.6 };
/** the canary's problem */
const CANARY_PROBLEM = 'the mouse moved his body';

type Way = (typeof ROUND)[number]['way'];

/** One frame of a read: every bone's numbers, the view's free look as shown, the camera's turn, the mouse's way. */
interface Frame { bones: number[]; free: { yaw: number; pitch: number }; q: Quat; way: Way | 'walk'; book: number }

/** Where a read starts from: the game's time, his place, his facing, and the camera rig put back. */
interface Start {
  time: number; at: Vec3; facing: number; camera: () => void; bones: number[];
  /** the book the first read took, given to every read after it (`sourcePlant.first`): picked afresh, each took
   *  another */
  book: Source | null;
  /** his own numbers and switches (his gait's phase among them: carried from the last read's walk, the next one set off
   *  on another foot) */
  own: [string, Own][];
}

/** The moments each read pictures (frames from the take, each the end of a stretch of the round). */
const MOMENTS: readonly { way: Way; label: string }[] = [
  { way: 'up', label: 'looking up' }, { way: 'down', label: 'looking down' }, { way: 'right', label: 'looking right' },
];

/** The frame from the take that ends the round's stretch `way` in its first lap. */
function endOf(way: Way): number {
  // (in the round's first lap, as he takes the book up: where the mouse turned him the most when it reached his body)
  let frame = 0;
  for (const stretch of ROUND) {
    frame += stretch.frames;
    if (stretch.way === way) return frame - 1;
  }
  return frame - 1;
}

/** The round's stretch at `frame` from the take, and the move it sends (css px). */
function moveAt(frame: number): { way: Way; dx: number; dy: number } {
  const lap = ROUND.reduce((sum, stretch) => sum + stretch.frames, 0);
  let left = frame % lap;
  for (const stretch of ROUND) {
    if (left < stretch.frames) return { way: stretch.way, ...moveOf(stretch.way, left) };
    left -= stretch.frames;
  }
  return { way: 'still', dx: 0, dy: 0 };
}

/** The move a frame of stretch `way` sends, `frame` into it (css px; down and right positive, as the browser's). */
function moveOf(way: Way, frame: number): { dx: number; dy: number } {
  const turn = (frame / CIRCLE) * Math.PI * 2;
  switch (way) {
    case 'right': return { dx: HARD, dy: 0 };
    case 'left': return { dx: -HARD, dy: 0 };
    case 'up': return { dx: 0, dy: -HARD };
    case 'down': return { dx: 0, dy: HARD };
    case 'round': return { dx: HARD * Math.cos(turn), dy: HARD * Math.sin(turn) };
    default: return { dx: 0, dy: 0 };
  }
}

/** A move of the mouse under the lock, as the browser sends it to the page. */
function moveBy(dx: number, dy: number): void {
  window.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy, bubbles: true }));
}

/** The pointer locked for mouse look, as the player's click takes it. */
async function takeLock(lab: Lab): Promise<void> {
  lab.pointerLock(true);
  const canvas = G.renderer.domElement;
  if (document.pointerLockElement !== canvas) await lab.click(middleOf(canvas));
  await lab.until(() => document.pointerLockElement === canvas, LOCK_FRAMES, 'the click never took the pointer');
}

/** the numbers a bone gives (its place, turn and size) */
const PER_BONE = 10;

/** Every bone of his model as numbers: each node under its root (the root too), its place, turn and size. */
function bonesOf(): number[] {
  const numbers: number[] = [];
  G.player.model.root.traverse((node: Node) => {
    const { position: at, quaternion: q, scale } = node;
    numbers.push(at.x, at.y, at.z, q.x, q.y, q.z, q.w, scale.x, scale.y, scale.z);
  });
  return numbers;
}

/** His model's bones put as `numbers` has them (`bonesOf`'s): what a read leaves in a bone no pose sets again (his
 *  eyes turned down to the page stay so once he's done) is the start's again. */
function setBones(numbers: number[]): void {
  let i = 0;
  G.player.model.root.traverse((node: Node) => {
    node.position.set(numbers[i], numbers[i + 1], numbers[i + 2]);
    node.quaternion.set(numbers[i + 3], numbers[i + 4], numbers[i + 5], numbers[i + 6]);
    node.scale.set(numbers[i + 7], numbers[i + 8], numbers[i + 9]);
    i += PER_BONE;
  });
}

/** The name of his model's `index`th node (in `bonesOf`'s order), or its place in the list where it has none. */
function boneName(index: number): string {
  let seen = 0, name = '';
  G.player.model.root.traverse((node: Node) => {
    if (seen++ === index) name = node.name || `node ${index}`;
  });
  return name || `node ${index}`;
}

/** How far two frames' bones are apart (the most of any one number) and the bone it is, Infinity if their counts
 *  differ. */
function apart(a: number[], b: number[]): { by: number; bone: number } {
  if (a.length !== b.length) return { by: Infinity, bone: -1 };
  let most = 0, bone = -1;
  for (let at = 0; at < a.length; at += PER_BONE) {
    const by = boneApart(a, b, at);
    if (by > most) [most, bone] = [by, at / PER_BONE];
  }
  return { by: most, bone };
}

/** How far one bone (its numbers from `at`) is apart in two frames: the most of any of its numbers, its turn's
 *  quaternion read either way round (a turn and its opposite quaternion are one turn: a facing a whole turn round,
 *  or near a half turn, gives the other). */
function boneApart(a: number[], b: number[], at: number): number {
  let most = 0, same = 0, opposite = 0;
  for (let i = at; i < at + PER_BONE; i++) {
    const turn = i - at >= 3 && i - at < 7;
    if (!turn) most = Math.max(most, Math.abs(a[i] - b[i]));
    else {
      same = Math.max(same, Math.abs(a[i] - b[i]));
      opposite = Math.max(opposite, Math.abs(a[i] + b[i]));
    }
  }
  return Math.max(most, Math.min(same, opposite));
}

/** A value of the hero's own a read is put back to: a number, a switch or a vector (a copy). */
type Own = number | boolean | Vec3;

/** The hero's own numbers, switches and vectors, by name (the vectors copied). */
function ownOf(): [string, Own][] {
  const own: [string, Own][] = [];
  for (const [key, value] of Object.entries(G.player)) {
    if (typeof value === 'number' || typeof value === 'boolean') own.push([key, value]);
    else if (value instanceof Vec3) own.push([key, value.clone()]);
  }
  return own;
}

/** The hero's own values put back as `own` has them. */
function setOwn(own: [string, Own][]): void {
  const hero = G.player as unknown as Record<string, Own>;
  for (const [key, value] of own) {
    if (value instanceof Vec3) (hero[key] as Vec3).copy(value);
    else hero[key] = value;
  }
}

/** Where the reads start: as the game stands now. */
function startHere(): Start {
  const p = G.player;
  return {
    time: G.time, at: p.pos.clone(), facing: p.facing, camera: renderer.saveCamera(), bones: bonesOf(), book: null,
    own: ownOf(),
  };
}

/** The game put back to `start`: its time, his place and facing, still, his pose afresh, the camera, the seed. */
function startAgain(start: Start): void {
  const p = G.player;
  G.time = start.time;
  setOwn(start.own);
  p.place(start.at, start.facing);
  setBones(start.bones);
  start.camera();
  // (his reader made afresh from the seed: kept, its rounds' own random numbers ran on from the last read, and each
  // read held its beats another while; made at once, before anything else draws a random number)
  dropReaders();
  window.__labSeed(SEED);
  readerOf(p);
}

/** One read from `start`, with the mouse's round (`mouse`) or left alone, a frame recorded each step; with
 *  `pictures`, its moments pictured under `name` (the body from his left, and with the mouse, through the eyes). */
async function readFrom(lab: Lab, start: Start, begin: () => boolean, mouse: boolean, problems: string[],
  pictures: { name: string; taken: Pictured[]; eyes: boolean } | null): Promise<Frame[]> {
  startAgain(start);
  await lab.step(SETTLE);
  startAgain(start);
  const frames: Frame[] = [];
  if (start.book) sourcePlant.first = { ...start.book };
  if (!begin()) {
    problems.push('no study began with a shelf\'s book');
    return frames;
  }
  start.book ??= { ...studying()!.src };
  let took = -1;
  for (let f = 0; f < MOST && studying() && studying()!.done < 1; f++) {
    const s = studying()!;
    if (s.phase === 'walk' && !G.player.walkTo) {
      const at = standWorld(s.src);
      goTo(at.x, at.z);
    }
    readAtBook();
    if (s.phase !== 'walk' && took < 0) took = f;
    const move = took < 0 ? null : moveAt(f - took);
    if (mouse && move && (move.dx || move.dy)) moveBy(move.dx, move.dy);
    await lab.step(1);
    frames.push({
      bones: bonesOf(), free: renderer.freeLookShown(), q: G.camera.quaternion.clone(), way: move?.way ?? 'walk',
      book: s.src.id,
    });
    if (pictures && took >= 0) pictureAt(lab, f - took, pictures);
  }
  if (studying() && studying()!.done < 1) problems.push('the book was never put back');
  leaveStudy();
  await lab.step(30);
  return frames;
}

/** The moments of `MOMENTS` that end at `frame` from the take, pictured. */
function pictureAt(lab: Lab, frame: number, pictures: { name: string; taken: Pictured[]; eyes: boolean }): void {
  for (const moment of MOMENTS) {
    if (endOf(moment.way) !== frame) continue;
    const chest = G.player.model.joints!.hips.getWorldPosition(new Vec3()).add(new Vec3(0, BODY_SHOT.up, 0));
    const label = `${pictures.name}-${moment.way}`;
    pictures.taken.push(wholeBody(() => lab.picture(`${label}-body`, ['left'], [`${pictures.name}: his body from `
      + `his left, the mouse ${moment.label}`], { at: chest, distance: BODY_SHOT.distance })));
    // (pictured as drawn, no frame run: `lab.screen` settles the page with a frame of the game's, and the read after it
    // was another)
    if (pictures.eyes) {
      const notes = [`${pictures.name}: through the eyes, ${moment.label}`];
      pictures.taken.push(lab.picture(`${label}-eyes`, ['eyes'], notes));
    }
  }
}

/** `picture` taken with his whole body shown: through the eyes his body is on a hidden layer (`entities/viewModel.ts`),
 *  its arms alone drawn. Each node's layers are put back after. */
function wholeBody(picture: () => Pictured): Pictured {
  const hidden: Node[] = [];
  G.player.model.root.traverse((node: Node) => {
    if (node.layers.mask !== 1 << WORLD_LAYER) {
      hidden.push(node);
    }
  });
  const masks = hidden.map((node) => node.layers.mask);
  for (const node of hidden) node.layers.set(WORLD_LAYER);
  try {
    return picture();
  } finally {
    hidden.forEach((node, i) => { node.layers.mask = masks[i]; });
  }
}

/** The first frame two reads' bones differ, and by how much, or null where they agree throughout. */
function firstApart(a: Frame[], b: Frame[]): { frame: number; by: number; way: string } | null {
  const both = Math.min(a.length, b.length);
  for (let f = 0; f < both; f++) {
    const { by, bone } = apart(a[f].bones, b[f].bones);
    // (the book read: on its last frame the next is picked, by the reads' own random numbers)
    if (f === 0 && a[f].book !== b[f].book) return { frame: f, by, way: `book ${a[f].book} against ${b[f].book}` };
    if (by > SAME) return { frame: f, by, way: `${b[f].way}, ${bone < 0 ? 'other bones' : boneName(bone)}` };
  }
  if (a.length !== b.length) return { frame: both, by: Infinity, way: `${a.length} frames against ${b.length}` };
  return null;
}

/** A line saying how `b` stood against `a`, its problem (under `name`) where they differ. */
function sameBones(name: string, a: Frame[], b: Frame[], problems: string[], problem: string): string {
  const off = firstApart(a, b);
  if (!off) return `${name}: every bone the same in all ${b.length} frames`;
  const most = mostApart(a, b);
  const walked = (frames: Frame[]): number => frames.filter((frame) => frame.way === 'walk').length;
  const lengths = `walks of ${walked(a)} and ${walked(b)} frames, reads of ${a.length} and ${b.length}`;
  problems.push(`${name}: ${problem}, first at frame ${off.frame} (${off.way}), by ${off.by.toExponential(2)}`);
  return `${name}: bones apart from frame ${off.frame} (${off.way}), by ${off.by.toExponential(2)}; at most `
    + `${most.by.toExponential(2)} at frame ${most.frame} (${most.way}), ${most.frames} frames apart (${lengths})`;
}

/** The frame two reads' bones are furthest apart, by how much and in which bone, and how many frames are apart. */
function mostApart(a: Frame[], b: Frame[]): { frame: number; by: number; way: string; frames: number } {
  const most = { frame: -1, by: 0, way: '', frames: 0 };
  for (let f = 0; f < Math.min(a.length, b.length); f++) {
    const { by, bone } = apart(a[f].bones, b[f].bones);
    if (by > SAME) most.frames++;
    if (by <= most.by) continue;
    Object.assign(most, { frame: f, by, way: `${b[f].way}, ${bone < 0 ? 'other bones' : boneName(bone)}` });
  }
  return most;
}

/** How the free look went through a read with the mouse: how far each way, its swings back while pushed on, and
 *  what was left after the mouse was left alone. */
function judgeLook(frames: Frame[], lines: string[], problems: string[]): void {
  let up = 0, down = 0, side = 0, backs = 0, settled = 0;
  for (let f = 1; f < frames.length; f++) {
    const { free, way } = frames[f];
    up = Math.max(up, -free.pitch);
    down = Math.max(down, free.pitch);
    side = Math.max(side, Math.abs(free.yaw));
    const pushed = way === 'right' || way === 'left' ? 'yaw' : way === 'up' || way === 'down' ? 'pitch' : null;
    const was = frames[f - 1];
    // (his eyes let go as he's done with the book: the look is over, whichever way it was being pushed)
    const letGo = free.yaw === 0 && free.pitch === 0;
    if (pushed && was.way === way && !letGo) {
      const want = way === 'right' || way === 'down' ? 1 : -1;
      const moved = free[pushed] - was.free[pushed];
      const sign = pushed === 'yaw' ? -want : want;
      if (moved * sign < -1e-9) backs++;
    }
    if (way === 'still' && frames[f + 1]?.way !== 'still') {
      settled = Math.max(settled, Math.hypot(free.yaw, free.pitch));
    }
  }
  const deg = (rad: number): string => `${rad.toFixed(2)} rad (${((rad * 180) / Math.PI).toFixed(0)} deg)`;
  lines.push(`the free look: up ${deg(up)}, down ${deg(down)}, to the side ${deg(side)}, ${backs} frames swung back `
    + `as the mouse pushed on, ${deg(settled)} left after the mouse was left alone`);
  if (up < LOOKS_LEAST.up) problems.push(`the view looked up ${deg(up)} at most, not ${deg(LOOKS_LEAST.up)}`);
  if (down < LOOKS_LEAST.down) problems.push(`the view looked down ${deg(down)} at most, not ${deg(LOOKS_LEAST.down)}`);
  if (side < LOOKS_LEAST.side) {
    problems.push(`the view looked aside ${deg(side)} at most, not ${deg(LOOKS_LEAST.side)}`);
  }
  if (side > SIDE_MOST) problems.push(`the view looked aside ${deg(side)}, past ${deg(SIDE_MOST)}`);
  if (backs) problems.push(`the view swung back ${backs} frames as the mouse pushed on at its limit (a hard stop)`);
  if (settled > SETTLED_MOST) problems.push(`the view kept ${deg(settled)} of its look once left alone`);
}

/** How far the view looked otherwise than in the read left alone (rad, the most), for a line. */
function viewApart(a: Frame[], b: Frame[]): number {
  let most = 0;
  for (let f = 0; f < Math.min(a.length, b.length); f++) most = Math.max(most, a[f].q.angleTo(b[f].q));
  return most;
}

/** `--look`: a shelf book's read played left alone, again as its control, and with the mouse thrown every way, his
 *  bones held to the same in every frame; the view's free look judged; with the canary, the mouse let reach his body
 *  as before, which must be found. Pictures: his body from his left as the mouse looks up, down and to the right,
 *  left alone (`look-alone-*`), with the mouse (`look-mouse-*`, and through the eyes) and the canary's
 *  (`look-before-*`). */
export async function lookRoundWhileReading(lab: Lab, begin: () => boolean, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured[]> {
  // (Hollis at his table and held there: his rounds go on between the reads, and a hero's walk keeps off him, so
  // with him about each read walked another way and took another time over its beats)
  const rounds = builtRoom('library').rounds?.();
  if (rounds) {
    await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_SEATED, 'Hollis never sat back down');
    rounds.hold = true;
  }
  try {
    return await readsCompared(lab, begin, lines, problems, canary);
  } finally {
    if (rounds) rounds.hold = false;
  }
}

/** `lookRoundWhileReading`'s reads, Hollis held at his table. */
async function readsCompared(lab: Lab, begin: () => boolean, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured[]> {
  await intoView(lab, 'first');
  await takeLock(lab);
  const start = startHere();
  const taken: Pictured[] = [];
  // (a first read thrown away: what a read leaves in him that no start puts back, read in the first frame of the
  // next, 5e-5 in his right elbow, is then the same before every read compared)
  await readFrom(lab, start, begin, false, problems, null);
  const alone = await readFrom(lab, start, begin, false, problems, { name: 'look-alone', taken, eyes: false });
  const control = await readFrom(lab, start, begin, false, problems, null);
  const steady = sameBones('left alone twice', alone, control, problems, 'the start isn\'t the same');
  lines.push(steady);
  if (firstApart(alone, control)) return taken;
  const mouse = await readFrom(lab, start, begin, true, problems, { name: 'look-mouse', taken, eyes: true });
  lines.push(sameBones('with the mouse', alone, mouse, problems, CANARY_PROBLEM));
  lines.push(`  the view looked up to ${viewApart(alone, mouse).toFixed(2)} rad otherwise than left alone`);
  judgeLook(mouse, lines, problems);
  if (canary) {
    studyPlant.lookTurnsBody = true;
    renderer.lookFreeWhileHeld(false);
    const planted: string[] = [];
    try {
      const before = await readFrom(lab, start, begin, true, planted, { name: 'look-before', taken, eyes: false });
      lines.push(sameBones('canary (the mouse reaching his body)', alone, before, planted, CANARY_PROBLEM));
    } finally {
      studyPlant.lookTurnsBody = false;
      renderer.lookFreeWhileHeld(true);
    }
    const caught = planted.some((problem) => problem.includes(CANARY_PROBLEM));
    lines.push(`  canary: ${caught ? 'caught' : 'MISSED'}`);
    if (!caught) problems.push('canary missed: the mouse reaching his body read as the same');
  }
  start.camera();
  lab.pointerLock(false);
  await intoView(lab, 'third');
  return taken;
}
