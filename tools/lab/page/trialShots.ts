// `lab trialshots`: the short cutscenes of the way to the Trial and back (`src/game/trialRise.ts`; Kenneth's round 18:
// "The camera angle at which you watch the charecter go up into the air, and spawn out of the rock could be definelty
// improved... Its too zommed in, cant quite see the full pictue, its like a cutseen right of sorts"). Begin is pressed
// at the chamber's stone as a player presses it, with motion (the lab's page asks for less), and the way there is read
// frame by frame till he's in the Deep; then the Deep's way back is used and the way back read till he's in the
// chamber and the views have the camera again. On every frame of a shot, his chest and the stone must stand in the
// frame clear of its edges (`EDGE`) and the camera wide of him (`WIDE`); at the strip's moments he must show (the frame
// with him hidden differs from the frame as played: nothing between the camera and him). Given back, the camera must
// glide into his own view, never jump (`JUMP` a frame). Then both again, skipped by Space part way: the rise goes
// straight to the dark, the throw straight to his own view, gliding. Run it for each hero (`--class`) and both
// screens (`--screens 1920x1080@1,844x390@3`). Its canary puts the old shots back (close beside him, cut back to the
// views at the end), and the camera must be read too close and the end a jump.
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { stand, useByE } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { drawFrame, pixelLight, type Canvas } from './light';
import { intoChamber } from './trialTunnel';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import * as rise from '../../../src/game/trialRise';
import { DRAWN, RISE, THROWN, wayStep } from '../../../src/game/trialRise';
import { STONE } from '../../../src/data/houses/trials';
import { groundHeight } from '../../../src/world/ground';
import { TRIAL } from '../../../src/game/trialState';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';
import { cameraStaged } from '../../../src/core/renderer';

/** The old shots put back, or the shots as they are: where the tree has the canary (an A/B's commit before may not). */
function holdOldShots(on: boolean): void {
  const hold = (rise as { holdOldShots?: (on: boolean) => void }).holdOldShots;
  hold?.(on);
}

/** His chest now (m), read off him as `trialRise.ts` lifts, carries and shrinks him: read here, an A/B's commit
 *  before reads it alike. */
function chestNow(): Vec3 {
  const p = G.player;
  return new Vec3(p.pos.x + p.drift.x, groundHeight(p.pos.x, p.pos.z) + p.lift + RISE.chest * (1 - p.shrink),
    p.pos.z + p.drift.z);
}

/** The stone's middle as it floats (m). */
const stoneMiddle = (): Vec3 => new Vec3(STONE.x, STONE.float, STONE.z);

/** `lab trialshots`' options. */
export interface TrialShotsOptions { canary: boolean }

/** how far in from the frame's edges his chest and the stone must stand (a share of the half frame: 1 the edge) */
const EDGE = 0.9;
/** how far off his chest the camera must stand through a shot (m): the old shot stood 5 to 6.5 m off */
const WIDE = 7.5;
/** the most the camera may move in a frame as the views take it back (m) */
const JUMP = 1;
/** frames read after the way is done, the views gliding in */
const GLIDE_FRAMES = 90;
/** the share of the frame (sampled) that must change as he's shown, at a strip's moment */
const HERO_SHARE = 0.0004;
/** a pixel's change in light counted as his */
const HERO_CHANGE = 0.003;
/** every how many pixels the frame is sampled across and down */
const SAMPLE = 2;
/** the most frames the trial may take to ready (the Deep built, its pipelines made) and the ways to run */
const READY_FRAMES = 2400;
const WAY_FRAMES = 12 * 60;
/** the moments of the way there pictured (seconds since it began: rising, then drawn into the stone) */
const THERE_AT = [0.3, 1.4, 2.6, RISE.for + DRAWN.for * 0.5];
/** the moments of the way back pictured (shares of his throw: before the first he's in the stone's black hole) */
const BACK_AT = [0.5, 0.75, 0.95];
/** where in a shot the skip is pressed (a share of the rise, of the throw) */
const SKIP_AT = 0.3;

/** What the shots were seen to do. */
interface Seen { lines: string[]; problems: string[]; moments: Pictured[] }

/** What a way's frames read: how many were of a shot, the worst framing, the nearest the camera came, how far it
 *  moved in a frame at most once given back, and the moments' hero shares. */
interface Read {
  shot: number; worst: number; worstAt: string; nearest: number; jump: number; shares: number[];
  /** where the camera stood on the last frame of a shot, and the frames read since (the views have it then) */
  lastShot: Vec3 | null; since: number;
}

/** Each frame the hero is kept whole. */
const kept = (): { keys: string[] } => {
  G.player.life = G.player.stats.maxLife;
  return { keys: [] };
};

/** How far out toward the frame's edge `p` stands (the larger of its two, 1 the edge; past 1 cut off, behind the
 *  camera Infinity). */
function edgeOf(p: Vec3): number {
  const at = p.clone().project(G.camera);
  return at.z > 1 || at.z < -1 ? Infinity : Math.max(Math.abs(at.x), Math.abs(at.y));
}

