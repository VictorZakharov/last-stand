// `lab village`'s chest as the hero comes and goes: its lid read off the object drawn (from play, "stash chest should
// open when I approach it, and close when I move away"). The chest stands in his house (data/houses/home.ts, since
// #1076: on the hall's porch before, where this check went on standing him, out of doors, the lid's swing run by its
// room alone, and read it shut at every stand): he's walked into its room, and the lid is read shut with him just in
// at the door, open where he stands to use it, shut again once he's back at the door. `canary` keeps him at the door
// at the reading where it should be open, which must be found. With the lid shut none of its hoard's coins may be
// drawn (the game leaves the whole hoard out, world/hoardShown.ts, and sets their draw range to none, world/village.ts
// `chestHoard`): read off the engine's frame, its triangles with the coins against without them, where the engine drew
// every one of them, a range of none taken for the whole geometry; `canary` has them all drawn. The chronicle's candle
// the same way, out of doors, read off its flame ("candle should light up when I approach similar to chest opening").
import { Mesh, type Node, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { TERRACE, type Spot } from '../../../src/data/village';
import { villageObject } from '../../../src/game/village';
import { faceCamera } from '../../../src/core/renderer';
import { RUST } from '../../../src/engine';
import { countedFrame } from './villageHallCull';
import { goInto, goOut } from './decorStand';
import type { LightsChecked } from './villageLights';
import { RUN } from '../../../src/data/balance';
import type { Item } from '../../../src/types';

/** the frames the lid is given to swing once he stands somewhere */
const SWING = 90;
/** how far the lid must have turned to count as open, and at most as shut (rad, of its 1.4) */
const OPEN_FROM = 1;
const SHUT_TO = 0.05;
/** how grown the candle's flame must be to count as lit, and at most as out (of 1) */
const FLAME_LIT = 0.9;
const FLAME_OUT = 0.05;
/** where he stands far off, on the terrace before the portico's far end */
const FAR_OFF: Spot = [TERRACE.x - 8, -12.5];
/** how far from the chest he stands just in at its room's door, on the line from the chest through its stand (m: well
 *  past where the lid shuts again, 2.15 m, `WAKES` in game/village.ts, and inside the room's front wall) */
const AT_DOOR = 4.4;

/** the most of the coins' triangles drawn under the shut lid (a lid once opened never quite shuts again, and the
 *  least of the coins, 192 triangles, stay), the least they come to drawn whole (else the chest isn't in the frame),
 *  and the frames the camera is given to turn to the chest */
const MOST_UNDER_LID = 500;
const COINS_WHOLE = 50000;
const TURN = 30;

/** The chest's hoard, and its coins: the largest mesh of it. */
function hoardAndCoins(): { hoard: Node; coins: Mesh } {
  const hoard = G.scene.getObjectByName('chest-hoard');
  if (!hoard) throw new Error('lab: village: no hoard in the chest');
  let coins: Mesh | null = null;
  hoard.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.geometry.index) return;
    if (!coins || mesh.geometry.index.count > (coins.geometry.index?.count ?? 0)) coins = mesh;
  });
  if (!coins) throw new Error('lab: village: no coins in the chest');
  return { hoard, coins };
}

/** `coins` drawn from `start` for `count`, and the engine told (it writes a mesh's range again only when asked). */
function rangeOf(coins: Mesh, start: number, count: number): void {
  coins.geometry.setDrawRange(start, count);
  coins.redraw();
}

/** The frame's triangles, drawn twice so what was just hidden, shown or ranged is as it's left. */
function trianglesNow(lab: Lab): number {
  countedFrame(lab);
  return countedFrame(lab).triangles;
}

/** The coins' triangles in the frame as they stand, and drawn whole (their hoard shown), from the door with the camera
 *  on the chest: the frame with them against the frame without them. `canary`: every coin drawn. */
