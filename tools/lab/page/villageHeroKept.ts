// `lab village`'s hero kept through a gear swap (from play: "we need to fix drag and drop performance, here"): the
// frame after an item dropped onto him or off him held 90 to 110 ms on this PC, most of it his body merged again whole
// (`heroAsOne.ts`) and every merged slot handed to the engine again. Now a rebuild keeps each slot whose pieces are
// all as they were. His weapon is taken off and put back on, and he must be drawn then exactly as a merge made whole
// draws him at the same moment, with most of his slots kept. `canary` keeps a slot by its material alone
// (`heroAsOne.stale`), so slots of him without his weapon stay as it goes back on: the frames must differ. A gear
// change waits some frames before it merges him (#1113, `REBUILD_DELAY_FRAMES`), its own pieces out of him meanwhile:
// each change is waited out till he's merged (`untilMerged`), or the swap merged nothing and its canary went unseen.
// The wait draws frames at one moment, never steps the game: stepped, the world moved on between the frames compared.
// Each frame is read once he's drawn as he stays (`heroSettled.ts`): the slots kept were drawn by the engine's pool of
// clusters where a check before had let the browser go long enough to cut them, and those merged anew by a rung of the
// ladder till theirs were, so he differed from himself merged whole by 29 pixels, run after other checks alone.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { HERO_AS_ONE } from '../../../src/entities/models/heroAsOne';
import { drawFrame, type Canvas } from './light';
import { VILLAGE_FACING, VILLAGE_SPOT } from './draws';
import { Vec3 } from './sceneApi.ts';
import { groundHeight } from '../../../src/world/ground';
import { heldHour, holdHour } from '../../../src/game/clock';
import { drawnWhole } from './gpuTurns';
import * as renderer from '../../../src/core/renderer';
import { apartPicture } from './heroApart';
import { dressedInPool, heroSettled, poolSaidOf } from './heroSettled';
import { tileOf } from './ladderLook';
import { viewBy } from './villageHallCull';
import { RUST } from '../../../src/engine';
import type { LightsChecked } from './villageLights';
import type { Slot } from '../../../src/types';

/** the most frames given a gear change to merge him again (past its rebuild's delay) */
const MERGED_WITHIN = 60;
/** how far a channel may differ (of 1) and still be the same pixel: the two frames are drawn at one moment */
const SAME = 2 / 255;
/** the most pixels the two frames may differ in */
const PIXELS_MOST = 20;

/** The pixels at which `a` and `b` differ by more than `SAME` in any channel. */
function pixelsApart(a: Canvas, b: Canvas): number {
  let apart = 0;
  for (let at = 0; at < a.pixels.length; at += 4) {
    const red = Math.abs(a.pixels[at] - b.pixels[at]);
    const green = Math.abs(a.pixels[at + 1] - b.pixels[at + 1]);
    const blue = Math.abs(a.pixels[at + 2] - b.pixels[at + 2]);
    if (Math.max(red, green, blue) > SAME) apart++;
  }
  return apart;
}

/** Where `a` and `b` differ: the box round those pixels (from the bottom left) and the largest channel's change. */
function whereApart(a: Canvas, b: Canvas): string {
  let left = Infinity, right = -1, bottom = Infinity, top = -1, most = 0;
  for (let at = 0; at < a.pixels.length; at += 4) {
    const change = Math.max(Math.abs(a.pixels[at] - b.pixels[at]), Math.abs(a.pixels[at + 1] - b.pixels[at + 1]),
      Math.abs(a.pixels[at + 2] - b.pixels[at + 2]));
    if (change <= SAME) continue;
    const x = (at / 4) % a.width;
    const y = Math.floor(at / 4 / a.width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
    most = Math.max(most, change);
  }
  if (right < 0) return 'nowhere';
  return `x ${left}-${right}, y ${bottom}-${top} of ${a.width}x${a.height}, by ${most.toFixed(2)}`;
}

/** The frame drawn whole now (no pipeline still compiling aside), him drawn as he stays. */
async function frameWhole(lab: Lab): Promise<Canvas> {
  await heroSettled(lab);
  let frame: Canvas | null = null;
  await drawnWhole(() => {
    frame = drawFrame(lab);
  });
  return frame!;
}

/** Frames drawn at this moment till he's drawn merged again (his merge follows in each draw). */
function untilMerged(lab: Lab): void {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    for (let frame = 0; frame < MERGED_WITHIN; frame++) {
      renderer.render();
      if (G.player.heroAsOne.merged) return;
    }
  } finally {
    lab.drawing = drawing;
  }
  throw new Error(`lab: village: the hero wasn't merged again within ${MERGED_WITHIN} frames`);
}

