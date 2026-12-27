// The arena's light rig and what readies a house's room under it, out of `arena.ts` so the lab's headless host
// (`tools/lab/headless/stage.mjs`) stages a room as the arena does with no village built: the shared sky and moon,
// a room's still shadows baked, its casters trimmed and its still parts merged, and a look's colours set.
import {
  DirectionalLight, Fog, HemisphereLight, Vec3, type Color, type OrthoCamera, type World,
} from '../engine/api/index.ts';
import { perfClock } from '../core/perfClock';
import { setAdaptScale } from '../core/renderer';
import { trimShadowCasters } from './culling';
import { pieceIn } from './pieceNamed';
import { bakeStaticShadows, type BiomeLook } from './props';
import { bakeStaticShadowsSteps } from './shadowBake';
import { mergeRoomSteps, type Room } from './rooms';

/** The moon's shadow: its map's size, the box it draws round the middle (m) and its biases. */
const MOON = { mapSize: 4096, reach: 34, near: 1, far: 90, bias: -0.0004, normalBias: 0.03 };

/** Where the sun's shadows are drawn: round (x, z), as far as `reach` (m). */
export interface SunBox { x: number; z: number; reach: number }

/** The sun (the moon) moved, from where its look has it about the middle, to light the box `sun` as it did that one. */
export function aimSun(moon: DirectionalLight, sun: SunBox | undefined): void {
  const { x, z, reach } = sun ?? { x: 0, z: 0, reach: MOON.reach };
  moon.target.position.set(x, 0, z);
  moon.position.x += x;
  moon.position.z += z;
  if (moon.shadow.viewOrigin) {
    moon.shadow.viewOrigin.x += x;
    moon.shadow.viewOrigin.z += z;
  }
  const box = moon.shadow.camera;
  if (box.right === reach) return;
  box.left = box.bottom = -reach;
  box.right = box.top = reach;
  box.updateProjectionMatrix();
}

/** The lights every place shares: the sky's two halves, the shadow-casting moon and the fog. */
export interface ArenaLights {
  scene: World;
  hemi: HemisphereLight;
  moon: DirectionalLight;
  fog: Fog;
}

/** The arena's sky, moon and fog made and put in `scene`; each place's look sets their colours (`setLookColours`). */
export function arenaLights(scene: World): ArenaLights {
  const hemi = new HemisphereLight();
  const moon = new DirectionalLight();
  moon.target.position.set(0, 0, 0);
  moon.castShadow = true;
  moon.shadow.mapSize.set(MOON.mapSize, MOON.mapSize);
  const box = moon.shadow.camera;
  box.left = -MOON.reach;
  box.bottom = -MOON.reach;
  box.right = MOON.reach;
  box.top = MOON.reach;
  box.near = MOON.near;
  box.far = MOON.far;
  moon.shadow.bias = MOON.bias;
  moon.shadow.normalBias = MOON.normalBias;
  scene.add(hemi, moon, moon.target);
  const fog = new Fog(0);
  scene.fog = fog;
  return { scene, hemi, moon, fog };
}

/** The moon's shadow camera as it's placed for a biome's `look` (the box it draws round the middle). */
export function shadowCameraFor(moon: DirectionalLight, look: BiomeLook, sun?: SunBox): OrthoCamera {
  const camera = moon.shadow.camera.clone();
  const { x, z, reach } = sun ?? { x: 0, z: 0, reach: MOON.reach };
  camera.left = camera.bottom = -reach;
  camera.right = camera.top = reach;
  camera.position.set(look.moon.pos[0] + x, look.moon.pos[1], look.moon.pos[2] + z);
  camera.lookAt(new Vec3(x, 0, z));
  camera.updateProjectionMatrix();
  return camera;
}

/** how long a room's parts are merged for in one step (ms): the castle's keep, merged whole, was 0.9 s of its bar */
const MERGE_TURN_MS = 25;

/** `steps` run on, a yield each time `MERGE_TURN_MS` has gone. */
function* inTurns(steps: Iterable<void>, budget = MERGE_TURN_MS): Generator<undefined, void> {
  let from = perfClock.now();
  for (const _ of steps) {
    if (perfClock.now() - from < budget) continue;
    yield;
    from = perfClock.now();
  }
}

/** House `room`'s scene readied to show once built, a step a yield: its still shadows baked, its casters trimmed for
 *  the moon, its still parts merged (each done already where it was built in a worker: `settleStill` in
 *  roomPrepare.ts); then hidden and its matrices frozen, as nothing in it moves. */
export function* readyRoom(room: Room, moon: DirectionalLight): Generator<undefined, void> {
  const done = room.group.userData.stillDone === true;
  yield;
  const castle = room.id === 'castle' || room.id === 'castleKeep';
  if (!done && room.id === 'castleKeep') {
    pieceIn('keep shadows');
    for (const _ of bakeStaticShadowsSteps(room.group, true, true)) yield;
  } else if (!done && castle) yield* inTurns(bakeStaticShadowsSteps(room.group, true, true), 2);
  else if (!done) bakeStaticShadows(room.group, true);
  yield;
  trimShadowCasters(room.group, shadowCameraFor(moon, room.look, room.sun));
  room.prepareCasters?.();
  yield;
  if (!done && room.id === 'castleKeep') {
    // The outer scheduler shares the frame with gameplay. A fresh inner
    // timer on each resume could consume the whole allowance a second time.
    pieceIn('keep merge');
    for (const _ of mergeRoomSteps(room.group, true)) yield;
    pieceIn('keep freeze');
  } else if (!done) yield* inTurns(mergeRoomSteps(room.group, castle), castle ? 2 : MERGE_TURN_MS);
  yield;
  room.group.visible = false;
  room.group.matrixAutoUpdate = false;
  room.group.updateMatrixWorld(true);
}

/** What of a look the arena's lights take: its colours and strengths, the moon's place and the eye's adaptation;
 *  not its environment's map, nor the village's sun by the hour. */
export function setLookColours(lights: ArenaLights, look: BiomeLook): void {
  const { scene, hemi, moon, fog } = lights;
  (scene.background as Color).set(look.background);
  fog.color.set(look.fog.color);
  fog.near = look.fog.near;
  fog.far = look.fog.far;
  hemi.color.set(look.hemi.sky);
  hemi.groundColor.set(look.hemi.ground);
  hemi.intensity = look.hemi.intensity;
  moon.color.set(look.moon.color);
  moon.intensity = look.moon.intensity;
  moon.position.set(...look.moon.pos);
  scene.environmentIntensity = look.envIntensity;
  setAdaptScale(look.adapt ?? 1, look.eyes);
}
