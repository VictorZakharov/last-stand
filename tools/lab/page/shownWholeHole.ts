// `lab shownwhole`'s hole: a solid thing whose own pipeline is still compiling shows what stands behind it, as if it
// weren't there yet, never a hole. A picture of the village once came out with its road black: the road lies a finger
// over the grass, the engine draws every solid thing's depth first, by a small pipeline made in a moment, and its
// shading after, by the lit shader's whole; with the shading left out, the depth alone hid the grass and nothing was
// drawn there. A slab laid on the ground as the road is, of a look no other
// thing has, has its shading held back here, its
// depth let through, and its pixels are held to the ground's.
import { screenArea, type Lab, type Pictured } from './lab';
import { G } from '../../../src/state';
import { rustLook } from '../../../src/engine/custom';
import { PIPELINES, PIPELINES_ASKED, releaseHeld, releaseHeldOf } from '../../../src/engine/pipelinesAside';
import { SHADING_WAITS } from '../../../src/engine/shadingWaits';
import { holdAdaptation } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { LitMaterial, Mesh, shapes, Vec3 } from './sceneApi.ts';
import { drawFrame, type Canvas } from './light';

/** the slab's sides and how far over the ground it lies (m), and where it lies from the hero (m) */
const SIDE = 1.6;
const OVER = 0.03;
const ASIDE = 1.8;
/** the points read across it, a side: inside its edges, where a frame's smoothing reads both */
const ACROSS = 12;
const INSIDE = 0.8;
/** the frames drawn at a moment before one is read: what's hidden is drawn a frame more, and the light settles */
const SETTLE_DRAWS = 6;
/** a point apart from the ground as it was by more than this in a channel (of white) isn't the ground's */
const APART = 0.06;
/** the most of the slab's points that may be, while it waits: the grass sways a little */
const HOLE_MOST = 0.02;
/** the least of them that must be once it's drawn, or the measure read nothing */
const DRAWN_LEAST = 0.9;
/** the most of the browser's frames waited for its pipelines to compile */
const READY_MOST = 600;

/** a look that paints the slab one flat colour, a shader of its own */
const LOOK = /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  (*s).base = vec4f(1.0, 0.0, 1.0, 1.0);
  return true;
}
`;

/** What a slab's points read: the shares of them that aren't the ground's while its shading is held back (`hole`) and
 *  once it's let go (`drawn`), in words, and what kept the reading from being one. */
interface SlabRead { hole: number; drawn: number; line: string; problems: string[]; moment: Pictured }

/** The check's lines, problems and pictures. */
export interface HoleRead { lines: string[]; problems: string[]; moments: Pictured[] }

/** the slabs laid so far: each has a look, so a pipeline, of its own */
let slabs = 0;

/** The slab, laid flat beside the hero as a road is on its ground. */
function slabBesideHim(): Mesh {
  const material = rustLook(new LitMaterial(), {
    shader: { name: `lab slab ${++slabs}`, hooks: LOOK + `// ${slabs}\n` },
    numbers: () => {},
  });
  const slab = new Mesh(shapes.box(SIDE, 0.01, SIDE), material);
  const { x, z } = G.player.pos;
  slab.position.set(x + ASIDE, groundHeight(x + ASIDE, z) + OVER, z);
  return slab;
}

/** Points across the slab's top, in the world. */
function pointsAcross(slab: Mesh): Vec3[] {
  const points: Vec3[] = [];
  for (let row = 0; row < ACROSS; row++) {
    for (let column = 0; column < ACROSS; column++) {
      const along = ((column + 0.5) / ACROSS - 0.5) * SIDE * INSIDE;
      const across = ((row + 0.5) / ACROSS - 0.5) * SIDE * INSIDE;
      points.push(slab.position.clone().add(new Vec3(along, 0, across)));
    }
  }
  return points;
}

/** What `frame` shows at a point of the world: its red, green and blue, of white. */
function atPixel(frame: Canvas, point: Vec3): number[] {
  const seen = point.clone().project(G.camera);
  const column = Math.floor((seen.x + 1) / 2 * frame.width);
  // (the frame's rows come from the bottom up)
  const row = Math.floor((seen.y + 1) / 2 * frame.height);
  const at = (row * frame.width + column) * 4;
  return [...frame.pixels.subarray(at, at + 3)];
}

