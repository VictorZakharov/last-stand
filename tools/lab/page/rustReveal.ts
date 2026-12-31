// `lab rustcheck`'s check of what a loading screen waits for last (`sceneReady` in src/engine/pipelinesAside.ts):
// the lobby's own frame drawn until none of the pipelines it draws with is still compiling. A pipeline compiles
// aside and its draws are left out meanwhile; on a PC whose GPU's process was busy the lobby was shown with its
// ground left out, the sky's colour in its place (from play, "white ground on load", report 8YEZ-W9ZG). The lab
// holds pipelines back as a busy GPU would (`PIPELINES.hold`) and has the frame ask for new ones.
import type { Lab } from './lab';
import { apartShare, percent } from './rustPlain';
import { type Checked, failed, passed, pixelsIn, sameSample } from './rustPixels';
import { drawnWhole } from './gpuTurns';
import { RUST } from '../../../src/engine';
import { PIPELINES, REVEAL, releaseHeld, sceneReady, watchReveal } from '../../../src/engine/pipelinesAside';
import { render } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { AdditiveBlending, DoubleSide, Mesh, shapes, UnlitMaterial, Vec3 } from './sceneApi.ts';

/** the frames a switch is given before the frame is pictured */
const SETTLE_FRAMES = 6;
/** the share of the frame that may be apart between two pictures of it held still */
const STILL_SHARE = 0.0005;
/** the least share of the frame that must change with its pipelines held back (the canary: things left out) */
const LEFT_OUT_SHARE = 0.05;
/** the browser's frames the wait is watched for before the pipelines are let go, and given to end after */
const WATCHED_FRAMES = 20, ENDS_WITHIN = 600;

/** `frames` of the browser's own frames gone by. */
async function realFrames(frames: number): Promise<void> {
  for (let frame = 0; frame < frames; frame++) await window.__labClock.realFrame();
}

/**
 * Where the hero stands, the game held still: the frame is made to ask for pipelines it hasn't (the scene drawn in
 * one pass, `rust.depthFirst=0`) with every new pipeline held back. The frame then has things left out (the
 * canary: it must differ, and say how many pipelines it set unready), and `sceneReady` must not resolve while they're
 * held, and must once they're let go, the frame whole again.
 */
export const sceneWaitsItsPipelines = (lab: Lab): Promise<Checked> => sameSample(() => waitsForItsPipelines(lab));

/** The frame whole, with its new pipelines held back and once they're let go, and what the three say. */
async function waitsForItsPipelines(lab: Lab): Promise<Checked> {
  const drawing = lab.drawing, paused = G.paused, depthFirst = RUST.tune.depthFirst;
  lab.drawing = true;
  G.paused = true;
  try {
    await lab.step(SETTLE_FRAMES);
    await drawnWhole(render);
    const whole = await pixelsIn(lab, undefined, 'reveal: the frame whole');
    const made = PIPELINES.made;
    PIPELINES.hold = true;
    RUST.tune.depthFirst = depthFirst ? 0 : 1;
    await lab.step(SETTLE_FRAMES);
    await realFrames(WATCHED_FRAMES);
    PIPELINES.unready = 0;
    await lab.step(1);
    const unready = PIPELINES.unready, asked = PIPELINES.made - made;
    const without = await pixelsIn(lab, undefined, 'reveal: its new pipelines held back');
    const leftOut = apartShare(whole, without);
    let ended = false;
    const waiting = sceneReady(render, Infinity).then(() => { ended = true; });
    await realFrames(WATCHED_FRAMES);
    const endedHeld = ended;
    releaseHeld();
    for (let frame = 0; frame < ENDS_WITHIN && !ended; frame++) await window.__labClock.realFrame();
    if (!ended) return failed('the wait for the frame\'s pipelines never ended once they were let go');
    await waiting;
    await lab.step(SETTLE_FRAMES);
    const after = await pixelsIn(lab, undefined, 'reveal: its pipelines ready');
    const back = apartShare(whole, after);
    if (!asked)
      return failed('the frame asked for no new pipeline with the depth drawn first switched: nothing to hold');
    if (!unready || leftOut < LEFT_OUT_SHARE) {
      return failed(`the canary: with ${asked} new pipelines held back the frame set ${unready} unready and changed `
        + `${percent(leftOut)} of its pixels, as if nothing were left out`);
    }
    if (endedHeld) return failed(`the wait ended with ${unready} of the frame's pipelines still compiling`);
    if (back > STILL_SHARE) {
      return failed(`once its pipelines were ready the frame is ${percent(back)} of its pixels apart from before`);
    }
    return passed(`a loading screen's last wait holds for the frame's own pipelines: with ${asked} held back the `
      + `frame set ${unready} unready and ${percent(leftOut)} of it was left out; the wait ended only once they `
      + `were let go, the frame whole (${percent(back)} of its pixels apart)`);
  } finally {
    releaseHeld();
    RUST.tune.depthFirst = depthFirst;
    G.paused = paused;
    await lab.step(SETTLE_FRAMES);
    lab.drawing = drawing;
  }
}

