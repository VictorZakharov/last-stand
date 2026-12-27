// `lab village`'s check of the boxes the culls go by: what stands behind a building is judged by the box each part
// had as it was first read (`world/behindWalls.ts`), so a part that moves and doesn't say so (`onTheMove`,
// `standsElsewhere`) is left out by where it used to stand. As the Trials' ruins wake, fifteen stones fly from the
// ground into the gate's arch: untold, 19 of the stair's parts stood up to 9.4 m out of their boxes. Here the ruins
// sleep, wake and sleep again, and every part's box as kept is held to where it stands; awake, the frame looking at
// the gate from the path at each side of the hall is held to the frame drawn whole. The hall's chest is read open
// too, the hero stood at it: its lid and its hoard stood up to 0.84 m out of the box kept of it. What isn't drawn
// (the hoard under a shut lid) isn't read. `canary` moves one of the stones and tells nobody.
import type { Lab } from './lab';
import { boundsOf, Box3, type Node, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { CRACK } from '../../../src/data/sunkenTrials';
import { doorwayBounds, partsBehind } from '../../../src/world/behindWalls';
import { holdCullsOff } from '../../../src/world/culls';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';
import { viewMode } from '../../../src/core/renderer';
import { viewBy } from './villageHallCull';
import { changedStill, MOST_CHANGED, type Stand, standOn } from './villageSweep';
import type { LightsChecked } from './villageLights';
import { villageObject } from '../../../src/game/village';

/** how far out of its kept box a part may stand (m) */
const MOST_OUT = 0.05;
/** the frames given to settle after a step */
const SETTLE = 20;
/** the two spots he looks at the gate from, on the paths round the hall's back corners (x, z) */
const BESIDE = [[-13, -32.5], [9.5, -32.5]] as const;
/** the frames the chest's lid is given to swing, and how far it must have turned (rad, of its 1.4) */
const SWING = 90;
const LID_OPEN = 1;
/** how far the canary moves a stone (m) */
const PLANTED = 2;

/** The village's own group: what the ruins' stair hangs under, right under the scene. */
function villageGroup(): Node {
  let at: Node | null = RUINS_WAKE.stair?.node ?? null;
  while (at?.parent && at.parent !== G.scene) at = at.parent;
  if (!at?.parent) throw new Error('lab: village: the ruins\' stair stands in no village');
  return at;
}

/** How far `box` reaches out of `kept` (m), 0 where it lies in it. */
function reachesOut(kept: Box3, box: Box3): number {
  return Math.max(0, kept.min.x - box.min.x, kept.min.y - box.min.y, kept.min.z - box.min.z,
    box.max.x - kept.max.x, box.max.y - kept.max.y, box.max.z - kept.max.z);
}

/** `part`'s name and those over it. */
function named(part: Node): string {
  const names: string[] = [];
  for (let at: Node | null = part; at?.parent; at = at.parent) names.unshift(at.name || 'unnamed');
  return names.join(' > ');
}

/** Whether `part` is shown, and what it hangs under. */
function isShown(part: Node): boolean {
  for (let at: Node | null = part; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** Every part drawn the culls ask about, with how far it stands out of the box they keep for it. */
function partsOut(village: Node): { part: Node; out: number }[] {
  const now = new Box3(), door = new Box3();
  return partsBehind(village, () => false).filter(({ part }) => isShown(part)).map(({ part, box }) => {
    boundsOf(part, now.makeEmpty(), true);
    // A doorway needs the part's full extent, including anything beneath the floor.
    const outsideDoorBox = reachesOut(doorwayBounds(part, door), now);
    now.min.y = Math.max(now.min.y, 0);
    now.max.y = Math.max(now.max.y, 0);
    return { part, out: Math.max(outsideDoorBox, reachesOut(box, now)) };
  });
}

/** The stand beside the hall at `at`, looking at the gate over the stair's head. */
function lookingAtGate(at: readonly [number, number]): Stand {
  const facing = Math.atan2(CRACK.x - at[0], CRACK.z - at[1]);
  return { name: `beside the hall at ${at.join(', ')}`, at, facing, above: false };
}

/** Every part's box held to where the part stands now, as `state` says what stands how. */
function readBoxes(village: Node, state: string, lines: string[], problems: string[]): void {
  const parts = partsOut(village).sort((one, two) => two.out - one.out);
  const wrong = parts.filter(({ out }) => out > MOST_OUT);
  lines.push(`${state}: ${parts.length} parts' boxes, ${wrong.length} stood out of theirs, `
    + `${parts[0].out.toFixed(3)} m at most (${named(parts[0].part)})`);
  for (const { part, out } of wrong) {
    problems.push(`${state}: ${named(part)} stands ${out.toFixed(2)} m out of the box the culls keep`);
  }
}

/** The hero stood at the hall's chest, its lid open. */
async function openChest(lab: Lab): Promise<void> {
  const chest = villageObject('hallchest'), lid = G.scene.getObjectByName('hall-chest-lid');
  if (!chest?.stand || !lid) throw new Error('lab: village: no hall chest to stand by');
  const [x, z] = chest.stand;
  const facing = Math.atan2(chest.at[0] - x, chest.at[1] - z);
  await standOn(lab, { name: 'at the hall\'s chest', at: chest.stand, facing, above: false });
  await lab.step(SWING);
  if (Math.abs(lid.rotation.x) < LID_OPEN) throw new Error('lab: village: the hall\'s chest never opened');
}

/** The ruins asleep, awake and asleep again, and the hall's chest open: every part's box as the culls keep it held to
 *  where the part stands. */
export async function cullBoxesHold(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const view = viewMode(), isOpen = RUINS_WAKE.isOpen;
  const lines: string[] = [], problems: string[] = [];
  const village = villageGroup();
  const stone = RUINS_WAKE.stair!.wake.lost[0].mesh;
  // (read once they sleep: a check before this one may leave them awake)
  const lay = new Vec3(NaN, NaN, NaN);
  let highest = 0, caught = false;
  try {
    await viewBy(lab, 'third');
    holdHour(12);
    for (const state of ['asleep', 'awake', 'asleep again']) {
      RUINS_WAKE.isOpen = () => state === 'awake';
      for (const at of BESIDE) {
        const stand = lookingAtGate(at);
        await standOn(lab, stand);
        await lab.step(SETTLE);
        if (state !== 'awake' || canary) continue;
        const changed = await changedStill(lab, stand.name, false);
        const said = `${stand.name}, the ruins awake: the culls changed ${(changed * 100).toFixed(4)}% of the frame`;
        lines.push(said);
        if (changed > MOST_CHANGED) problems.push(said);
      }
      if (state === 'asleep') lay.copy(stone.position);
      if (state === 'awake') highest = stone.position.distanceTo(lay);
      if (canary && state === 'awake') {
        // (every box read first, as a frame drawn would have: read after, the stone's was where it was moved to)
        partsBehind(village, () => false);
        stone.position.x += PLANTED;
        // (the village freezes what it builds: its place alone moves nothing)
        stone.updateMatrix();
        stone.updateMatrixWorld(true);
        caught = partsOut(village).some(({ part, out }) => part === stone && out > MOST_OUT);
      }
      readBoxes(village, `the ruins ${state}`, lines, problems);
    }
    await openChest(lab);
    readBoxes(village, 'the hall\'s chest open', lines, problems);
    // (a wake that moved nothing would hold every box)
    if (!(highest >= 1)) throw new Error(`lab: village: the gate's stone moved ${highest.toFixed(2)} m as it woke`);
  } finally {
    RUINS_WAKE.isOpen = isOpen;
    holdCullsOff(false);
    holdHour(null);
    await lab.step(2);
    await viewBy(lab, view);
  }
  return { lines, problems, caught: canary ? caught : null, moments: [] };
}
