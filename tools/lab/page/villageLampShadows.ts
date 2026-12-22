// `lab village`'s every lamp casting: the ground round each street lamp's foot at midnight, drawn from over it with
// the lamps' shadows as the game draws them and with every lamp's shadows held off (the shadows' map and the casting
// lights'), the hero inside the hall of heroes, so no street lamp holds a casting light: each must shadow a share of
// the ground round it (its own post, what stands by it). From play, "your light test for each light need to test
// SHADOW, it was missing for half of them": lit by the shaders' list alone, every lamp but the two nearest the hero
// lit through all that stood round it. `canary` holds the last lamp's shadows off for both readings, which must be
// found.
import { PointLight, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { groundHeight } from '../../../src/world/ground';
import { lampShadowsOn, setLampShadows } from '../../../src/core/lamps';
import { RUST } from '../../../src/engine';
import { HALL, TERRACE } from '../../../src/data/village';
import { drawFrame, topLight, type Canvas } from './light';
import type { LightsChecked } from './villageLights';

/** how far round a lamp's foot the ground is read (m), the camera's height over it, and the frames the hero is given
 *  in the hall */
const ROUND = 3.5;
const OVER = 9;
/** how far to the side of a lamp's foot the camera stands (m), from how many sides round it, and how far apart the
 *  ground's points read are (m) */
const ASIDE = 6;
const SIDES = 4;
const GROUND_STEP = 0.05;
const SETTLE = 60;
/** how much darker a pixel must be with the shadows than without to be shadowed, and the least share of the ground
 *  round a lamp that must be */
const DARKER = 0.3;
const LEAST_SHADOWED = 0.01;
/** where in the hall the hero stands: 7 m in from its door */
const IN_HALL = 7;

/** Every lamp's shadows held off (`off`) or as the game has them: the engine's (its lamps' maps within 3 m of each,
 *  `rust.lampShadows`, and its light cache's past that, `rust.cacheShadows`, baked again at the next frame's head),
 *  the shadows' map's flag and each casting light's. Held off by the list's flag alone, which the engine never
 *  reads, every lamp read 0.0% shadowed. */
function shadowsOff(off: boolean, kept: Map<PointLight, number>, mapOn: boolean): void {
  RUST.tune.lampShadows = off ? 0 : 1;
  RUST.tune.cacheShadows = off ? 0 : 1;
  setLampShadows(!off && mapOn);
  G.scene.traverse((object) => {
    const light = object as PointLight;
    if (!light.isPointLight || !light.castShadow) return;
    if (off) {
      if (!kept.has(light)) kept.set(light, light.shadow.intensity);
      light.shadow.intensity = 0;
    } else if (kept.has(light)) {
      light.shadow.intensity = kept.get(light)!;
    }
  });
  if (!off) kept.clear();
}

/** The frame drawn from `OVER` m over `foot` and `ASIDE` m to its side `turn` (radians) and the pixels on the ground
 *  within `ROUND` m of it (found by that camera), the game's camera given back after. Straight over a lamp, the camera
 *  stood nearly where its light does, and saw every shadow hidden behind what cast it. */
function drawnFrom(lab: Lab, foot: Vec3, turn: number): { canvas: Canvas; pixels: number[] } {
  const camera = G.camera;
  const kept = { at: camera.position.clone(), turn: camera.quaternion.clone() };
  camera.position.set(foot.x + Math.sin(turn) * ASIDE, foot.y + OVER, foot.z + Math.cos(turn) * ASIDE);
  camera.lookAt(foot);
  camera.updateMatrixWorld();
  try {
    const canvas = drawFrame(lab);
    return { canvas, pixels: groundPixels(canvas, foot) };
  } finally {
    camera.position.copy(kept.at);
    camera.quaternion.copy(kept.turn);
    camera.updateMatrixWorld();
  }
}

/** The pixels' indices (their first channel's) where the ground within `ROUND` m of `foot` is drawn, each once. */
function groundPixels(canvas: Canvas, foot: Vec3): number[] {
  const pixels = new Set<number>();
  const at = new Vec3();
  for (let x = -ROUND; x <= ROUND; x += GROUND_STEP) {
    for (let z = -ROUND; z <= ROUND; z += GROUND_STEP) {
      if (Math.hypot(x, z) > ROUND) continue;
      at.set(foot.x + x, 0, foot.z + z);
      at.y = groundHeight(at.x, at.z);
      at.project(G.camera);
      const px = Math.floor(((at.x + 1) / 2) * canvas.width);
      const py = Math.floor(((at.y + 1) / 2) * canvas.height);
      if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) continue;
      pixels.add((py * canvas.width + px) * 4);
    }
  }
  return [...pixels];
}