async function coinsDrawn(lab: Lab, chestAt: Spot, canary: boolean): Promise<{ drawn: number; whole: number }> {
  const toChest = Math.atan2(chestAt[0] - G.player.pos.x, chestAt[1] - G.player.pos.z);
  G.player.place(G.player.pos.clone(), toChest);
  faceCamera(toChest);
  await lab.step(TURN);
  const { hoard, coins } = hoardAndCoins();
  const { start, count } = coins.geometry.drawRange, hoardShown = hoard.visible;
  // (the sun's map drawn every frame: drawn every other, its casters' triangles are in one frame and not the next)
  const turns = RUST.tune.shadowTurns;
  RUST.tune.shadowTurns = 0;
  try {
    if (canary) {
      hoard.visible = true;
      rangeOf(coins, 0, Infinity);
    }
    const asTheyStand = trianglesNow(lab);
    coins.visible = false;
    const drawn = asTheyStand - trianglesNow(lab);
    hoard.visible = true;
    const without = trianglesNow(lab);
    coins.visible = true;
    rangeOf(coins, 0, Infinity);
    return { drawn, whole: trianglesNow(lab) - without };
  } finally {
    coins.visible = true;
    hoard.visible = hoardShown;
    rangeOf(coins, start, count);
    trianglesNow(lab);
    RUST.tune.shadowTurns = turns;
  }
}

/** How far the lid stands turned (rad) with him stood at `spot` of the chest's room, on the floor he's on (the lid
 *  called `name`, facing `facing`). */
async function lidWith(lab: Lab, [x, z]: Spot, name = 'chest-lid', facing = 0): Promise<number> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, G.player.pos.y, z), facing);
  await lab.step(SWING);
  const lid = G.scene.getObjectByName(name);
  if (!lid) throw new Error(`lab: village: no ${name} in the scene`);
  return Math.abs(lid.rotation.x);
}

/** How far the candle's flame stands grown (of 1) with him stood at `spot`. */
async function flameWith(lab: Lab, [x, z]: Spot): Promise<number> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), 0);
  await lab.step(SWING);
  const flame = G.scene.getObjectByName('candle-flame');
  if (!flame?.parent) throw new Error('lab: village: no candle-flame in the scene');
  return flame.parent.scale.x;
}

/** The candle out far off, lit at the chronicle's stand, out again as he leaves. */
export async function candleLightsNear(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const standBy = villageObject('chronicle')?.stand;
  if (!standBy) throw new Error('lab: village: no chronicle to stand by');
  const before = await flameWith(lab, FAR_OFF);
  const near = await flameWith(lab, canary ? FAR_OFF : standBy);
  const after = await flameWith(lab, FAR_OFF);
  const line = `candle's flame (of 1): far off ${before.toFixed(2)}, at its stand ${near.toFixed(2)}, `
    + `walked off ${after.toFixed(2)}`;
  const problems: string[] = [];
  if (before > FLAME_OUT) problems.push(`${line}: burning with him far off`);
  if (near < FLAME_LIT) problems.push(`${line}: stays out as he comes to it`);
  if (after > FLAME_OUT) problems.push(`${line}: stays lit as he leaves`);
  if (canary) return { lines: [line], problems: [], caught: problems.length > 0, moments: [] };
  return { lines: [line], problems, caught: null, moments: [] };
}

/** The hall's own chest, on its porch (the same stash as the house's): its
 * lid shut with him far off, open at its stand,
 *  shut again once he's gone; pictured open from behind him as the player sees it. `canary` keeps him far off at the
 *  reading where it should be open. */
export async function hallChestOpensNear(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const chest = villageObject('hallchest');
  const standBy = chest?.stand;
  if (!chest || !standBy) throw new Error('lab: village: no hall chest to stand by');
  if (chest.use !== 'stash') throw new Error(`lab: village: the hall's chest uses ${chest.use}, not the stash`);
  const toChest = Math.atan2(chest.at[0] - standBy[0], chest.at[1] - standBy[1]);
  const before = await lidWith(lab, FAR_OFF, 'hall-chest-lid');
  const near = await lidWith(lab, canary ? FAR_OFF : standBy, 'hall-chest-lid', toChest);
  faceCamera(toChest);
  await lab.step(TURN);
  const moments = canary ? [] : [await lab.screen('village: the hall chest, lid open, from behind him')];
  const after = await lidWith(lab, FAR_OFF, 'hall-chest-lid');
  const line = `the hall's chest's lid (rad): far off ${before.toFixed(2)}, at its stand ${
    near.toFixed(2)
  }, walked off ${
    after.toFixed(2)
  }`;
  const problems: string[] = [];
  if (before > SHUT_TO) problems.push(`${line}: open with him far off`);
  if (near < OPEN_FROM) problems.push(`${line}: stays shut as he comes to it`);
  if (after > SHUT_TO) problems.push(`${line}: stays open as he leaves`);
  if (canary) return { lines: [line], problems: [], caught: problems.length > 0, moments };
  return { lines: [line], problems, caught: null, moments };
}

