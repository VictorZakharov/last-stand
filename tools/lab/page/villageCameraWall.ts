// `lab village`'s camera with a wall behind or beside him (from play, "being behind obstacle - this is not useful...
// I should see more"): over the shoulder, on the square, in the hall and on its portico, his back to what's built and
// then along it, a line from his chest to the camera must meet no wall of the village. Stood behind it, the wall
// dissolved in a small window round him and the rest of the frame was black. `canary` lets the boom stand behind
// what's built, as it did. Pulled in close, the camera must leave him whole and in the frame: stood at his shoulder a
// hand's breadth off, what it showed was a slice of his back, cut by the near plane (from play, "if you stopped moving
// cam through walls, you need to make sure it looks good at all angles"); the canary leaves it there too. Each spot
// the camera came close at is pictured, as no count says it looks good.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import {
  boomKeepsShoulder, boomStandsBehind, cameraTargetBoom, faceCamera, lookBy, zoomBy,
} from '../../../src/core/renderer';
import { hideBodyNearCamera } from '../../../src/entities/viewModel';
import { HIDDEN_LAYER } from '../../../src/core/layers';
import { CAMERA } from '../../../src/data/balance';
import { HALL, TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { resolveWorld } from '../../../src/world/collision';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

type Moment = LightsChecked['moments'][number];

/** where he's walked out from, each way round to what's built */
const FROM = [
  { name: 'the square', x: 0, z: 0 },
  { name: 'the hall', x: TERRACE.x, z: (HALL.inFront + HALL.daisZ) / 2 },
  { name: 'the portico', x: TERRACE.x - 4, z: HALL.door + 2 },
  { name: 'just inside the door', x: TERRACE.x + 0.4, z: HALL.inFront - 0.6 },
];
/** where he's stood and turned right round, where the lintel and the door's leaves are over and beside him (from play,
 *  the frame all stippled by the wall the camera stood through, jerking back and forth) */
const IN_THE_DOORWAY: readonly (readonly [number, number])[] = [
  [TERRACE.x, HALL.door],
  [TERRACE.x - 0.8, HALL.inFront - 0.2],
  [TERRACE.x + 0.8, HALL.inFront - 0.2],
  [TERRACE.x, HALL.inFront - 1],
  [TERRACE.x, HALL.door + 0.6],
];
/** how far down he looks there (rad under the horizon): the view's own, at the fountain from the door, at his feet
 *  (from play, in the hall's door looking down at the square: the camera inside him, his arms seen from within) */
const LOOKS_DOWN = [CAMERA.third.pitch, 0.6, 1];
/** the angles he's walked out along, and the frames given for the camera to settle */
const WAYS = 8;
const SETTLE = 60;
/** the height of his chest (m), how far short of the wall he stands (m), and the most he's walked out (m) */
const CHEST = 1.3;
const SHORT_OF_WALL = 0.8;
const FURTHEST = 60;
/** how far apart two floors are one level (m) */
const SAME_LEVEL = 0.2;
/** how far from his middle line his body reaches (m), and his height's points read on that line (m) */
const BODY_REACH = 0.28;
const BODY_POINTS = [0.3, 0.9, 1.3, 1.65];
/** the height of his crown (m), the least of him over the frame's foot that shows who it is; how near him the camera
 *  comes to be pictured (m), and the most pictures */
const HEAD = 1.85;
const CLOSE = 2.5;
const MOST_PICTURES = 18;
/** the frames the settled camera is watched over, and the most it may move in one (m): from play, "camera starts to
 *  jerk back and forth, never settling" */
const WATCHED = 20;
const MOST_A_FRAME = 0.02;
/** which way he's turned, from facing back the way he came: his back to the wall, then along it */
const TURNS = [{ name: 'backed', by: 0 }, { name: 'along', by: Math.PI / 2 }];

/** What came of the spots. */
export interface Read {
  /** whether the wall of this name isn't drawn now */
  isGone(name: string): boolean;
  behind: number;
  behindAt: string[];
  spots: number;
  cutting: number;
  headOut: number;
  headHidden: number;
  unsteady: string[];
  moments: Moment[];
}

/** how far short of the camera the lines to it end (m): what stands at its back hides nothing */
const EYE_OFF = 0.15;
const boomOf = (point: Vec3): number => G.camera.position.distanceTo(point);

/** How far his body's nearest point stands past the near plane (m); under 0, the plane cuts him. */
function clearOfNear(): number {
  const { x, y, z } = G.player.obj.position;
  const look = G.camera.getWorldDirection(new Vec3());
  const body = new Vec3();
  let least = Infinity;
  for (const up of BODY_POINTS) {
    body.set(x, y + up, z).sub(G.camera.position);
    least = Math.min(least, body.dot(look) - BODY_REACH - G.camera.near);
  }
  return least;
}

/** Whether any of his head's meshes is on the layer no camera draws: by the camera's nearness to his neck alone, over
 *  his head by a wall his head and body went, his arms left, as a broken view through the eyes (#601). */
function headHidden(): boolean {
  let hidden = false;
  G.player.model.joints!.neck.traverse((object) => {
    if ((object as Mesh).isMesh && object.layers.isEnabled(HIDDEN_LAYER)) hidden = true;
  });
  return hidden;
}

/** Whether his head is drawn inside the frame. */
function headInFrame(): boolean {
  const { x, y, z } = G.player.obj.position;
  const head = new Vec3(x, y + HEAD, z).project(G.camera);
  return Math.abs(head.x) <= 1 && Math.abs(head.y) <= 1;
}

/** Where the way out from `from` at `angle` ends, short of what's built; null if it meets nothing, or ends on another
 *  level (from the terrace's height it flies over the palisade, to where he never walks). */
export function wallAlong(from: { x: number; z: number }, angle: number, foliage = false): Vec3 | null {
  const start = new Vec3(from.x, groundHeight(from.x, from.z) + CHEST, from.z);
  const end = start.clone().add(new Vec3(Math.sin(angle) * FURTHEST, 0, Math.cos(angle) * FURTHEST));
  const hit = { point: new Vec3(), normal: new Vec3(), t: 0, stone: false, name: '' };
  if (!G.arena.wall.cast(start, end, hit, foliage)) return null;
  const reach = hit.point.distanceTo(start) - SHORT_OF_WALL;
  const x = from.x + Math.sin(angle) * reach;
  const z = from.z + Math.cos(angle) * reach;
  const floor = groundHeight(x, z);
  if (Math.abs(floor - groundHeight(from.x, from.z)) > SAME_LEVEL) return null;
  return new Vec3(x, floor, z);
}

/** The steps that move the camera, as the game says them while asked (none on a commit without them, an A/B's). */
const boomSaid = (renderer as Partial<typeof renderer>).BOOM_SAID;

/** How far each step moved the camera in the frame drawn last, all its moves together. */
function stepPushes(): Map<string, Vec3> {
  const pushes = new Map<string, Vec3>();
  const steps = boomSaid?.steps ?? [];
  for (let index = 1; index < steps.length; index++) {
    const { step, at } = steps[index];
    const push = pushes.get(step) ?? new Vec3();
    pushes.set(step, push.add(new Vec3(...at)).sub(new Vec3(...steps[index - 1].at)));
  }
  return pushes;
}

/** The step whose push changed the most between two frames. */
function stepChanged(before: Map<string, Vec3>, after: Map<string, Vec3>): string {
  const none = new Vec3();
  let most = 0;
  let name = '';
  for (const step of new Set([...before.keys(), ...after.keys()])) {
    const change = (before.get(step) ?? none).distanceTo(after.get(step) ?? none);
    if (change <= most) continue;
    most = change;
    name = step;
  }
  return name;
}

/** The most the camera moves in a frame while nothing else does (m), and the step that moved it so. */
async function mostMoved(lab: Lab): Promise<{ moved: number; step: string }> {
  const last = G.camera.position.clone();
  let most = { moved: 0, step: '' };
  if (boomSaid) boomSaid.on = true;
  try {
    let before: Map<string, Vec3> | undefined;
    await lab.step(WATCHED, undefined, () => {
      const pushes = stepPushes();
      const moved = G.camera.position.distanceTo(last);
      if (moved > most.moved) most = { moved, step: before ? stepChanged(before, pushes) : '' };
      last.copy(G.camera.position);
      before = pushes;
    });
  } finally {
    if (boomSaid) boomSaid.on = false;
  }
  return most;
}

/** The view turned to look `down` rad under the horizon: up as far as it goes, then down from there. */
export function lookDown(down: number): void {
  const { minPitch, maxPitch } = CAMERA.third;
  lookBy(0, -(maxPitch - minPitch) / CAMERA.lookSpeed);
  lookBy(0, (down - minPitch) / CAMERA.lookSpeed);
}

/** The boom wheeled to `length` m, as the mouse's wheel does. */
export function boomTo(length: number): void {
  // A second wheel-in at the minimum enters face inspection. Stop at the shoulder every time.
  const before = cameraTargetBoom();
  if (Math.abs(length - before) > 1e-6) zoomBy(Math.log(length / before) / Math.log(CAMERA.zoomStep));
  if (Math.abs(length - cameraTargetBoom()) > 1e-5) throw new Error('lab: could not set the shoulder camera distance');
}

/** Nothing read yet; `isGone` says which walls of the place aren't drawn, by name: he's seen through those. */
export const noSpotsRead = (isGone: Read['isGone'] = () => false): Read => ({
  isGone,
  behind: 0, behindAt: [], spots: 0, cutting: 0, headOut: 0, headHidden: 0, unsteady: [], moments: [],
});

/** The camera read with him stood at `at`, turned to `facing`, looking `down`, pictured if close and `pictures`;
 *  `foliage`: the wall's leaves hide him too (a battleground's thicket, which the camera keeps off). */
export async function readSpot(lab: Lab, read: Read, at: Vec3, facing: number, label: string,
  pictures: boolean, down: number = CAMERA.third.pitch, foliage = false): Promise<void> {
  const hit = { point: new Vec3(), normal: new Vec3(), t: 0, stone: false, name: '' };
  G.player.walkTo = null;
  G.player.place(at, facing);
  faceCamera(facing);
  lookDown(down);
  await lab.step(SETTLE);
  read.spots++;
  const { moved, step } = await mostMoved(lab);
  if (moved > MOST_A_FRAME) {
    read.unsteady.push(`${label} ${moved.toFixed(2)} m${step ? ` by its ${step} step` : ''}`);
  }
  const chest = G.player.obj.position.clone();
  chest.y += CHEST;
  const head = chest.clone();
  head.y += HEAD - CHEST;
  // (hidden when neither shows: a column's edge across his chest with his head and shoulder in view hides nothing)
  const eye = G.camera.position.clone().lerp(head, EYE_OFF / Math.max(boomOf(head), EYE_OFF));
  const behind = (from: Vec3): boolean => G.arena.wall.cast(from, eye, hit, foliage) && !read.isGone(hit.name);
  const hidden = behind(chest) && behind(head);
  if (hidden) {
    read.behind++;
    const met = hit.point.toArray().map((value) => value.toFixed(2)).join();
    const eyeAt = G.camera.position.toArray().map((value) => value.toFixed(2)).join();
    read.behindAt.push(`${label}, met at ${met}, the camera at ${eyeAt}`);
  }
  if (clearOfNear() < 0) read.cutting++;
  if (!headInFrame()) read.headOut++;
  if (headHidden()) read.headHidden++;
  const boom = G.camera.position.distanceTo(chest);
  if (pictures && (hidden || (boom < CLOSE && read.moments.length < MOST_PICTURES))) {
    read.moments.push(await lab.screen(label, [`boom ${boom.toFixed(2)} m`]));
  }
}

/** Every spot's camera read: by the walls each way out, and turned all round in the doorway. */
async function readSpots(lab: Lab, pictures: boolean): Promise<Read> {
  const read = noSpotsRead();
  for (const from of FROM) {
    for (let way = 0; way < WAYS; way++) {
      const angle = (way / WAYS) * Math.PI * 2;
      const at = wallAlong(from, angle);
      if (!at) continue;
      for (const turn of TURNS) {
        await readSpot(lab, read, at, angle + Math.PI + turn.by, `${from.name}, way ${way}, ${turn.name}`, pictures);
      }
    }
  }
  for (const [x, z] of IN_THE_DOORWAY) {
    const at = new Vec3(x, groundHeight(x, z), z);
    for (let way = 0; way < WAYS; way++) {
      const facing = (way / WAYS) * Math.PI * 2;
      for (const down of LOOKS_DOWN) {
        const label = `in the doorway ${x.toFixed(1)},${z.toFixed(1)}, way ${way}, down ${down}`;
        await readSpot(lab, read, at, facing, label, pictures, down);
      }
    }
  }
  return read;
}

/** Check from the floor plan as well as against the collision meshes. If a whole wall is missing from the
 *  latter, wallAlong can't pick a spot by it and readSpot can't see it. Try both sides wherever he can stand.
 *  Skip the short returns in the doorway, where the shoulder can legitimately look past the end of the wall. */
function cameraByPlan(): { spots: number; crossed: string[] } {
  const crossed: string[] = [];
  let spots = 0;
  const hero = G.player;
  lookDown(0);
  for (const { x0, z0, x1, z1 } of G.arena.village.sight.walls) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (length < 2) continue;
    for (const side of [-1, 1]) {
      const nx = side * (z1 - z0) / length;
      const nz = side * (x0 - x1) / length;
      for (const along of [0.3, 0.5, 0.7]) {
        const x = x0 + (x1 - x0) * along;
        const z = z0 + (z1 - z0) * along;
        const at = new Vec3(x + nx * 1.5, 0, z + nz * 1.5);
        const stand = at.clone();
        resolveWorld(stand, hero.radius);
        if (stand.distanceTo(at) > 0.01) continue;
        faceCamera(Math.atan2(nx, nz));
        // Settle the boom without drawing a frame for each stand, as in villageCameraInside.
        renderer.updateCamera(2, at, hero.model.height, groundHeight(at.x, at.z));
        const eye = G.camera.position;
        spots++;
        if ((eye.x - x) * nx + (eye.z - z) * nz <= 0) crossed.push(`${x.toFixed(2)},${z.toFixed(2)}`);
      }
    }
  }
  if (spots < G.arena.village.sight.walls.length) throw new Error(`lab: only ${spots} stands by village walls`);
  return { spots, crossed };
}