/** the most frames a toggle of the shadows is given to settle: the light cache baked again and every lamp's maps */
const SETTLE_MOST = 240;

/** Frames drawn till the light cache is baked and no lamp's maps wait to be drawn again. A toggle of
 *  `rust.cacheShadows` bakes the cache again (its key), and a bake done clears every lamp's maps, drawn again a lamp
 *  a frame: read a frame after a toggle, lamps 2 to 9 had none yet, and read as casting no shadow. */
function settled(lab: Lab): void {
  const bridge = RUST.bridge;
  if (!bridge) throw new Error('lab: village: the engine is not drawing');
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    for (let frame = 0; frame < SETTLE_MOST; frame++) {
      if (!bridge.lightCacheBaking() && bridge.lampShadowsNow().waiting === 0) return;
      drawFrame(lab);
    }
  } finally {
    lab.drawing = drawing;
  }
  throw new Error(`lab: village: the lamps' shadows still settling after ${SETTLE_MOST} frames`);
}

/** The ground round a lamp's foot seen from one side: where the camera stood and the pixels it read there. */
interface Side { foot: Vec3; turn: number }

/** Each of `SIDES` round lamp `index`'s foot. */
function sidesOf(index: number): Side[] {
  const lamp = G.arena.village.lanterns[index];
  const foot = new Vec3(lamp.x, groundHeight(lamp.x, lamp.z), lamp.z);
  return Array.from({ length: SIDES }, (_, k) => ({ foot, turn: (k / SIDES) * Math.PI * 2 }));
}

/** The light of the ground round a side's foot as drawn from it: each pixel's (kept, not the frame: 40 frames held
 *  whole were some 330 MB of the page's). */
function groundLight(lab: Lab, side: Side): number[] {
  const { canvas, pixels } = drawnFrom(lab, side.foot, side.turn);
  return pixels.map((at) => topLight(canvas, at));
}

/** The share of the ground's pixels darker with the shadows (`shadowed`) than without (`bare`), pixel for pixel. */
function darkerShare(shadowed: number[], bare: number[]): number {
  const darker = bare.filter((light, k) => shadowed[k] < light * (1 - DARKER));
  return darker.length / Math.max(bare.length, 1);
}

/** Every street lamp shadowing the ground round it at midnight, the hero in the hall (none holds a casting light). */
export async function everyLampCasts(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const lanterns = G.arena.village.lanterns;
  const kept = new Map<PointLight, number>();
  holdHour(0);
  const at = new Vec3(TERRACE.x, 0, HALL.door - IN_HALL);
  at.y = groundHeight(at.x, at.z);
  G.player.walkTo = null;
  G.player.place(at, 0);
  const shares: number[] = [];
  const mapOn = lampShadowsOn();
  const last = lanterns.length - 1;
  const sides = lanterns.map((_, lamp) => sidesOf(lamp));
  // (each side drawn with the shadows, then all held off once and each drawn bare: two toggles, each settled, where a
  // toggle a frame baked the light cache 80 times and read each lamp before its maps were drawn again)
  RUST.bridge?.setLightCacheSync(true);
  try {
    await lab.step(SETTLE);
    settled(lab);
    const shadowed = sides.map((round, lamp) => (canary && lamp === last ? [] : round.map((side) => groundLight(lab,
      side))));
    shadowsOff(true, kept, mapOn);
    settled(lab);
    // (the canary's lamp read held off both ways)
    if (canary) shadowed[last] = sides[last].map((side) => groundLight(lab, side));
    sides.forEach((round, lamp) => {
      const reads = round.map((side, k) => darkerShare(shadowed[lamp][k], groundLight(lab, side)));
      shares.push(Math.max(...reads));
    });
  } finally {
    shadowsOff(false, kept, mapOn);
    settled(lab);
    RUST.bridge?.setLightCacheSync(false);
    holdHour(null);
  }
  const line = `every lamp casting: the share of the ground within ${ROUND} m of each street lamp's foot its shadows `
    + `darken, the hero in the hall: ${shares.map((share, k) => `${k} ${(share * 100).toFixed(1)}%`).join(', ')}`;
  const bare = shares.flatMap((share, k) => (share < LEAST_SHADOWED ? [k] : []));
  if (canary) return { lines: [line], problems: [], caught: bare.includes(lanterns.length - 1), moments: [] };
  const problems = bare.map((k) => `${line}: lamp ${k} casts no shadow`);
  return { lines: [line], problems, caught: null, moments: [] };
}
