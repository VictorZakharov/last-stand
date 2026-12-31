// `lab trialshots`: the short cutscenes of the way to the Trial and back (`src/game/trialRise.ts`; Kenneth's round 18:
// "The camera angle at which you watch the charecter go up into the air, and spawn out of the rock could be definelty
// improved... Its too zommed in, cant quite see the full pictue, its like a cutseen right of sorts"). Begin is pressed
// at the chamber's stone as a player presses it, with motion (the lab's page asks for less), and the way there is read
// frame by frame till he's in the Deep; then the Deep's way back is used and the way back read till he's in the
// chamber and the views have the camera again. On every frame of a shot, his chest and the stone must stand in the
// frame clear of its edges (`EDGE`) and the camera wide of him (`WIDE`); at the strip's moments he must show (the frame
// with him hidden differs from the frame as played: nothing between the camera and him). Given back, the camera must
// glide into his own view, never jump (`JUMP` a frame). Then both again, skipped by E held part way: the rise goes
// straight to the dark, the throw straight to his own view, gliding. Run it for each hero (`--class`) and both
// screens (`--screens 1920x1080@1,844x390@3`). Its canary puts the old shots back (close beside him, cut back to the
// views at the end), and the camera must be read too close and the end a jump. Round 19's return: lit on the stone
// whole, it must crack (`crackedNow` to its full), burst once (`EMERGE_HOLD.bursts`), he must land on a knee and a
// fist (`Player.land` to 1, held on the floor) and stand again by the end, and the light held on him must swell up
// and down once (`heldLight`: no more than two turns, never a flash), pictured cracking, bursting and landed; its
// canary leaves the burst out (`EMERGE_HOLD.plain`), which must read no crack, no burst and no landing. Round 24
// (Kenneth: "When you get in and out of the magical rock, the rocks around it start spinning wayy too quickly"):
// every frame of both ways, the stone's shards' orbits and spins and its black hole's turns are held to the one cap
// on its turns and to a smooth ease (`stoneTurns.ts`); `--turns` reads that alone (no pictures, no skip), and
// `--turns --canary` plays the turns as they were (`STONE_TURN_OLD`), which must read over the cap.
import { holdToSkip } from './sceneSkip';
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { letBrowserGo, untilOnBrowserTime } from './browserTurns';
import { Vec3 } from './sceneApi.ts';
import { stand, useByE } from './houses';
import { holdThroughDoor } from './housesDoor';
import { toVillage } from './village';
import { drawFrame, pixelLight, type Canvas } from './light';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import * as rise from '../../../src/game/trialRise';
import { DRAWN, EMERGE, RISE, THROWN, wayStep } from '../../../src/game/trialRise';
import { crackedNow } from '../../../src/world/trials/stone';
import { STONE } from '../../../src/data/houses/trials';
import { groundHeight } from '../../../src/world/ground';
import { TRIAL } from '../../../src/game/trialState';
import { trialsOpen } from '../../../src/ui/screens/trials/trials';
import { cameraStaged, frameDarkened } from '../../../src/core/renderer';

/** a frame this dark is black: a cut under it is unseen (the glide back's dip, round 28) */
const BLACK = 0.99;
import * as stone from '../../../src/world/trials/stone';
import { readStoneTurns, stoneTurns, turnSaid, turnsLost, turnsWrong, type StoneTurns } from './stoneTurns';
import { builtRoom } from './roomFrame';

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
export interface TrialShotsOptions {
  film: boolean;
  canary: boolean;
  /** the stone's turns alone read through both ways (no pictures, no skip); with `canary`, its old turns played */
  turns: boolean;
}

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
/** the return's moments pictured: the stone cracking (a share of it), bursting (a share of his throw), him landed (s
 *  into his landing) */
const EMERGE_AT = { cracking: 0.85, burst: 0.06, landed: 0.3 };
/** how far the stone must have cracked before it bursts (its last frame's share of it) */
const CRACKED = 0.95;
/** the most turns the light held on him may take over the return (up, then down: one swell) */
const LIGHT_TURNS = 2;
/** where in a shot the skip is pressed (a share of the rise, of the throw) */
const SKIP_AT = 0.3;

/** What the shots were seen to do. */
export interface Seen { lines: string[]; problems: string[]; moments: Pictured[] }

/** What a way's frames read: how many were of a shot, the worst framing, the nearest the camera came, how far it
 *  moved in a frame at most once given back, and the moments' hero shares. */
