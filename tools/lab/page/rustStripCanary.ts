// `lab houserule`'s strip canary: a room seen into from outside, his sight let out through the hall's side walls as
// through their windows, read for its walls opened on ground past the room he sees through it (`rustRoomStrips.ts`).
// From play the strips were the terrace past a side wall, seen out of its window. His sight stops at a room's walls
// now ("the character will see closest interior walls, but not the wall behind it"), so with that alone there was no
// ground past the room he saw, and the canary's plant (`rust.wallsSeenIn` 0) read 25 pixels: under `STRIP_MOST`,
// missed on every view. Let out, the guard (`SEEN_IN`, the engine's `crosses`) must hold, and the plant must break it.
import type { Lab, Pictured } from './lab';
import { STRIP_MOST } from './rustRoomStrips';
import { readView, RULE_VIEWS, STRIP_VIEW } from './rustHouseRule';
import { sightWalls, type SightWall } from '../../../src/core/sight';
import { HALL, TERRACE } from '../../../src/data/village';
import { RUST } from '../../../src/engine';
import { G } from '../../../src/state';

/** Whether `wall` is one of the hall's two side walls, which the sight stops at whole. */
function hallSide(wall: SightWall): boolean {
  const sides = [TERRACE.x - HALL.half, TERRACE.x + HALL.half];
  return wall.x0 === wall.x1 && sides.includes(wall.x0) && wall.z0 === HALL.wall;
}

/** The village's sight with the hall's side walls taken out, as if he saw out of their windows, while `read` runs. */
async function withWindows<T>(read: () => Promise<T>): Promise<T> {
  const sight = G.arena.village.sight;
  sightWalls(sight.walls.filter((wall) => !hallSide(wall)), sight.hall, sight.roofs, sight.doors);
  try {
    return await read();
  } finally {
    sightWalls(sight.walls, sight.hall, sight.roofs, sight.doors);
  }
}

/** The pixels the strip view reads opened past the room, his sight let out through the side walls, and its pictures. */
async function stripPixels(lab: Lab): Promise<[number, Pictured[]]> {
  const view = RULE_VIEWS.find((each) => each.name === STRIP_VIEW)!;
  const [read, pictures] = await withWindows(() => readView(lab, view));
  return [read.strips?.pixels ?? 0, pictures];
}

/** What the strip canary read: its problems, their pictures, and a line of both readings. */
export interface StripCanaryRead {
  problems: string[];
  moments: Pictured[];
  line: string;
}

/** The strip view held with his sight let out (the guard must hold: no more than `STRIP_MOST`), and with the plant
 *  (`rust.wallsSeenIn` 0: more than that must be read). Each that fails is a problem, its pictures with it. */
export async function stripCanary(lab: Lab): Promise<StripCanaryRead> {
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const [guarded, guardedPictures] = await stripPixels(lab);
  if (guarded > STRIP_MOST) {
    problems.push(`a room's walls, his sight let out of its side walls, opened past the room: ${guarded} pixels`);
    moments.push(...guardedPictures);
  }
  let planted = 0;
  RUST.tune.wallsSeenIn = 0;
  try {
    let plantedPictures: Pictured[];
    [planted, plantedPictures] = await stripPixels(lab);
    if (planted <= STRIP_MOST) {
      problems.push(
        `canary: a room's walls read by their terrace's floor, only ${planted} pixels read opened past the room`
      );
      moments.push(...plantedPictures);
    }
  } finally {
    RUST.tune.wallsSeenIn = 1;
  }
  const line = `his sight let out of the hall's side walls, its walls opened past the room: ${guarded} pixels, `
    + `${planted} with them read by their terrace's floor (the most: ${STRIP_MOST})`;
  return { problems, moments, line };
}