/** The camera stands on his side of what's built, and shows him. */
export async function cameraBeforeWalls(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'third');
  boomStandsBehind(false);
  boomKeepsShoulder(canary);
  hideBodyNearCamera(canary);
  try {
    const read = await readSpots(lab, !canary);
    let { behind } = read;
    if (canary) {
      boomStandsBehind(true);
      behind = (await readSpots(lab, false)).behind;
    }
    const { spots, cutting, headOut, headHidden: hidden, unsteady, moments } = read;
    if (spots < WAYS * 2) throw new Error(`lab: village: only ${spots} spots against a wall`);
    const line = `by the walls at ${spots} spots, over the shoulder: the camera behind one ${behind}, `
      + `its near plane through him ${cutting}, his crown out of the frame ${headOut}, his head hidden ${hidden}, `
      + `never settling `
      + `${unsteady.length}${unsteady.length ? ` (${unsteady.slice(0, 4).join(', ')})` : ''}`
      + `${read.behindAt.length ? ` (behind one: ${read.behindAt.join(', ')})` : ''}`;
    const plan = cameraByPlan();
    const checked = `village plan: camera crossed a wall at ${plan.crossed.length} of ${plan.spots} stands`
      + (plan.crossed.length ? ` (${plan.crossed.slice(0, 6).join(' / ')})` : '');
    const lines = [line, checked];
    if (canary) {
      const caught = behind > 0 && cutting > 0 && hidden > 0 && plan.crossed.length > 0;
      return { lines, problems: [], caught, moments: [] };
    }
    const problems = behind || cutting || headOut || hidden || unsteady.length ? [line] : [];
    if (plan.crossed.length) problems.push(checked);
    return { lines, problems, caught: null, moments };
  } finally {
    boomStandsBehind(false);
    boomKeepsShoulder(false);
    hideBodyNearCamera(false);
    await viewBy(lab, 'top');
  }
}