/** The frame at this moment, once settled. */
function settled(lab: Lab): Canvas {
  for (let draw = 0; draw < SETTLE_DRAWS; draw++) drawFrame(lab);
  return drawFrame(lab);
}

/** The share of `points` whose pixel in `frame` is apart from `ground`'s. */
function shareApart(points: Vec3[], ground: Canvas, frame: Canvas): number {
  const apart = points.filter((point) => {
    const before = atPixel(ground, point);
    const now = atPixel(frame, point);
    return before.some((channel, index) => Math.abs(channel - now[index]) > APART);
  });
  return apart.length / points.length;
}

/** The mean of `points`' pixels in `frame`, of white. */
function meanLight(points: Vec3[], frame: Canvas): number {
  const lights = points.map((point) => atPixel(frame, point).reduce((sum, channel) => sum + channel, 0) / 3);
  return lights.reduce((sum, light) => sum + light, 0) / lights.length;
}

/** The depth's pipelines among those held back let through once they're compiled, the shading's held on: how many. */
async function depthLetThrough(): Promise<number> {
  for (let frame = 0; frame < READY_MOST; frame++) {
    const depths = releaseHeldOf('depth first');
    if (depths > 0) return depths;
    await window.__labClock.realFrame();
  }
  return 0;
}

/** The slab's shading held back, then let go: its points held to the ground's while it waits, and to its own colour
 *  after. */
async function slabHeldBack(lab: Lab, name: string): Promise<SlabRead> {
  const slab = slabBesideHim();
  const points = pointsAcross(slab);
  const problems: string[] = [];
  holdAdaptation(true);
  try {
    const ground = settled(lab);
    const askedBefore = PIPELINES_ASKED.length;
    PIPELINES.hold = true;
    G.scene.add(slab);
    settled(lab);
    const depths = await depthLetThrough();
    const waiting = settled(lab);
    const held = PIPELINES.compiling;
    const moment = await lab.screenNow(name, [`${held} pipelines held`], screenArea(points, 60));
    releaseHeld();
    for (let frame = 0; frame < READY_MOST && PIPELINES.compiling; frame++) await window.__labClock.realFrame();
    const shown = settled(lab);
    const hole = shareApart(points, ground, waiting);
    const drawn = shareApart(points, ground, shown);
    const line = `${name}: ${(hole * 100).toFixed(1)}% of it isn't the ground `
      + `under it (its light ${meanLight(points, waiting).toFixed(3)} for the ground's `
      + `${meanLight(points, ground).toFixed(3)}); let go, ${(drawn * 100).toFixed(1)}% of it is drawn`;
    const asked = PIPELINES_ASKED.slice(askedBefore).map(({ kind, what }) => `${kind}: ${what}`).join(' | ');
    if (depths <= 0) problems.push(`the slab's depth had no pipeline of its own held back; asked for: ${asked}`);
    if (held <= 0) problems.push('the slab\'s shading asked for no pipeline of its own: nothing was held back');
    if (drawn < DRAWN_LEAST) problems.push(`the slab was never drawn: ${line}`);
    return { hole, drawn, line, problems, moment };
  } finally {
    releaseHeld();
    G.scene.remove(slab);
    slab.geometry.dispose();
    (slab.material as LitMaterial).dispose();
    holdAdaptation(false);
  }
}

/** A slab held back must show the ground under it; the canary's, the engine told nothing waits, must hide it. */
export async function holeOf(lab: Lab): Promise<HoleRead> {
  const kept = await slabHeldBack(lab, 'a solid slab on the ground, its shading held back and its depth not');
  SHADING_WAITS.untold = true;
  try {
    const canary = await slabHeldBack(lab, 'the canary, the engine not told that the shading waits');
    const problems = [...kept.problems, ...canary.problems];
    if (kept.hole > HOLE_MOST) problems.push(`a thing still waiting for its pipeline leaves a hole: ${kept.line}`);
    if (canary.hole < DRAWN_LEAST) problems.push(`the canary's hole was missed: ${canary.line}`);
    return { lines: [kept.line, canary.line], problems, moments: [kept.moment, canary.moment] };
  } finally {
    SHADING_WAITS.untold = false;
  }
}
