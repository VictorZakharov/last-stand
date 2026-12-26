// `lab rustcheck`'s frame that holds more than any before it. The engine keeps a frame's rows in a buffer it makes
// larger as a frame first needs it, and makes again what binds it. The light in the air and its contact shade were
// readied ahead of that and let go by it (Bulwark's gpu/draw.rs), so the first frame of a scene that suddenly held
// more was drawn with neither, one flash of brighter brights and darker darks, and the next was right again (found by
// `lab village`'s sweep at a stand of the castle's, 56% of the frame). The canary is that frame as it was: drawn with
// no air, it must differ from the next.
import { LitMaterial, Mesh, Node, Vec3, shapes } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { AIR_SWITCH as AIR } from './airSwitch';
import { drawnWhole } from './gpuTurns';
import { tileOf } from './ladderLook';
import { type Canvas, drawFrame } from './light';
import { percent } from './rustPlain';
import { type Checked, failed, heldStill, passed } from './rustPixels';
import { changedShare } from './villageHallCull';

/** the small boxes one frame adds, a block of them each way: with the village's own things more than half as many
 *  again as any frame before held, which is how much room the engine leaves itself each time */
const BLOCK = { wide: 40, high: 20, deep: 20 };
const ADDED = BLOCK.wide * BLOCK.high * BLOCK.deep;
/** a box's side, how far apart they stand and how far before the camera (m) */
const BOX = { side: 0.02, apart: 0.05, ahead: 8 };
/** the share of the frame that may differ between two frames of one moment (a spark, a mote) */
const SAME_SHARE = 0.0005;
/** the least of the frame its air must change (the canary) */
const AIR_SHARE = 0.05;
/** the frames the stand is given to settle, the eye's adaptation with it */
const SETTLE_FRAMES = 120;

/** One small box of the block at its place, casting nothing. */
function boxAt(geometry: Mesh['geometry'], material: LitMaterial, at: number): Mesh {
  const box = new Mesh(geometry, material);
  const column = at % BLOCK.wide;
  const row = Math.floor(at / BLOCK.wide) % BLOCK.high;
  const layer = Math.floor(at / (BLOCK.wide * BLOCK.high));
  box.position.set(column - BLOCK.wide / 2, row - BLOCK.high / 2, layer - BLOCK.deep / 2).multiplyScalar(BOX.apart);
  box.castShadow = false;
  box.frustumCulled = false;
  return box;
}

/** A group standing before the camera, as it looks now. */
function beforeTheCamera(): Node {
  const block = new Node();
  const ahead = G.camera.getWorldDirection(new Vec3());
  block.position.copy(G.camera.getWorldPosition(new Vec3())).addScaledVector(ahead, BOX.ahead);
  G.scene.add(block);
  return block;
}

/** How many things the engine's last frame held. */
const thingsDrawn = (): number => RUST.bridge?.stats.objects ?? 0;

/** The frame as it stands before and after a block of boxes is added, each drawn twice at one moment. */
interface Grown {
  before: number;
  after: number;
  still: number;
  first: number;
  airless: number;
  pictured: Pictured;
}

/** Adds the block to a frame drawn whole, and reads the first frame that holds it against the next. */
async function grownAt(lab: Lab): Promise<Grown> {
  const geometry = shapes.box(BOX.side, BOX.side, BOX.side);
  const material = new LitMaterial({ color: 0x8899aa });
  const block = beforeTheCamera();
  try {
    // (one box alone first: its material's pipeline is made aside, and the block's own first frame waits for none)
    block.add(boxAt(geometry, material, 0));
    await lab.step(SETTLE_FRAMES);
    await drawnWhole(() => drawFrame(lab));
    const settled = drawFrame(lab);
    const still = changedShare(settled, drawFrame(lab));
    const before = thingsDrawn();
    for (let at = 1; at < ADDED; at++) block.add(boxAt(geometry, material, at));
    const first = drawFrame(lab);
    const after = thingsDrawn();
    const next = drawFrame(lab);
    const airless = changedShare(withoutAir(lab), next);
    return { before, after, still, first: changedShare(first, next), airless, pictured: picturesOf(first, next) };
  } finally {
    G.scene.remove(block);
    geometry.dispose();
    material.dispose();
    await lab.step(2);
  }
}

/** The first frame to hold more and the next, side by side. */
function picturesOf(first: Canvas, next: Canvas): Pictured {
  const tiles = [tileOf(first, 'the first frame to hold more'), tileOf(next, 'the next')];
  return { label: 'a frame that holds more than any before it', tiles, notes: [] };
}

/** The frame drawn with no light in the air: what the first frame to hold more was. */
function withoutAir(lab: Lab): Canvas {
  const on = AIR.on;
  AIR.on = 0;
  try {
    return drawFrame(lab);
  } finally {
    AIR.on = on;
  }
}

/** What the reading says: the first frame to hold more is the next one, or what's wrong. */
function verdictOf({ before, after, still, first, airless }: Grown): Checked {
  const line = `the first frame to hold ${after} things, after ones of ${before}, differs from the next in `
    + `${percent(first)} of its pixels (two frames of one moment ${percent(still)}); the canary, with no light in `
    + `the air: ${percent(airless)}`;
  if (after < before + ADDED - 1) return failed(`${line}: the boxes weren't all in it, nothing is checked`);
  if (still > SAME_SHARE) return failed(`${line}: the frame never stood still, nothing is checked`);
  if (airless < AIR_SHARE) return failed(`${line}: the canary passed for the frame with its air`);
  if (first > SAME_SHARE) return failed(`${line}: it was drawn without its haze and its contact shade`);
  return passed(line);
}

/**
 * The game paused in the village at noon, `ADDED` small boxes added at once before the camera: the first frame that
 * holds them is the next one, but for what two frames of one moment differ by. The canary: the same frame with no
 * light in the air isn't.
 */
export async function holdsMoreKeepsItsAir(lab: Lab): Promise<Checked> {
  const { drawing } = lab;
  const { paused } = G;
  lab.drawing = true;
  G.paused = true;
  try {
    const grown = await heldStill(() => grownAt(lab));
    return { ...verdictOf(grown), moments: [grown.pictured] };
  } finally {
    G.paused = paused;
    lab.drawing = drawing;
  }
}
