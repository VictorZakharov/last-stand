// `lab village`'s chest's hoard as full as the stash is (from play, "it should be filled proportionally to how full it
// actually is, if 0, it should be literally empty"): the frame from over the open chest drawn with the hoard and
// without at one moment, as the stash holds more: the pixels it changes, and the triangles the engine draws of it
// (the frame's own count: read off the game's draw ranges, as it was, it grew with the stash while the engine drew
// every coin at every size, a mesh's range never written again once drawn). `canary` reads five items as the empty
// stash, which must be found.
// The chest stands in the player's living room (data/houses/home.ts): read there, the room shown.
import { LitMaterial, Mesh, Node, shapes, Vec3 } from './sceneApi.ts';
import { RUST } from '../../../src/engine';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { RUN } from '../../../src/data/balance';
import { holdAdaptation } from '../../../src/core/renderer';
import { villageObject } from '../../../src/game/village';
import { goInto, goOut } from './decorStand';
import type { Item } from '../../../src/types';
import { drawFrame } from './light';
import { changedShare, countedFrame } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** the frames given for the lid to open and the hoard to settle */
const SETTLE = 90;
/** how high over the chest's foot the frame is drawn from (m), and how far before the chest */
const OVER = 2;
const BEFORE = 0.6;
/** the stash's sizes read, the first of them empty */
const SIZES = [0, 1, Math.round(RUN.stores.stash / 2), RUN.stores.stash];
/** what the canary reads as empty */
const CANARY_ITEMS = 5;

/** What the hoard draws: its share of the frame over the chest, and its triangles in that frame. Its share stops
 *  growing once the chest's mouth is full (30 of 60 read 38% and 60 read 29%, the picture plainly fuller), but what
 *  it draws goes on growing. */
interface HoardDrawn { share: number; triangles: number }

/** The hoard in the frame over the chest: the frame with it against the frame without it. */
function hoardDraws(lab: Lab, stand: readonly [number, number]): HoardDrawn {
  const pile = G.scene.getObjectByName('chest-hoard');
  if (!pile) throw new Error('lab: village: no chest-hoard in the scene');
  const camera = G.camera;
  const kept = { at: camera.position.clone(), turn: camera.quaternion.clone() };
  // (the chest where the room has it: the hoard's place, its foot the room's floor)
  const chest = pile.getWorldPosition(new Vec3());
  const foot = G.player.pos.y;
  const off = Math.hypot(stand[0] - chest.x, stand[1] - chest.z);
  camera.position.set(
    chest.x + ((stand[0] - chest.x) / off) * BEFORE,
    foot + OVER,
    chest.z + ((stand[1] - chest.z) / off) * BEFORE,
  );
  camera.lookAt(chest.x, foot + 0.4, chest.z);
  camera.updateMatrixWorld();
  holdAdaptation(true);
  // (the sun's map drawn every frame: drawn every other, its casters' triangles are in one frame and not the next)
  const turns = RUST.tune.shadowTurns;
  RUST.tune.shadowTurns = 0;
  try {
    // (one warm-up frame after cutting the camera over the chest so exposure/buffers settle before comparing)
    drawFrame(lab);
    const shown = countedFrame(lab);
    pile.visible = false;
    const hidden = countedFrame(lab);
    return { share: changedShare(shown.canvas, hidden.canvas), triangles: shown.triangles - hidden.triangles };
  } finally {
    RUST.tune.shadowTurns = turns;
    holdAdaptation(false);
    pile.visible = true;
    camera.position.copy(kept.at);
    camera.quaternion.copy(kept.turn);
    camera.updateMatrixWorld();
  }
}

/** The hoard read with the stash at each size: nothing in an empty one, more as it fills. */
export async function hoardShowsStash(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const chest = villageObject('chest');
  const stand = chest?.stand;
  if (!chest?.room || !stand) throw new Error('lab: village: no chest in a house to stand by');
  await goInto(lab, chest.room);
  const stash = G.profile.stash;
  G.player.walkTo = null;
  G.player.place(new Vec3(stand[0], G.player.pos.y, stand[1]), 0);
  const shares: number[] = [];
  const drawn: number[] = [];
  try {
    for (const size of SIZES) {
      const held = size === 0 && canary ? CANARY_ITEMS : size;
      G.profile.stash = Array<Item>(held).fill({} as Item);
      await lab.step(SETTLE);
      const read = hoardDraws(lab, stand);
      shares.push(read.share);
      drawn.push(read.triangles);
    }
  } finally {
    G.profile.stash = stash;
    await lab.step(SETTLE);
    await goOut(lab);
  }
  const read = shares.map((share, i) => `${SIZES[i]}: ${(share * 100).toFixed(2)}%`).join(', ');
  const line = `the chest's hoard draws of the frame over it, by the stash's size: ${read}; `
    + `triangles ${drawn.join(', ')}`;
  const [empty, one] = shares;
  const [, oneDrawn, half, full] = drawn;
  if (canary) return { lines: [line], problems: [], caught: empty > 0, moments: [] };
  const problems: string[] = [];
  if (empty > 0) problems.push(`${line}: an empty stash shows something`);
  if (one <= 0) problems.push(`${line}: an item shows nothing`);
  if (oneDrawn >= half || half >= full) problems.push(`${line}: not more as it fills`);
  return { lines: [line], problems, caught: null, moments: [] };
}

/** the most draws the chest may take (35 as it's built, 18 of them its
 * hoard's; each part a draw of its own it was 90) */
const CHEST_DRAWS_MOST = 40;
/** the parts the canary adds to the chest's box, each a draw of its own */
const CANARY_PARTS = 12;

/** The meshes drawn under the chest: each is a draw (none of them is instanced, none has two materials). */
function chestDraws(chest: Node): number {
  let draws = 0;
  chest.traverseVisible((part) => {
    if ((part as Mesh).isMesh) draws++;
  });
  return draws;
}

/**
 * The chest drawn in few draws: its parts of one material are one mesh (`mergeChildren` in world/props.ts). Built a
 * mesh a board, strap and plate, it was 90 of the 354 draws a phone's frame took beside it, and three's work for each
 * draw is most of that phone's frame in the village (traces PFQA-FY0M, 02XR-1GKY). `canary` adds parts of their own to
 * its box, which must be counted.
 */
export function chestDrawsFew(canary: boolean): LightsChecked {
  const chest = G.scene.getObjectByName('chest-hoard')?.parent;
  if (!chest) throw new Error('lab: village: no chest in the scene');
  const planted: Mesh[] = [];
  if (canary) {
    const geometry = shapes.box(0.05, 0.05, 0.05);
    const material = new LitMaterial();
    for (let k = 0; k < CANARY_PARTS; k++) planted.push(new Mesh(geometry, material));
    chest.add(...planted);
  }
  const draws = chestDraws(chest);
  chest.remove(...planted);
  const line = `the chest's draws: ${draws} (at most ${CHEST_DRAWS_MOST})`;
  const over = draws > CHEST_DRAWS_MOST;
  if (canary) return { lines: [line], problems: [], caught: over, moments: [] };
  return { lines: [line], problems: over ? [`${line}: its parts draw one by one`] : [], caught: null, moments: [] };
}