/** The share of two frames of one size (sampled) that differ in light past `HERO_CHANGE`. */
function changed(one: Canvas, other: Canvas): number {
  let count = 0, read = 0;
  for (let y = 0; y < one.height; y += SAMPLE) {
    for (let x = 0; x < one.width; x += SAMPLE) {
      read++;
      const at = (y * one.width + x) * 4;
      if (Math.abs(pixelLight(one, at) - pixelLight(other, at)) > HERO_CHANGE) count++;
    }
  }
  return count / read;
}

/** How much of the frame he is: drawn with him and without. */
function heroShare(lab: Lab): number {
  const hero = G.player.model.root;
  drawFrame(lab);
  const withHim = drawFrame(lab);
  hero.visible = false;
  try {
    drawFrame(lab);
    return changed(withHim, drawFrame(lab));
  } finally {
    hero.visible = true;
  }
}

/** A new read. */
const fresh = (): Read => ({
  shot: 0, worst: 0, worstAt: '', nearest: Infinity, jump: 0, shares: [], lastShot: null, since: 0,
});

/** One frame of a way read: on a shot, his chest and the stone in the frame and the camera wide of him. */
function readFrame(read: Read): void {
  const step = wayStep();
  if (!step || !cameraStaged() || !['rising', 'drawn', 'thrown'].includes(step.kind)) {
    movedSinceShot(read);
    return;
  }
  read.shot++;
  read.lastShot = G.camera.position.clone();
  read.since = 0;
  const chest = chestNow();
  for (const [what, p] of [['his chest', chest], ['the stone', stoneMiddle()]] as const) {
    const edge = edgeOf(p);
    if (edge > read.worst) {
      read.worst = edge;
      read.worstAt = `${what}, ${step.kind} ${step.since.toFixed(2)} s`;
    }
  }
  // (drawn in, he's carried into the stone: how far the camera stands from it then)
  if (step.kind !== 'drawn') read.nearest = Math.min(read.nearest, G.camera.position.distanceTo(chest));
}

/** The frames till `done`, each read; at each moment `at` says is due, the frame pictured and his share read. */
async function readWay(lab: Lab, seen: Seen, read: Read, done: () => boolean, label: string,
  due: (() => string | null) | null, skip: (() => boolean) | null): Promise<number> {
  let frames = 0;
  for (; frames < WAY_FRAMES && !done(); frames++) {
    if (skip?.()) await lab.press('Space');
    await lab.step(1, kept);
    readFrame(read);
    const moment = due?.();
    if (moment) {
      read.shares.push(heroShare(lab));
      seen.moments.push(await lab.screen(`${label}-${read.shares.length}`, [moment]));
    }
  }
  return frames;
}

/** Once a shot's over, the camera's move this frame (from the shot's last frame on: the views' first frame may jump). */
function movedSinceShot(read: Read): void {
  if (!read.lastShot || read.since >= GLIDE_FRAMES) return;
  read.since++;
  read.jump = Math.max(read.jump, G.camera.position.distanceTo(read.lastShot));
  read.lastShot = G.camera.position.clone();
}

/** The camera's moves frame by frame once the views have it again: the most in a frame. */
async function glideBack(lab: Lab, read: Read): Promise<void> {
  for (let frame = 0; frame < GLIDE_FRAMES; frame++) {
    await lab.step(1, kept);
    movedSinceShot(read);
  }
}

/** Begin pressed at the stone as a player presses it, and the frames till the way's begun. */
async function begin(lab: Lab, seen: Seen): Promise<boolean> {
  const stone = villageObject('trialStone');
  if (!stone) throw new Error('lab: trialshots: the chamber has no stone');
  await stand(lab, stone.stand, Math.PI);
  await useByE(lab, stone, seen.problems);
  await lab.step(20);
  if (!trialsOpen()) {
    seen.problems.push('E at the stone opened no card');
    return false;
  }
  await lab.clickOn(document.querySelector('#trials .tr-begin')!);
  for (let frame = 0; frame < READY_FRAMES && !wayStep(); frame++) {
    await lab.step(1, kept);
    await new Promise((resolve) => setTimeout(resolve));
  }
  if (!wayStep()) seen.problems.push(`Begin: the way never began (in ${G.arena.room})`);
  return Boolean(wayStep());
}

/** The Deep's way back used, as a player uses it: held till its room is left (the way under way). */
async function leave(lab: Lab, seen: Seen): Promise<boolean> {
  await lab.until(() => TRIAL.on && !wayStep(), READY_FRAMES, 'the trial never came on in the Deep', kept);
  const out = villageObject('trialsDeepOut');
  if (!out) {
    seen.problems.push('the Deep has no way back');
    return false;
  }
  await stand(lab, out.stand, 0);
  seen.problems.push(...await holdThroughDoor(lab, out, [], null));
  return true;
}