interface Read {
  shot: number; worst: number; worstAt: string; nearest: number; jump: number; shares: number[];
  /** where the camera stood on the last frame of a shot, and the frames read since (the views have it then) */
  lastShot: Vec3 | null; since: number;
  /** whether the last frame read was black (a move into or out of a black frame is a cut under it, unseen) */
  lastBlack: boolean;
  /** the stone's turns over the way's frames */
  turns: StoneTurns;
}

/** Each frame the hero is kept whole. */
export const kept = (): { keys: string[] } => {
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
  shot: 0, worst: 0, worstAt: '', nearest: Infinity, jump: 0, shares: [], lastShot: null, since: 0, lastBlack: false,
  turns: stoneTurns(),
});

/** the way's steps the stone turns in before him: rising and drawn in, cracking, throwing him out, and his landing */
const STONE_STEPS = ['rising', 'drawn', 'cracking', 'thrown', 'landed'];

/** The stone's turns this frame, on a step it turns in before him. */
function readTurns(read: Read): void {
  const step = wayStep();
  if (step && STONE_STEPS.includes(step.kind)) readStoneTurns(read.turns, `${step.kind} ${step.since.toFixed(2)} s`);
}

/** The stone's turns over a way said, and held to its cap (or, the canary's, caught over it). */
function judgeTurns(seen: Seen, way: string, read: Read, canary: boolean): void {
  for (const turn of read.turns.reads.values()) seen.lines.push(turnSaid(way, turn));
  const wrong = turnsWrong(way, read.turns, stone.STONE_TURN?.most ?? 0);
  if (!canary) {
    seen.problems.push(...wrong);
    return;
  }
  if (wrong.length) seen.lines.push(`canary caught (${way}): the old turns read over the cap`);
  else seen.problems.push(`canary missed (${way}): the old turns read within the cap`);
}

