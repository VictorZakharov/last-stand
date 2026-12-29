// `lab houselook`: the village's cottages from cameras that never move, by day and by night, so a change to how they
// are built is seen side by side with what stood there before (`--ab`), with each frame's draws and triangles by the
// engine's own counts. The cameras are laid out in each cottage's own frame (x across its face, z out of its door), so
// a house moved or added is pictured without a word here. `ways` walks a body in to every door and round every
// house's front, which nothing stood outside may block.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { COTTAGES, type Cottage, type Spot } from '../../../src/data/village';
import { HOUSES, ROOM_IDS } from '../../../src/data/houses';
import { footpathOf } from '../../../src/world/villagePlan';
import { holdHour } from '../../../src/game/clock';
import { holdAdaptation } from '../../../src/core/renderer';
import { resolveWorld } from '../../../src/world/collision';
import { toLobby } from './hallMoves';
import { tileOf } from './hallGlow';
import { countedFrame, viewBy } from './villageHallCull';

/** Houses, viewpoints and hours to compare, with an optional blocked path. */
export interface HouseLookOptions {
  /** only these houses (a room's id, or a cottage's index); all of them when empty */
  houses: string[];
  /** only these cameras; all of them when empty */
  views: string[];
  /** the hours pictured; eleven in the morning and midnight when empty */
  hours: number[];
  /** something stood in every path before they're walked, which must be caught */
  canary: boolean;
}

/** A camera on a cottage: its eye and what it looks at in the cottage's frame (m, before its size), where the hero
 *  stands (z out from the door), or the game's own view from above. */
interface HouseCamera {
  name: string;
  eye?: [number, number, number];
  at?: [number, number, number];
  hero: [number, number];
}

const CAMERAS: readonly HouseCamera[] = [
  { name: 'front', eye: [2.2, 2.3, 10.5], at: [0, 1.9, 0], hero: [3.4, 6.4] },
  { name: 'corner', eye: [-7.6, 3.2, 8.2], at: [0, 1.9, 0], hero: [-1.6, 6.2] },
  { name: 'eyes', eye: [0.9, 1.7, 6.2], at: [-0.3, 1.75, 2.3], hero: [0, 9] },
  { name: 'end', eye: [9.2, 2.6, 4.6], at: [0, 2.0, 0], hero: [2.2, 6.4] },
  { name: 'over', eye: [0, 13, 12], at: [0, 1, 0.8], hero: [0, 5.4] },
  // (the game's own view from above, its roofs as it thins them)
  { name: 'top', hero: [0, 5.4] },
];
const HOURS = [11, 0];
/** frames the light and the grass are given to settle at a stand */
const SETTLE = 40;
/** a hero's body (m), how far aside of its path one may be pushed, and how long a step along it is */
const BODY = 0.4;
const ASIDE = 0.25;

/** (x, y, z) of `c`'s frame in the world. */
function placed(c: Cottage, x: number, y: number, z: number): Vec3 {
  const cos = Math.cos(c.facing), sin = Math.sin(c.facing), s = c.size;
  return new Vec3(c.x + (x * cos + z * sin) * s, y * s, c.z + (z * cos - x * sin) * s);
}

/** Cottage `index`'s name: its house's id, or its place in the list. */
function nameOf(index: number): string {
  return ROOM_IDS.find((id) => HOUSES[id].cottage === index && !HOUSES[id].within) ?? `cottage${index}`;
}

/** Every footpath stood on from its road to its door: a line for them all, and where a body is pushed aside. */
function pathsWalked(canary: boolean): { line: string; problems: string[] } {
  const problems: string[] = [], planted = [];
  let stood = 0;
  for (const [index, c] of COTTAGES.entries()) {
    const path = footpathOf(c);
    if (!path) continue;
    const middle = path[Math.floor(path.length / 2)];
    if (canary) {
      planted.push({ x: middle[0] + 0.1, z: middle[1], r: 0.4, h: 1 });
      G.arena.obstacles.push(planted[planted.length - 1]);
    }
    // (its first point is the door's face: he stands before the step)
    const clear = path.filter(([x, z]: Spot) => Math.hypot(x - path[0][0], z - path[0][1]) > 0.7);
    for (const [x, z] of clear) {
      const body = { x, z };
      resolveWorld(body, BODY);
      stood++;
      if (Math.hypot(body.x - x, body.z - z) > ASIDE) {
        problems.push(`houselook: ${nameOf(index)}'s path is blocked at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        break;
      }
    }
  }
  for (const circle of planted) G.arena.obstacles.splice(G.arena.obstacles.indexOf(circle), 1);
  return { line: `${stood} places stood on along the houses' paths: ${problems.length} paths blocked`, problems };
}

/** The houses' paths walked, then each house asked for from each camera at each hour. */
export async function lookAtHouses(lab: Lab, options: HouseLookOptions): Promise<Report> {
  const houses = COTTAGES.map((c, index) => ({ c, name: nameOf(index), index }))
    .filter(({ name, index, c }) => (options.houses.length
      ? options.houses.includes(name) || options.houses.includes(String(index)) : c.wingOf === undefined));
  const cameras = CAMERAS.filter(({ name }) => !options.views.length || options.views.includes(name));
  if (!houses.length || !cameras.length) throw new Error('lab: houselook: no such house or camera');
  if (G.mode !== 'menu') await toLobby(lab);
  const walked = pathsWalked(options.canary), lines = [walked.line], moments: Pictured[] = [];
  if (options.canary) {
    const caught = walked.problems.length > 0;
    return { text: `${walked.line}\ncanary: ${caught ? 'caught' : 'missed'}`,
      problems: caught ? [] : ['houselook: the canary was missed'], moments };
  }
  try {
    // (the ask for a report after a slow boot lies over the roofs)
    document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
    // Let the village title clear the front of the house before taking the first view.
    await lab.step(240);
    for (const camera of cameras) {
      await viewBy(lab, camera.eye ? 'third' : 'top');
      for (const hour of options.hours.length ? options.hours : HOURS) {
        holdHour(hour);
        for (const { c, name } of houses) {
          const hero = placed(c, camera.hero[0], 0, camera.hero[1]);
          G.player.walkTo = null;
          G.player.place(hero, Math.atan2(c.x - hero.x, c.z - hero.z));
          await lab.step(SETTLE);
          holdAdaptation(true);
          const draw = () => {
            if (camera.eye) {
              G.camera.position.copy(placed(c, ...camera.eye));
              G.camera.lookAt(placed(c, ...camera.at!));
              G.camera.updateMatrixWorld(true);
            }
            return countedFrame(lab);
          };
          // (drawn once first: the grass and the culls are laid out for the camera as it was)
          draw();
          const shown = draw();
          const label = `${name} ${camera.name} at ${hour}h`;
          moments.push({ label, tiles: [tileOf(camera.name, shown.canvas)], notes: [] });
          lines.push(`${label}: ${shown.draws} draws, ${shown.triangles} triangles`);
          holdAdaptation(false);
        }
      }
    }
  } finally {
    holdAdaptation(false);
    holdHour(null);
  }
  return { text: lines.join('\n'), problems: walked.problems, moments };
}