/** A way's read in lines, and its rules. */
function judge(seen: Seen, name: string, read: Read, canary: boolean, back: boolean): void {
  seen.lines.push(`${name}: ${read.shot} frames of shots, his chest and the stone out to ${read.worst.toFixed(2)} of `
    + `the half frame (${read.worstAt || 'none'}), the camera ${read.nearest.toFixed(1)} m off him at the nearest`
    + (back ? `, given back moving ${read.jump.toFixed(2)} m a frame at the most` : '')
    + (read.shares.length ? `; he's ${read.shares.map((share) => `${(share * 100).toFixed(2)}%`).join(', ')} of the `
      + 'frame at its moments' : ''));
  if (!read.shot) seen.problems.push(`${name}: no frame of a shot`);
  const tooClose = read.nearest < WIDE, jumped = back && read.jump > JUMP;
  if (canary) {
    if (tooClose || jumped) seen.lines.push(`canary caught (${name}): ${tooClose ? 'too close' : ''} ${jumped ? 'jumped' : ''}`);
    else seen.problems.push(`canary missed (${name}): the old shots read wide and glided back`);
    return;
  }
  if (read.worst > EDGE) seen.problems.push(`${name}: ${read.worstAt} at ${read.worst.toFixed(2)} of the half frame`);
  if (tooClose) seen.problems.push(`${name}: the camera ${read.nearest.toFixed(1)} m off him, under ${WIDE}`);
  if (jumped) seen.problems.push(`${name}: given back, the camera moved ${read.jump.toFixed(2)} m in a frame`);
  const hidden = read.shares.filter((share) => share < HERO_SHARE).length;
  if (hidden) seen.problems.push(`${name}: he showed at ${read.shares.length - hidden} of its ${read.shares.length} moments`);
}

/** The way there, whole: its moments pictured. */
async function there(lab: Lab, seen: Seen, canary: boolean): Promise<void> {
  const read = fresh(), times = [...THERE_AT];
  const due = (): string | null => {
    const step = wayStep();
    const since = step && (step.kind === 'rising' ? step.since : step.kind === 'drawn' ? RISE.for + step.since : null);
    if (since === null || !times.length || since < times[0]) return null;
    return `the way there, ${times.shift()!.toFixed(1)} s in (${step!.kind})`;
  };
  await readWay(lab, seen, read, () => !wayStep() || wayStep()!.kind === 'held', 'shots-there', due, null);
  judge(seen, 'the way there', read, canary, false);
}

/** The way back, whole: its moments pictured, the views' glide in read. */
async function back(lab: Lab, seen: Seen, canary: boolean): Promise<void> {
  const read = fresh(), shares = [...BACK_AT];
  const due = (): string | null => {
    const step = wayStep();
    if (step?.kind !== 'thrown' || !shares.length || step.since < shares[0] * THROWN.for) return null;
    return `the way back, ${Math.round(shares.shift()! * 100)}% of his throw`;
  };
  await readWay(lab, seen, read, () => !wayStep(), 'shots-back', due, null);
  await glideBack(lab, read);
  judge(seen, 'the way back', read, canary, true);
}

/** Both ways again, each skipped by Space part way: the rise must go straight on to the dark, the throw to his own
 *  view, gliding. */
async function skipped(lab: Lab, seen: Seen): Promise<void> {
  if (!await begin(lab, seen)) return;
  let pressed = false;
  const skipRise = (): boolean => {
    const step = wayStep();
    if (pressed || step?.kind !== 'rising' || step.since < SKIP_AT * RISE.for) return false;
    return (pressed = true);
  };
  const read = fresh();
  await readWay(lab, seen, read, () => !wayStep() || wayStep()!.kind !== 'rising', 'skip-there', null, skipRise);
  const after = wayStep()?.kind;
  seen.lines.push(`the rise skipped by Space: on to ${after ?? 'nothing'}`);
  if (after !== 'dark') seen.problems.push(`the rise skipped by Space went on to ${after ?? 'nothing'}, not the dark`);
  if (!await leave(lab, seen)) return;
  pressed = false;
  const skipThrow = (): boolean => {
    const step = wayStep();
    if (pressed || step?.kind !== 'thrown' || step.since < SKIP_AT * THROWN.for) return false;
    return (pressed = true);
  };
  const backRead = fresh();
  await readWay(lab, seen, backRead, () => pressed && !wayStep(), 'skip-back', null, skipThrow);
  if (wayStep()) seen.problems.push(`the throw skipped by Space: still ${wayStep()!.kind}`);
  await glideBack(lab, backRead);
  seen.lines.push(`the throw skipped by Space: done, the camera given back moving ${backRead.jump.toFixed(2)} m a frame `
    + 'at the most');
  if (backRead.jump > JUMP) seen.problems.push(`the throw skipped: the camera moved ${backRead.jump.toFixed(2)} m in a frame`);
}

/** The ways to the Trial and back read as shots, and skipped. */
export async function trialShots(lab: Lab, options: TrialShotsOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const seen: Seen = { lines: [], problems: [], moments: [] };
  await lab.reduceMotion(false);
  holdOldShots(options.canary);
  try {
    await intoChamber(lab);
    if (await begin(lab, seen)) {
      await there(lab, seen, options.canary);
      if (await leave(lab, seen)) await back(lab, seen, options.canary);
    }
    if (!options.canary) await skipped(lab, seen);
  } finally {
    holdOldShots(false);
    await lab.reduceMotion(true);
    await toVillage(lab);
  }
  return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
}