/** One frame of a way read: on a shot, his chest and the stone in the frame and the camera wide of him. */
function readFrame(read: Read): void {
  const step = wayStep();
  if (!step || !cameraStaged() || !['rising', 'drawn', 'cracking', 'thrown', 'landed'].includes(step.kind)) {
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
  if (step.kind !== 'drawn' && step.kind !== 'cracking')
    read.nearest = Math.min(read.nearest, G.camera.position.distanceTo(chest));
}

/** The frames till `done`, each read; at each moment `at` says is due, the frame pictured and his share read. */
async function readWay(lab: Lab, seen: Seen, read: Read, done: () => boolean, label: string,
  due: (() => string | null) | null, skip: (() => boolean) | null): Promise<number> {
  let frames = 0;
  for (; frames < WAY_FRAMES && !done(); frames++) {
    if (skip?.()) await holdToSkip(lab, () => !!wayStep() && !done(), kept);
    await lab.step(1, kept);
    // (the Deep readied under the dark, on the browser's time: the way holds dark till it's done)
    await letBrowserGo();
    readFrame(read);
    readTurns(read);
    const moment = due?.();
    if (moment) {
      // (in the stone as it cracks and bursts he's unseen, as he should be: the stone's moments read no share)
      if (!moment.includes('the stone')) read.shares.push(heroShare(lab));
      seen.moments.push(await lab.screen(`${label}-${seen.moments.length + 1}`, [moment]));
      turnsLost(read.turns);
    }
  }
  return frames;
}

/** Once a shot's over, the camera's move this frame (from the shot's last
 * frame on: the views' first frame may jump). */
function movedSinceShot(read: Read): void {
  if (!read.lastShot || read.since >= GLIDE_FRAMES) return;
  read.since++;
  const black = frameDarkened() >= BLACK;
  if (!black && !read.lastBlack) read.jump = Math.max(read.jump, G.camera.position.distanceTo(read.lastShot));
  read.lastBlack = black;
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
export async function begin(lab: Lab, seen: Seen): Promise<boolean> {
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
export async function leave(lab: Lab, seen: Seen): Promise<boolean> {
  await untilOnBrowserTime(lab, () => TRIAL.on && !wayStep(), READY_FRAMES, 'the trial never came on in the Deep',
    kept);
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
    if (tooClose || jumped)
      seen.lines.push(`canary caught (${name}): ${tooClose ? 'too close' : ''} ${jumped ? 'jumped' : ''}`);
    else seen.problems.push(`canary missed (${name}): the old shots read wide and glided back`);
    return;
  }
  if (read.worst > EDGE) seen.problems.push(`${name}: ${read.worstAt} at ${read.worst.toFixed(2)} of the half frame`);
  if (tooClose) seen.problems.push(`${name}: the camera ${read.nearest.toFixed(1)} m off him, under ${WIDE}`);
  if (jumped) seen.problems.push(`${name}: given back, the camera moved ${read.jump.toFixed(2)} m in a frame`);
  const hidden = read.shares.filter(share => share < HERO_SHARE).length;
  if (hidden)
    seen.problems.push(`${name}: he showed at ${read.shares.length - hidden} of its ${read.shares.length} moments`);
}

/** The way there, whole: its moments pictured. */
async function there(lab: Lab, seen: Seen, canary: boolean, turnsAlone: boolean): Promise<void> {
  const read = fresh(), times = turnsAlone ? [] : [...THERE_AT];
  const due = (): string | null => {
    const step = wayStep();
    const since = step && (step.kind === 'rising' ? step.since : step.kind === 'drawn' ? RISE.for + step.since : null);
    if (since === null || !times.length || since < times[0]) return null;
    return `the way there, ${times.shift()!.toFixed(1)} s in (${step!.kind})`;
  };
  await readWay(lab, seen, read, () => !wayStep() || wayStep()!.kind === 'held', 'shots-there', due, null);
  judgeTurns(seen, 'the way there', read, turnsAlone && canary);
  if (!turnsAlone) judge(seen, 'the way there', read, canary, false);
}

/** What the return out of the stone was seen to do: its crack at the most, its bursts, his landing at the most and
 *  as it ended, how high over the floor his feet were landed, and the turns of the light held on him. */
interface Emerge { crack: number; bursts: number; land: number; landEnd: number; landedHigh: number; turns: number;
  light: number; rising: boolean | null; peak: number }

/** The return's frame read. */
function readEmerge(e: Emerge): void {
  const step = wayStep(), p = G.player;
  e.crack = Math.max(e.crack, crackedNow());
  e.land = Math.max(e.land, p.land);
  if (step) e.landEnd = p.land;
  if (step?.kind === 'landed' && p.land > 0.99) e.landedHigh = Math.max(e.landedHigh, Math.abs(p.lift));
  const light = rise.heldLight?.() ?? 0;
  if (step && light > 0) {
    const up = light > e.light + 0.05 ? true : light < e.light - 0.05 ? false : e.rising;
    if (up !== null && e.rising !== null && up !== e.rising) e.turns++;
    if (up !== null) e.rising = up;
    e.peak = Math.max(e.peak, light);
  }
  if (light > 0) e.light = light;
}

/** The way back, whole: its moments pictured, the views' glide in read, and the return out of the stone read. */
async function back(lab: Lab, seen: Seen, canary: boolean, turnsAlone: boolean): Promise<void> {
  const read = fresh(), shares = turnsAlone ? [] : [...BACK_AT], hold = rise.EMERGE_HOLD;
  const e: Emerge = { crack: 0, bursts: hold?.bursts ?? 0, land: 0, landEnd: 0, landedHigh: 0, turns: 0, light: 0,
    rising: null, peak: 0 };
  const moments = { cracking: true, burst: true, landed: true };
  const due = (): string | null => {
    readEmerge(e);
    if (turnsAlone) return null;
    const step = wayStep();
    if (step?.kind === 'cracking' && moments.cracking && step.since >= EMERGE_AT.cracking * EMERGE.cracks) {
      moments.cracking = false;
      return `the way back: the stone cracking, ${Math.round(EMERGE_AT.cracking * 100)}% of it`;
    }
    if (step?.kind === 'thrown' && moments.burst && step.since >= EMERGE_AT.burst * THROWN.for && hold && !hold.plain) {
      moments.burst = false;
      return 'the way back: the stone bursting, him thrown out';
    }
    if (step?.kind === 'landed' && moments.landed && step.since >= EMERGE_AT.landed) {
      moments.landed = false;
      return 'the way back: landed on a knee and a fist';
    }
    if (step?.kind !== 'thrown' || !shares.length || step.since < shares[0] * THROWN.for) return null;
    return `the way back, ${Math.round(shares.shift()! * 100)}% of his throw`;
  };
  await readWay(lab, seen, read, () => !wayStep(), 'shots-back', due, null);
  await glideBack(lab, read);
  judgeTurns(seen, 'the way back', read, turnsAlone && canary);
  if (turnsAlone) return;
  judge(seen, 'the way back', read, canary, true);
  judgeEmerge(seen, e, canary);
}

/** The return out of the stone in a line, and its rules. */
function judgeEmerge(seen: Seen, e: Emerge, canary: boolean): void {
  const hold = rise.EMERGE_HOLD;
  if (!hold) {
    seen.lines.push('the return: no burst in this tree');
    return;
  }
  const bursts = hold.bursts - e.bursts,
    standing = G.player.land;
  seen.lines.push(
    `the return: cracked to ${e.crack.toFixed(2)}, ${bursts} burst, landed to ${e.land.toFixed(2)} ` +
      `(feet ${(e.landedHigh * 100).toFixed(1)} cm off the floor held), ${
        standing.toFixed(2)
      } after; the light held on ` +
      `him to ${e.peak.toFixed(1)}, ${e.turns} turns`
  );
  const plain = e.crack < CRACKED && bursts === 0 && e.land < 0.99;
  if (canary) {
    if (plain) seen.lines.push('canary caught (the return): no crack, no burst, no landing');
    else seen.problems.push('canary missed (the return): the burst read with it left out');
    return;
  }
  if (e.crack < CRACKED) seen.problems.push(`the return: the stone cracked to ${e.crack.toFixed(2)}, not whole`);
  if (bursts !== 1) seen.problems.push(`the return: ${bursts} bursts, not one`);
  if (e.land < 0.99) seen.problems.push(`the return: landed to ${e.land.toFixed(2)}, not a full landing`);
  if (e.landedHigh > 0.02) seen.problems.push(`the return: landed ${(e.landedHigh * 100).toFixed(1)} cm off the floor`);
  if (standing > 0) seen.problems.push(`the return: still ${standing.toFixed(2)} in his landing after it`);
  if (e.turns > LIGHT_TURNS) seen.problems.push(`the return: the light on him turned ${e.turns} times, a flicker`);
}

/** Both ways again, each skipped by E held part way: the rise must go straight on to the dark, the throw to his own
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
  seen.lines.push(`the rise skipped by E held: on to ${after ?? 'nothing'}`);
  if (after !== 'dark') seen.problems.push(`the rise skipped by E held went on to ${after ?? 'nothing'}, not the dark`);
  if (!await leave(lab, seen)) return;
  pressed = false;
  const skipThrow = (): boolean => {
    const step = wayStep();
    if (pressed || step?.kind !== 'cracking' || step.since < SKIP_AT * EMERGE.cracks) return false;
    return (pressed = true);
  };
  const backRead = fresh();
  await readWay(lab, seen, backRead, () => pressed && !wayStep(), 'skip-back', null, skipThrow);
  if (wayStep()) seen.problems.push(`the throw skipped by E held: still ${wayStep()!.kind}`);
  if (G.player.land > 0 || crackedNow() > 0)
    seen.problems.push(
      `the return skipped: left landed ${G.player.land.toFixed(2)}, ` + `cracked ${crackedNow().toFixed(2)}`
    );
  await glideBack(lab, backRead);
  seen.lines.push(
    `the return skipped by E held as the stone cracked: done, the camera given back moving ` +
    `${backRead.jump.toFixed(2)} m a frame ` +
      'at the most'
  );
  if (backRead.jump > JUMP)
    seen.problems.push(`the throw skipped: the camera moved ${backRead.jump.toFixed(2)} m in a frame`);
}

/** The ways to the Trial and back read as shots, and skipped. */
export async function trialShots(lab: Lab, options: TrialShotsOptions): Promise<Report> {
  await toVillage(lab);
  if (!builtRoom('trials')) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const seen: Seen = { lines: [], problems: [], moments: [] };
  await lab.reduceMotion(false);
  const shotsCanary = options.canary && !options.turns;
  holdOldShots(shotsCanary);
  if (rise.EMERGE_HOLD) rise.EMERGE_HOLD.plain = shotsCanary;
  if (stone.STONE_TURN_OLD) stone.STONE_TURN_OLD.on = options.canary && options.turns;
  try {
    await intoChamber(lab);
    if (await begin(lab, seen)) {
      if (options.film) {
        // Two ticks per picture. Stop at the first completely dark frame, before the Deep loads.
        let drawn = false;
        for (let i = 0; i < 180; i++) {
          const step = wayStep();
          if (!step || step.kind === 'held') break;
          if (step.kind === 'drawn') drawn = true;
          seen.moments.push(await lab.screen(`entry-${i}`));
          await lab.step(1, kept); // lab.screen itself advances one tick
        }
        if (!drawn || wayStep()?.kind !== 'held') seen.problems.push('Entry film missed the pull or its end');
        return { text: 'Entry into the Waking Stone', problems: seen.problems, moments: seen.moments };
      }
      await there(lab, seen, options.canary, options.turns);
      if (await leave(lab, seen)) await back(lab, seen, options.canary, options.turns);
    }
    if (!options.canary && !options.turns) await skipped(lab, seen);
  } finally {
    holdOldShots(false);
    if (rise.EMERGE_HOLD) rise.EMERGE_HOLD.plain = false;
    if (stone.STONE_TURN_OLD) stone.STONE_TURN_OLD.on = false;
    await lab.reduceMotion(true);
    await toVillage(lab);
  }
  return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
}