/** The hero's stash half filled with copies of a piece he wears, as a stash with coins in its chest shows them; puts
 *  it back as it was. An empty stash's chest shows no coins (since de4a5ce52), and the lab's hero has none stored:
 *  read so, the open chest's coins were none, and the check failed on a chest drawn right. */
function halfStash(): () => void {
  const kept = G.profile.stash;
  const worn = Object.values(G.profile.equipped).find((item): item is Item => Boolean(item));
  if (!worn) throw new Error('lab: village: the hero wears nothing to copy into his stash');
  const count = Math.ceil(RUN.stores.stash / 2);
  G.profile.stash = Array.from({ length: count }, (_, i) => ({ ...structuredClone(worn), id: `lab-hoard-${i}` }));
  return () => { G.profile.stash = kept; };
}

/** The lid shut with him in at its room's door, open at the chest's stand, shut again as he goes back to the door. */
export async function chestOpensNear(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const chest = villageObject('chest');
  const standBy = chest?.stand;
  if (!chest?.room || !standBy) throw new Error('lab: village: no chest in a house to stand by');
  const [x, z] = chest.at;
  const out = Math.hypot(standBy[0] - x, standBy[1] - z);
  const atDoor: Spot = [x + ((standBy[0] - x) / out) * AT_DOOR, z + ((standBy[1] - z) / out) * AT_DOOR];
  const putBack = halfStash();
  let before = 0, near = 0, after = 0;
  let coins = { drawn: 0, whole: 0 };
  let coinsOpen = 0;
  try {
    await goInto(lab, chest.room);
    try {
      before = await lidWith(lab, atDoor);
      coins = await coinsDrawn(lab, chest.at, canary);
      near = await lidWith(lab, canary ? atDoor : standBy);
      // (and with the lid open they're drawn: a range that came back from none must reach the engine too)
      coinsOpen = (await coinsDrawn(lab, chest.at, false)).drawn;
      after = await lidWith(lab, atDoor);
    } finally {
      await goOut(lab);
    }
  } finally {
    putBack();
  }
  const read = (turn: number): string => turn.toFixed(2);
  const line = `chest's lid (rad), in his house: in at the door ${read(before)}, at its stand ${read(near)}, `
    + `back at the door ${read(after)}; under the shut lid ${coins.drawn} of its coins' ${coins.whole} triangles `
    + `drawn, ${coinsOpen} with it open`;
  if (coins.whole < COINS_WHOLE) throw new Error(`lab: village: the chest's coins aren't in the frame: ${line}`);
  const coinsSeen = coins.drawn > MOST_UNDER_LID;
  const problems: string[] = [];
  if (before > SHUT_TO) problems.push(`${line}: open with him at the door`);
  if (near < OPEN_FROM) problems.push(`${line}: stays shut as he comes to it`);
  if (after > SHUT_TO) problems.push(`${line}: stays open as he leaves`);
  // (the canary's two plants, each to be found: the lid kept shut at its stand, and every coin drawn)
  if (canary) return { lines: [line], problems: [], caught: problems.length > 0 && coinsSeen, moments: [] };
  if (coinsSeen) problems.push(`${line}: its coins drawn where none can be seen`);
  // (a stash half full shows its coins with the lid open)
  if (coinsOpen <= 0) problems.push(`${line}: no coins drawn in the open chest`);
  return { lines: [line], problems, caught: null, moments: [] };
}