/** His gear as `equipped` says, merged again. */
async function wear(lab: Lab, equipped: typeof G.profile.equipped): Promise<void> {
  G.player.recomputeStats(equipped);
  untilMerged(lab);
}

/** His weapon off and on again: the frame as kept against the frame merged whole, and the slots kept on its way on. */
export async function heroKeptThroughSwap(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const equipped = { ...G.profile.equipped };
  const slot = (['weapon', 'offhand', 'chest'] as Slot[]).find((one) => equipped[one]);
  if (!slot) throw new Error('lab: village: the hero wears nothing to swap');
  const hero = G.player.heroAsOne;
  const stale = HERO_AS_ONE.stale;
  // (the sun's map drawn every frame: kept between turns, a frame reads the map of the frame before, his weapon off)
  const turns = RUST.tune.shadowTurns;
  RUST.tune.shadowTurns = 0;
  const hour = heldHour();
  try {
    // The chest's wall still displaces the camera after hoardShowsStash. Stand in the square
    // with sunlight across the paving so a stale shadow slot is visible alongside the hero.
    holdHour(9);
    const [x, z] = VILLAGE_SPOT;
    G.player.walkTo = null;
    G.player.place(new Vec3(x, groundHeight(x, z), z), VILLAGE_FACING);
    renderer.faceCamera(VILLAGE_FACING);
    await viewBy(lab, 'third');
    await wear(lab, equipped);
    await wear(lab, { ...equipped, [slot]: null });
    await heroSettled(lab);
    const before = dressedInPool();
    HERO_AS_ONE.stale = canary ? 1 : 0;
    await wear(lab, equipped);
    const { kept: slotsKept, made } = hero.lastRebuild;
    const kept = await frameWhole(lab);
    const dressed = dressedInPool();
    let reused = 0;
    for (const [mesh, shape] of dressed) if (before.get(mesh) === shape) reused++;
    const poolKept = poolSaidOf(lab);
    HERO_AS_ONE.stale = 0;
    HERO_AS_ONE.keep = 0;
    hero.invalidate();
    untilMerged(lab);
    const whole = await frameWhole(lab);
    const poolWhole = poolSaidOf(lab);
    // (merged whole twice: what two merges of the same pieces differ by, nothing kept)
    hero.invalidate();
    untilMerged(lab);
    const again = await frameWhole(lab);
    const apart = pixelsApart(kept, whole);
    const line = `his ${slot} taken off and put on: ${slotsKept} slots kept, ${made} merged anew; `
      + `${reused} of ${dressed.size} dressed pieces reused; `
      + `${apart} pixels apart from him merged whole (merged whole twice: ${pixelsApart(whole, again)}; `
      + `${whereApart(kept, whole)}; slots by the pool: ${poolKept} as kept, ${poolWhole} merged whole)`;
    // (seen only where they differ: which of him it is)
    const moments = apart > PIXELS_MOST ? [{
      label: `his ${slot} taken off and put on`,
      tiles: [tileOf(kept, 'as kept'), tileOf(whole, 'merged whole'), tileOf(apartPicture(kept, whole), 'apart')],
      notes: [line],
    }] : [];
    if (canary) return { lines: [line], problems: [], caught: apart > PIXELS_MOST, moments };
    const problems: string[] = [];
    if (apart > PIXELS_MOST) problems.push(`${line}: ${PIXELS_MOST} at most`);
    if (slotsKept + reused <= made + dressed.size - reused) problems.push(`${line}: most pieces must be kept`);
    return { lines: [line], problems, caught: null, moments };
  } finally {
    holdHour(hour);
    HERO_AS_ONE.stale = stale;
    RUST.tune.shadowTurns = turns;
    HERO_AS_ONE.keep = 1;
    G.player.recomputeStats(equipped);
    await lab.step(1);
  }
}
