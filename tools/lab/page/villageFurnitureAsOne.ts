// `lab village`'s Homestead furniture laid as one (`furniture/world/furnitureAsOne.ts`): the living room from above,
// drawn at one moment of the game with its still pieces laid as one a look, then each drawn on its own (as Arrange
// holds them), then laid as one again. The frames must be the same (0.1% of the pixels at most), with fewer draws
// laid as one; what it lays is said (its merges, the meshes they hide). `canary` hides the War Table in the frame
// laid as one, which must read as a change.
import type { Lab, Pictured } from './lab';
import type { Canvas } from './light';
import { G } from '../../../src/state';
import { holdAdaptation } from '../../../src/core/renderer';
import { writeHome } from '../../../src/game/rooms';
import { furnitureNode } from '../../../src/furniture/world/furniture';
import { furnitureAsOneSaid, holdFurnitureApart } from '../../../src/furniture/world/furnitureAsOne';
import { goInto, goOut, standAt } from './decorStand';
import { changedShare, countedFrame, type Counted } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** where he stands in the living room, and how he faces (m, rad): its middle, the room before him from above */
const STAND = { x: 0, z: 0.5, facing: Math.PI };
/** the frames drawn before one is read: the engine shows a mesh's `visible` a frame late */
const DRAWS_BEFORE = 3;
/** the most of the frame laid as one may differ from it drawn piece by piece (a share of its pixels) */
const MOST_APART = 0.001;
/** the least the canary's hidden table must change (a share of the frame's pixels) */
const CANARY_LEAST = 0.005;

/** The frame drawn now, after `DRAWS_BEFORE` draws at one moment of the game, counted. */
function settledFrame(lab: Lab): Counted {
  for (let draw = 0; draw < DRAWS_BEFORE; draw++) countedFrame(lab);
  return countedFrame(lab);
}

/** A frame's share of pixels apart from `one`'s, as a line's words. */
function apartWords(one: Canvas, other: Canvas): string {
  return `${(changedShare(one, other) * 100).toFixed(2)}% of its pixels apart`;
}

/** The frame laid as one, the War Table hidden from it while `canary`. */
function joinedFrame(lab: Lab, canary: boolean): Counted {
  const table = furnitureNode('war');
  const shown = table.visible;
  if (canary) table.visible = false;
  try {
    return settledFrame(lab);
  } finally {
    table.visible = shown;
  }
}

/** The living room's furniture laid as one against each piece drawn on its own. */
export async function furnitureLaidAsOne(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await goInto(lab, 'home');
  await standAt(lab, STAND.x, STAND.z, STAND.facing, 'top');
  holdAdaptation(true);
  try {
    const laid = furnitureAsOneSaid();
    const joined = joinedFrame(lab, canary);
    holdFurnitureApart(true);
    const apart = settledFrame(lab);
    holdFurnitureApart(false);
    writeHome();
    const again = settledFrame(lab);
    const share = changedShare(joined.canvas, apart.canvas);
    lines.push(`laid as one: ${laid.merged} merges of ${laid.hidden} meshes; ${joined.draws} draws, `
      + `${joined.triangles} triangles; drawn apart ${apart.draws} draws, ${apart.triangles} triangles`);
    lines.push(`the frames: laid as one against apart ${apartWords(joined.canvas, apart.canvas)}, laid as one `
      + `again ${apartWords(again.canvas, apart.canvas)}`);
    moments.push(await lab.screen('living room laid as one'));
    if (laid.merged === 0) problems.push('nothing of the living room\'s furniture was laid as one');
    if (joined.draws >= apart.draws) problems.push(`laid as one drew ${joined.draws} times, apart ${apart.draws}`);
    if (changedShare(again.canvas, apart.canvas) > MOST_APART) {
      problems.push(`laid as one again, the frame is ${apartWords(again.canvas, apart.canvas)} from it drawn apart`);
    }
    const caughtNow = share > CANARY_LEAST;
    if (!canary && share > MOST_APART) {
      problems.push(`laid as one, the frame is ${apartWords(joined.canvas, apart.canvas)}`);
    }
    return { lines, problems, caught: canary ? caughtNow : null, moments };
  } finally {
    holdAdaptation(false);
    holdFurnitureApart(false);
    if (G.arena.room) await goOut(lab);
  }
}
