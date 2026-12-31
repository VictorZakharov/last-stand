// `lab village --only objectsReached`: whether a hero sent to an object of the village by its name on the map, or by a
// click from afar, can walk to the spot he's sent to. From places all over the village, each object out of doors is
// asked where he'd use it from (`spotToUse`), and the way there (`walkPath`) is followed in short steps, each a place
// the walls leave him. Sent to the crypt's portal from about one start in four, he went to a spot behind its court's
// wall, with no way to it, and stood against the wall (met by `npm run stalls -- --walk-in`: his walk never ended).
// `canary` weighs a spot with no way to it by its straight line, as the game did, and must be caught.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { VILLAGE_OBJECTS, type VillageObject } from '../../../src/data/village';
import { spotToUse } from '../../../src/game/village';
import * as walks from '../../../src/world/walkPath';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { groundHeight } from '../../../src/world/ground';

/** the starts: a square of the village this wide either side of its middle, one every so far (m) */
const STARTS = { half: 24, apart: 12 };
/** how far apart the way's places are tried (m), and the share of his body the walls must leave there: the way's own
 *  margin is on its grid's cells, and its straight last step may pass nearer */
const STEP = 0.15;
const BODY = 0.85;
/** how far the walls may move him off a place he can stand at (m) */
const STANDS = 0.05;
/** how many of an object's bad starts are said */
const SAID_MOST = 3;

/** What the check found, as the village's checks report it. */
interface Checked { lines: string[]; problems: string[]; caught: boolean | null }

/** The first place on the hero's way to `spot` the walls don't leave him, or null. */
function blockedAt(spot: [number, number]): [number, number] | null {
  const { pos, radius } = G.player;
  let [fromX, fromZ] = [pos.x, pos.z];
  for (const [toX, toZ] of walks.walkPath(fromX, fromZ, spot[0], spot[1], radius)) {
    const steps = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / STEP);
    for (let step = 1; step <= steps; step++) {
      const x = fromX + ((toX - fromX) * step) / steps;
      const z = fromZ + ((toZ - fromZ) * step) / steps;
      if (!G.arena.wall.standsIn(x, z, radius * BODY, STANDS)) return [x, z];
    }
    [fromX, fromZ] = [toX, toZ];
  }
  return null;
}

/** Where a hero can stand on the village's ground, over the square of `STARTS`. */
function startsRound(): [number, number][] {
  const starts: [number, number][] = [];
  for (let x = -STARTS.half; x <= STARTS.half; x += STARTS.apart) {
    for (let z = -STARTS.half; z <= STARTS.half; z += STARTS.apart) {
      const { x: homeX, z: homeZ } = G.player.pos;
      if (walks.stands(x, z, G.player.radius) && walks.reaches(homeX, homeZ, x, z, G.player.radius))
        starts.push([x, z]);
    }
  }
  return starts;
}

const said = ([x, z]: [number, number]): string => `(${x.toFixed(1)}, ${z.toFixed(1)})`;

/** Each object's starts whose way is blocked, said; how many objects had one. */
function blockedWays(objects: VillageObject[], starts: [number, number][]): string[] {
  const { player } = G;
  const home = player.pos.clone();
  const blocked: string[] = [];
  for (const object of objects) {
    const bad: string[] = [];
    for (const start of starts) {
      player.pos.set(start[0], groundHeight(...start), start[1]);
      if (Math.hypot(start[0] - object.at[0], start[1] - object.at[1]) < object.reach) continue;
      const spot = spotToUse(object);
      const met = blockedAt(spot);
      if (met) bad.push(`from ${said(start)} to ${said(spot)}, a wall at ${said(met)}`);
    }
    if (bad.length) {
      const said = bad.slice(0, SAID_MOST).join('; ');
      blocked.push(`${object.id}: ${bad.length} of ${starts.length} starts have no way: ${said}`);
    }
  }
  player.place(new Vec3(home.x, home.y, home.z), 0);
  return blocked;
}

/** Every object out of doors walked to from all over the village, on its walls alone (nothing is stepped). */
export async function objectsReached(lab: Lab, canary: boolean): Promise<Checked> {
  await lab.step(2);
  const starts = startsRound();
  const objects = VILLAGE_OBJECTS.filter((object) => !object.room);
  if (starts.length < 8) throw new Error(`objectsReached: only ${starts.length} places to start from`);
  const lines = [`${objects.length} objects out of doors, each walked to from ${starts.length} places`];
  if (canary) {
    walks.WAY_CANARY.straight = true;
    try {
      const planted = blockedWays(objects, starts);
      return { lines: [...lines, ...planted], problems: [], caught: planted.length > 0 };
    } finally {
      walks.WAY_CANARY.straight = false;
    }
  }
  return { lines, problems: blockedWays(objects, starts), caught: null };
}