/** The first frames shown after the loading screen left, as this page's boot drew them (`REVEAL`). */
function revealAsBooted(): string {
  return `${REVEAL.frames} frames watched, ${REVEAL.leftOut} drawn with a draw left out`
    + (REVEAL.without ? ` (${REVEAL.without})` : '');
}

/** A box before the hero of a blending, side and depth no other material has together: a pipeline of its own. */
export function boxOfItsOwn(): Mesh {
  const material = new UnlitMaterial({
    color: 0x00ffff,
    blending: AdditiveBlending,
    side: DoubleSide,
    depthWrite: true,
  });
  const box = new Mesh(shapes.box(0.5, 0.5, 0.5), material);
  const way = new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing));
  box.position.copy(G.player.pos).addScaledVector(way, 2).setY(0.5);
  return box;
}

/** The watch on the first frames shown played again with every new pipeline held back and a box drawn that asks
 *  for one of its own (`boxOfItsOwn`: the switches the wait's check turns had made theirs already): how many of
 *  its frames it says left a draw out, and what. */
async function watchCatches(lab: Lab): Promise<{ leftOut: number; without: string }> {
  const booted = { ...REVEAL };
  const box = boxOfItsOwn();
  G.scene.add(box);
  watchReveal();
  PIPELINES.hold = true;
  try {
    await lab.step(SETTLE_FRAMES);
    return { leftOut: REVEAL.leftOut, without: REVEAL.without };
  } finally {
    releaseHeld();
    G.scene.remove(box);
    box.geometry.dispose();
    (box.material as UnlitMaterial).dispose();
    await sceneReady(render, Infinity);
    Object.assign(REVEAL, booted);
  }
}

/**
 * The lobby as the loading screen left it: none of the first frames shown (`REVEAL`, two seconds of them) drew
 * with a draw left out for a pipeline still compiling. A phone's lobby opened beige, its ground and houses coming in
 * piece by piece (from play on #975's preview), as the boot's last wait drew the lobby from where the camera stood
 * under the loading screen and the lobby opened at one of its starts after it. The canary: the watch played again with
 * new pipelines held back must say it left draws out, and what.
 */
export async function revealDrawnWhole(lab: Lab): Promise<Checked> {
  const drawing = lab.drawing, paused = G.paused;
  const booted = revealAsBooted(), leftOutBooted = REVEAL.leftOut, watched = REVEAL.frames;
  lab.drawing = true;
  G.paused = true;
  try {
    const canary = await watchCatches(lab);
    if (!watched) return failed('the boot watched none of its first frames shown: nothing read');
    if (!canary.leftOut || !canary.without) {
      return failed(`the canary: with new pipelines held back the watch said ${canary.leftOut} frames left a `
        + 'draw out, naming nothing');
    }
    if (leftOutBooted) return failed(`the lobby was shown with draws left out: ${booted}`);
    return passed(`the lobby was shown whole: ${booted}; with new pipelines held back the watch caught `
      + `${canary.leftOut} frames (${canary.without})`);
  } finally {
    G.paused = paused;
    await lab.step(SETTLE_FRAMES);
    lab.drawing = drawing;
  }
}
