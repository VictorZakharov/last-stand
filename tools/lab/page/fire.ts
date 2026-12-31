// tools/lab fire: a biome's fire as the player meets it, and its flames measured as fire burns. The fire is found by
// its light (the warm one of the biome's ten point lights: a brazier's, a bonfire's) and read back from beside it
// three times a moment, with its own light (what it draws unlit near its light: flames and glows, and the glow
// particles), without it, and without the smoke too, so the differences are the fire alone and its smoke
// (fireMeasure.ts): how tall and wide it burns, its light
// and hue band by band from its base up (a wood fire burns yellow-white low and redder and dimmer as it rises), what
// of it is blown out white, the tongues its top breaks into, the smoke over it, how much of it moves from moment to
// moment and how its light swells (a fire a metre across puffs about 1.5 times a second); its light's flicker on the
// screen in the top-down view, as WCAG counts flashes. Its flames read alone from round it at one moment: seen from
// behind, a flame is its own mirror (its light passes through it), and one that shows the same face from either side
// turns with the camera. The plants reaching over it as the top-down view draws them (`fireClear.ts`). Pictured from
// beside it at three moments, its own light alone, from above, its flames from round it, and in the game's views
// with the hero standing before it.
import {
  AdditiveBlending, boundsOf, Box3, Color, Light, Line, LookMaterial, Material, Maths, Mesh, Node, PointLight,
  Points, Sprite, type Uniform, UnlitMaterial, Vec2, Vec3,
} from './sceneApi.ts';
import type { Lab, Pictured, Report, Tile } from './lab';
import { screenArea } from './lab';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { updateSeeThrough } from '../../../src/core/seeThrough';
import { CAMERA } from '../../../src/data/balance';
import { particles } from '../../../src/fx/particles';
import type { BiomeId } from '../../../src/data/biomes';
import { standIn } from './light';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import type { QualityLevel } from '../../../src/data/quality';
import { canvasOf, readOpaque, type Area } from './pixels';
import { FrameReader } from './screenCells';
import { worstFlashing } from './flashes';
import {
  BANDS, LIT, changeBetween, frameStats, medianOf, strongestFrequency, swingOf, turningOf,
  type FireFrame, type FrameStats, type Turning,
} from './fireMeasure';
import { CANARY_PLANT, plantIn, reachingInto, type Column, type Reaching } from './fireClear';
import { CANARY_COST_LEAST, canaryCost, flameCost, type FlameCost } from './fireCost';
import { belowFound, readBelow, type BelowReading } from './fireBelow';
import { knowsLogs, logsFound, logsUnknownWhile, readOverLogs, type LogsReading } from './fireLogs';
import { fadeFound, readFade, type FadeFrames } from './fireFade';
import { seeHoleEnd } from '../../../src/core/seeThrough';
import { drawLookOf, partAt, readyLook } from './looks';
import { drawnWhole } from './gpuTurns';

/** Biome and view settings for inspecting flames. */
export interface FireOptions {
  biome: BiomeId;
  /** how long the fire is read for (s) */
  seconds: number;
  /** time what its flames take of the GPU (its times differ from run to run) */
  cost: boolean;
  /** with `cost`, its flames timed at each quality level in turn, the look left unread (`levelCosts`) */
  levels?: boolean;
  /** plant the faults the measures must catch: a still flame, one drawn white, a strobe on the screen, none drawn */
  canary: boolean;
  /** the game's tunables set before the biome is read, by path (`--tune`) */
  tune?: Record<string, number[]>;
}

/** A fire of the biome's: its light, where that is, and what it draws of its own light near it. */
interface Fire {
  light: PointLight;
  at: Vec3;
  parts: Node[];
  /** the lowest of its parts (m): the bed it burns on */
  base: number;
}

/** A camera of the fire's pictures: the side it looks from (from the fire, its length 1), and how far off. */
interface Shot {
  name: string;
  from: Vec3;
  distance: number;
  /** how far over the fire's base it looks (m) */
  rise: number;
  /** its field of view (degrees), the close-ups' `FOV` without one */
  fov?: number;
}

/** how far from its light a fire's own parts lie (m, across) */
const FIRE_REACH = 1.5;
/** how far before the fire the hero stands, towards the arena's middle (m) */
const HERO_OFF = 4.5;
/** the frames stood before the fire is read, once the hero is set up: its particles risen and fallen */
const SETTLE_FRAMES = 120;
/** the fire is read this often (s) */
const SAMPLE_S = 1 / 30;
/** the close-ups' field of view (degrees), as the lab's own */
const FOV = 30;
/** the moments of the reading pictured from beside it (s from its start) */
const PICTURED_AT = [0, 0.13, 0.27];
/** a fire whose light moves less than this from one moment to the next (a share of it) is still */
const STILL = 0.02;
/** a fire with more of its lit pixels than this drawn white is blown out */
const WHITE_MOST = 0.2;
/** flashes in a second the screen may show (AGENTS.md: about 1.5 a second is the most; three is a hazard) */
const FLASHES_MOST = 3;
/** the canary's strobe on one cell of the screen: its rate (Hz) and its swing (a share of white) */
const STROBE_HZ = 4;
const STROBE_SWING = 0.3;
/** the flames read alone from round them, to see whether they turn with the camera: level with their middle, from
 *  far off through a long lens (near what an orthographic camera sees, so the far side's picture is the near's mirror
 *  but for the perspective), from these sides (degrees round them from the arena's middle; the first and third
 *  compared) */
const TURN_DISTANCE = 10;
const TURN_FOV = 12;
const TURN_SIDES = [0, 90, 180, 270];
/** seen from behind, flames whose detail is less alike than this to their front's mirror (or more to their front as
 *  it is) turn with the camera */
const MIRROR_LEAST = 0.6;
/** flames whose front is more alike its own mirror than this look the same turned or not: they say nothing (main's
 *  disc of coals, seen edge on as a line, read as turning) */
const EVEN_MOST = 0.9;
/** how far round the flames' sides and how high over their bed no plant may reach (m) */
const PLANT_CLEAR = 0.3;
const PLANT_HEIGHT = 2.5;

/** `count` `thing`s, said as a count. */
const counted = (count: number, thing: string): string => `${count} ${thing}${count === 1 ? '' : 's'}`;

/** Whether `colour` (linear) is a fire's: red, with little green and less blue. */
const fireColour = (colour: Color): boolean =>
  colour.r > 0.8 && colour.g < 0.6 * colour.r && colour.b < 0.3 * colour.r;

/** Whether `material` draws its own light: unlit, a shader of the game's own, or added light. */
function glows(material: Material): boolean {
  if (material.blending === AdditiveBlending) return true;
  return (material as LookMaterial).isLookMaterial === true
    || (material as UnlitMaterial).isUnlitMaterial === true;
}

/** Whether `object` is drawn with a material that draws its own light. */
function drawsGlow(object: Node): boolean {
  const drawn = object as Mesh;
  if (!drawn.isMesh && !(object as Points).isPoints) return false;
  const materials = Array.isArray(drawn.material) ? drawn.material : [drawn.material];
  return materials.some(glows);
}

/** The parts of `group` near `at` (across) that draw their own light. */
function glowsNear(group: Node, at: Vec3): Node[] {
  const parts: Node[] = [];
  const centre = new Vec3();
  group.traverse((object) => {
    if (!drawsGlow(object)) return;
    boundsOf(object).getCenter(centre);
    if (Math.hypot(centre.x - at.x, centre.z - at.z) <= FIRE_REACH) parts.push(object);
  });
  return parts;
}

/** The lowest point of `parts` (m), or `fallback` with none. */
function lowestOf(parts: Node[], fallback: number): number {
  const lows = parts.map((part) => boundsOf(part).min.y).filter(Number.isFinite);
  return lows.length ? Math.min(...lows) : fallback;
}

/** The biome's fires, by its warm lights. */
function firesIn(biome: BiomeId): Fire[] {
  const group = G.arena.groupOf(biome);
  const lights: PointLight[] = [];
  group.traverse((object) => {
    const light = object as PointLight;
    if (light.isPointLight && fireColour(light.color)) lights.push(light);
  });
  return lights.map((light) => {
    const at = light.getWorldPosition(new Vec3());
    const parts = glowsNear(group, at);
    return { light, at, parts, base: lowestOf(parts, at.y - 1) };
  });
}

/** The way from `fire` to the arena's middle, across (its length 1). */
const towardMiddle = (fire: Fire): Vec3 => new Vec3(-fire.at.x, 0, -fire.at.z).normalize();

/** The fire's pictures from beside it (from the arena's side, a little above) and from above. */
function shotsOf(fire: Fire): { beside: Shot; above: Shot } {
  const middle = towardMiddle(fire);
  return {
    beside: { name: 'beside', from: middle.clone().setY(0.25).normalize(), distance: 3.6, rise: 0.7 },
    above: { name: 'above', from: middle.clone().multiplyScalar(0.55).setY(1).normalize(), distance: 4.2, rise: 0.5 },
  };
}

/** the window's area a close-up reads: its middle, three-fifths of its height wide */
function closeArea(): Area {
  const width = Math.round(innerHeight * 0.6);
  return { left: Math.round((innerWidth - width) / 2), top: 0, width, height: innerHeight };
}

/** The game's camera put on `shot` of `fire`; returns what puts it back. */
function aim(fire: Fire, shot: Shot): () => void {
  const camera = G.camera;
  const kept = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov,
    near: camera.near };
  const centre = new Vec3(fire.at.x, fire.base + shot.rise, fire.at.z);
  camera.position.copy(centre).addScaledVector(shot.from, shot.distance);
  camera.fov = shot.fov ?? FOV;
  camera.near = 0.05;
  camera.updateProjectionMatrix();
  camera.lookAt(centre);
  camera.updateMatrixWorld();
  // (the props stand whole: their dissolve round the hero is the game views')
  updateSeeThrough(centre.x, centre.y, centre.z, 0, 0);
  // (the fire alone, no HUD over it: the engine draws the labels and the panels on its own canvas, and read with
  // them the skill bar and the wave's badge, mirrored, read as the fire turning with the camera, 0.55 alike)
  worldAlone(true);
  return () => {
    worldAlone(false);
    camera.position.copy(kept.position);
    camera.quaternion.copy(kept.quaternion);
    camera.fov = kept.fov;
    camera.near = kept.near;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}

/** The world drawn alone, the labels and the UI's panels left out of the frame, or both drawn again (`showPanels`
 *  is the renderer's where the tree has it: an A/B's older side has the labels' switch alone). */
function worldAlone(alone: boolean): void {
  renderer.showOverlays(!alone);
  (renderer as { showPanels?: (on: boolean) => void }).showPanels?.(!alone);
}

/** `fire`'s own light and the glow particles shown or hidden. */
function showFire(fire: Fire, shown: boolean): void {
  for (const part of [...fire.parts, particles.glow.points]) part.visible = shown;
}

/** The game drawn now, by its own camera as it is, read back from `area`. */
/** The game's frame drawn as `drawnNow` draws it, again on the browser's time until no draw is left out of it
 *  (`drawnWhole`), read back within `area`: read at once, a frame drawn as a close-up first hides a part could leave
 *  draws out for pipelines still compiling. */
async function drawnReady(lab: Lab, area: Area): Promise<ImageData> {
  let image: ImageData | null = null;
  await drawnWhole(() => {
    image = drawnNow(lab, area);
  });
  return image!;
}

function drawnNow(lab: Lab, area: Area): ImageData {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = drawing;
  }
  return readOpaque(area);
}

/** `fire` from `shot` now, with its own light, without, and without its smoke too (with `none`, without its light in
 *  all three). */
async function readFire(lab: Lab, fire: Fire, shot: Shot, none = false): Promise<FireFrame> {
  const pools = [particles.glow.points, particles.smoke.points].map((pool) => pool.visible);
  const restore = aim(fire, shot);
  try {
    if (none) showFire(fire, false);
    // (the engine's first frame after the camera is aimed isn't its steady one: 77 pixels by the fire's bed read 0.09
    // of white apart from the next, and the fire put out read as lit there; that frame is drawn and let go)
    // (and each drawn whole: a scene with a part hidden asks for pipelines of its own, and read at once its first
    // frames left draws out, the flames among them, read as 0 pixels or as turning with the camera)
    drawnNow(lab, closeArea());
    const shown = await drawnReady(lab, closeArea());
    showFire(fire, false);
    const hidden = await drawnReady(lab, closeArea());
    particles.smoke.points.visible = false;
    const bare = await drawnReady(lab, closeArea());
    return { shown, hidden, bare };
  } finally {
    showFire(fire, true);
    particles.glow.points.visible = pools[0];
    particles.smoke.points.visible = pools[1];
    restore();
  }
}

/** the fire seen from under its bowl's rim, towards the arena's middle (`fireBelow.ts`) */
function belowShot(fire: Fire): Shot {
  return { name: 'below', from: towardMiddle(fire).setY(-0.45).normalize(), distance: 2.4, rise: 0.5 };
}

/** the fire seen from above its logs as the player stands over it (the owner's screenshot: about 50° down, near) */
function overLogsShot(fire: Fire): Shot {
  return { name: 'over its logs', from: towardMiddle(fire).setY(1.2).normalize(), distance: 4.5, rise: 0.25 };
}

/** The meshes of the logs in the fire (the game names them so), near its middle across. */
function logsIn(group: Node, fire: Fire): Mesh[] {
  const logs: Mesh[] = [];
  const box = new Box3();
  const centre = new Vec3();
  group.traverse((object) => {
    if (!(object as Mesh).isMesh || !object.name.includes('logs')) return;
    boundsOf(object, box).getCenter(centre);
    if (Math.hypot(centre.x - fire.at.x, centre.z - fire.at.z) <= FIRE_REACH / 2) logs.push(object as Mesh);
  });
  return logs;
}

/** `fire` read from above its logs (its light shown, as the player sees it). */
async function readFromAbove(lab: Lab, fire: Fire, flames: Mesh, logs: Mesh[], canary: boolean):
  Promise<LogsReading> {
  const restore = aim(fire, overLogsShot(fire));
  // (the eye's adaptation held, as round the flames: with the flames hidden the frame is darker, and the grade let
  // brighten it made the logs differ from the flames' frame by itself)
  renderer.holdAdaptation(true);
  try {
    const logsDrawn = () => coverOf(lab, logs, closeArea());
    return await readOverLogs({ draw: () => drawnReady(lab, closeArea()), logsDrawn, flames, canary });
  } finally {
    renderer.holdAdaptation(false);
    restore();
  }
}

/** Where the see-through hole's end is put, short of the flames' `middle` along the view (m): across the near faces
 *  of the box the shader is drawn on, and short of every point the flames' fade is taken at (their middle and a
 *  half-width `reach` either side along the view), so the fire fades not at all, and before, its near side alone (a
 *  partial fade, even, read uneven through the bloom and the grade's curve). Halfway between the box's nearest corner
 *  and the nearest of those points; none if the box stands no nearer than they do from here (seen face-on). */
function holeEndShort(middle: Vec3, reach: number): number | null {
  const camera = G.camera.getWorldPosition(new Vec3());
  const way = middle.clone().sub(camera).setY(0).normalize();
  const nearest = reach * (Math.abs(way.x) + Math.abs(way.z));
  return nearest > reach * 1.1 ? (nearest + reach) / 2 : null;
}

/** The point the see-through hole is made round, for the hole's end to stand `short` of the flames' `middle`: on the
 *  line from the camera through their middle. */
function focusShort(middle: Vec3, short: number): Vec3 {
  const camera = G.camera.getWorldPosition(new Vec3());
  const way = middle.clone().sub(camera).normalize();
  return middle.clone().addScaledVector(way, seeHoleEnd() - short);
}

/** The flames' box's half-width across (m), as their shader has it. */
const reachOf = (flames: Mesh): number =>
  ((flames.material as LookMaterial).uniforms.uBox.value as Vec3).x;

/** what the flames' look reads that this measure reads too: their middle at the foot, and their height (m) */
type FlameUniforms = { uCentre: Uniform<Vec3>; uHeight: Uniform<number> };

/** `fire`'s flames alone from beside them, with the see-through hole's end across them, without the hole, and none
 *  of it drawn (the grade's adaptation held off, as `readFlames` holds it). */
async function fadeFrames(lab: Lab, fire: Fire, flames: Mesh): Promise<FadeFrames | null> {
  const restore = aim(fire, shotsOf(fire).beside);
  const shown = hideAllBut([flames]);
  renderer.holdAdaptation(true);
  try {
    const material = flames.material as LookMaterial<FlameUniforms>;
    const centre = material.uniforms.uCentre.value;
    const middle = centre.clone().setY(centre.y + material.uniforms.uHeight.value / 2);
    const short = holeEndShort(middle, reachOf(flames));
    if (short === null) return null;
    const focus = focusShort(middle, short);
    // (each drawn whole: the flames alone are a scene of their own, whose first frames left them out while its
    // pipelines compiled, and the flames read 0 pixels)
    updateSeeThrough(focus.x, focus.y, focus.z, 1, 0);
    const faded = await drawnReady(lab, closeArea());
    updateSeeThrough(focus.x, focus.y, focus.z, 0, 0);
    const unfaded = await drawnReady(lab, closeArea());
    flames.visible = false;
    const empty = await drawnReady(lab, closeArea());
    flames.visible = true;
    return { faded, unfaded, empty };
  } finally {
    renderer.holdAdaptation(false);
    shown();
    restore();
  }
}

/** What decides whether `flames` are drawn, said where they drew nothing: shown or not up to the scene, their
 *  material's switch, the centre their shader marches round and where their mesh stands. */
function stateOf(flames: Mesh): string {
  const hidden: string[] = [];
  for (let node: Node | null = flames; node; node = node.parent) {
    if (!node.visible) hidden.push(node.name || node.type);
  }
  const material = flames.material as LookMaterial;
  const centre = material.uniforms.uCentre?.value as Vec3 | undefined;
  const at = new Vec3().setFromMatrixPosition(flames.matrixWorld);
  const hiddenBy = hidden.length ? hidden.join(', ') : 'nothing';
  const shown = material.visible ? 'shown' : 'hidden';
  return `hidden by ${hiddenBy}; its material ${shown}; its shader's centre ${pointSaid(centre)}, `
    + `its mesh at ${pointSaid(at)}`;
}

/** A point as three numbers to the centimetre, or `none`. */
function pointSaid(point: Vec3 | undefined): string {
  if (!point) return 'none';
  return `${point.x.toFixed(2)}, ${point.y.toFixed(2)}, ${point.z.toFixed(2)}`;
}

/** The fire's flames' volume: the part its shader marches from the bed's middle (`uCentre`), if it has one. */
function flamesOf(fire: Fire): Mesh | undefined {
  return fire.parts.find((part): part is Mesh => {
    const material = (part as Mesh).material as LookMaterial | undefined;
    return !!material?.uniforms?.uCentre;
  });
}

/** how far under its bed a bowl's foot reaches at least (a bonfire's ring of stones lies round it) */
const BOWL_DEPTH = 0.3;

/** Whether `solids` round the fire's bed hold it in a bowl: one rises past the bed from well under it. */
function inBowl(solids: Mesh[], fire: Fire): boolean {
  const box = new Box3();
  return solids.some((solid) => {
    boundsOf(solid, box);
    return box.min.y < fire.base - BOWL_DEPTH && box.max.y > fire.base;
  });
}

/** The solid parts round the fire's bed (its bowl and stand: drawn by no light of their own, no higher than its bed
 *  and a little over, within its reach across). */
function solidsUnder(group: Node, fire: Fire): Mesh[] {
  const solids: Mesh[] = [];
  const box = new Box3();
  const centre = new Vec3();
  group.traverse((object) => {
    if (!(object as Mesh).isMesh || drawsGlow(object)) return;
    boundsOf(object, box).getCenter(centre);
    const near = Math.hypot(centre.x - fire.at.x, centre.z - fire.at.z) <= FIRE_REACH / 2;
    if (near && box.max.y <= fire.base + 0.4 && box.min.y < fire.base) solids.push(object as Mesh);
  });
  return solids;
}

/** Which pixels of `area` `meshes` cover as drawn now (1 where they do), rows from the top: the parts look's
 *  pipelines made first (`readyLook`), for this scene as it stands (a fire's close-ups hide its flames and its glows
 *  between reads, and each scene asks for pipelines of its own: made once up front, the cover was read with the
 *  scene's lit pipelines and the particles' still compiling, and `lab fire` stopped there). */
async function coverOf(lab: Lab, meshes: Mesh[], area: Area): Promise<Uint8Array> {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    await readyLook('parts', meshes);
    const drawn = drawLookOf('parts', meshes, area, () => '');
    const parts = partAt(drawn.image, drawn.shown);
    return Uint8Array.from(parts, (part) => (part >= 0 ? 1 : 0));
  } finally {
    lab.drawing = drawing;
  }
}

/** `fire` read from under its bowl (its light shown, as the player sees it). */
async function readFromBelow(lab: Lab, fire: Fire, flames: Mesh, solids: Mesh[], canary: boolean):
  Promise<BelowReading> {
  const restore = aim(fire, belowShot(fire));
  try {

    const glows = [...fire.parts.filter((part) => part !== flames && !(part as Light).isLight),
      particles.glow.points];
    const solidsDrawn = () => coverOf(lab, solids, closeArea());
    return await readBelow({ draw: () => drawnReady(lab, closeArea()), solidsDrawn, flames, glows, canary });
  } finally {
    restore();
  }
}

/** `image` as a picture of `view`. */
function tileOf(image: ImageData, view: string): Tile {
  const canvas = canvasOf(image);
  return { view, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** The fire's own light alone (each pixel its shown over its hidden), as a picture. */
function aloneImage(frame: FireFrame): ImageData {
  const { shown, hidden } = frame;
  const image = new ImageData(shown.width, shown.height);
  for (let at = 0; at < shown.data.length; at += 4) {
    for (let channel = 0; channel < 3; channel++) {
      const light = Math.max(0, (shown.data[at + channel] / 255) ** 2.2 - (hidden.data[at + channel] / 255) ** 2.2);
      image.data[at + channel] = Math.round(light ** (1 / 2.2) * 255);
    }
    image.data[at + 3] = 255;
  }
  return image;
}

/** What the reading of a fire found, moment by moment. */
interface Reading {
  stats: FrameStats[];
  /** each moment's change from the one before (a share of its light) */
  changes: number[];
  /** the fire's point light's intensity at each moment */
  lights: number[];
  /** the moments pictured, read back */
  pictured: FireFrame[];
}

/** `fire` read from `shot` every `SAMPLE_S` for `seconds`. */
async function readOver(lab: Lab, fire: Fire, shot: Shot, seconds: number): Promise<Reading> {
  const frameTime = window.__labClock.frame / 1000;
  const stepFrames = Math.max(1, Math.round(SAMPLE_S / frameTime));
  const moments = Math.round(seconds / (stepFrames * frameTime));
  const pictureAt = new Set(PICTURED_AT.map((time) => Math.round(time / (stepFrames * frameTime))));
  const reading: Reading = { stats: [], changes: [], lights: [], pictured: [] };
  for (let moment = 0; moment < moments; moment++) {
    await lab.step(stepFrames);
    const frame = await readFire(lab, fire, shot);
    const stats = frameStats(frame);
    const before = reading.stats[reading.stats.length - 1];
    if (before) reading.changes.push(changeBetween(before.alone, stats.alone));
    reading.stats.push(stats);
    reading.lights.push(fire.light.intensity);
    if (pictureAt.has(moment)) reading.pictured.push(frame);
  }
  return reading;
}

/** The screen's cells' light in the top-down view as it stands, each frame for `seconds`. */
async function screenLights(lab: Lab, seconds: number): Promise<number[][]> {
  const frames = Math.round(seconds / (window.__labClock.frame / 1000));
  const reader = new FrameReader();
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    for (let frame = 0; frame < frames; frame++) {
      await lab.step(1);
      reader.take();
    }
  } finally {
    lab.drawing = drawing;
  }
  return reader.frames().map((frame) => frame.cellLights);
}

/** The most flashes any cell of `lights` (each frame's) showed in one second. */
const flashesIn = (lights: number[][]): number => worstFlashing(lights, window.__labClock.frame / 1000).most;

/** The strobe canary: `lights` with their first cell's swung `STROBE_SWING` at `STROBE_HZ`, square. */
function strobed(lights: number[][]): number[][] {
  const frameTime = window.__labClock.frame / 1000;
  return lights.map((cells, frame) => {
    const high = Math.floor(frame * frameTime * STROBE_HZ * 2) % 2 === 0;
    return [Math.min(0.7, cells[0]) + (high ? STROBE_SWING : 0), ...cells.slice(1)];
  });
}

/** The metres a pixel spans at `shot`'s distance, at the drawing buffer's pixels. */
function metresPerPixel(shot: Shot): number {
  const height = renderer.frameRect().height;
  return 2 * shot.distance * Math.tan(Maths.degToRad(FOV / 2)) / height;
}

/** The fire's size from `shot` over the reading (m), the moments' median. */
function sizeOf(reading: Reading, shot: Shot): { height: number; width: number } {
  const lit = reading.stats.filter((stats) => stats.extent !== null);
  const metres = metresPerPixel(shot);
  return {
    height: medianOf(lit.map((stats) => (stats.extent!.bottom - stats.extent!.top + 1) * metres)),
    width: medianOf(lit.map((stats) => (stats.extent!.right - stats.extent!.left + 1) * metres)),
  };
}

/** The fire's size, its bands, white, tongues, detail and smoke over the reading, each the moments' median. */
function shapeLines(reading: Reading, shot: Shot): string[] {
  const lit = reading.stats.filter((stats) => stats.extent !== null);
  const { height, width } = sizeOf(reading, shot);
  const bands = Array.from({ length: BANDS }, (_, band) => ({
    light: medianOf(lit.map((stats) => stats.bands[band].light)),
    hue: medianOf(lit.map((stats) => stats.bands[band].hue)),
  }));
  const bandText = bands.map((band) => `${band.light.toFixed(2)} at ${band.hue.toFixed(0)}°`).join(', ');
  const white = medianOf(lit.map((stats) => stats.white));
  const tongues = medianOf(lit.map((stats) => stats.tongues));
  const detail = medianOf(lit.map((stats) => stats.detail));
  const smoke = medianOf(lit.map((stats) => stats.smoke));
  return [
    `  its light ${height.toFixed(2)} m tall and ${width.toFixed(2)} m wide from beside it`,
    `  its bands from its base up, their light (a share of white) and hue: ${bandText}`,
    `  ${(white * 100).toFixed(1)}% of it drawn white; its top in ${tongues} parts; its light's spread over its `
      + `mean ${detail.toFixed(2)}; ${(smoke * 100).toFixed(1)}% of the picture over it changed by its smoke`,
  ];
}

/** The fire's moving: the change from moment to moment, and how its light and its point light swell. */
function motionLines(reading: Reading): string[] {
  const totals = reading.stats.map((stats) => stats.total);
  const puffing = strongestFrequency(totals, SAMPLE_S);
  const flicker = strongestFrequency(reading.lights, SAMPLE_S);
  return [
    `  ${(medianOf(reading.changes) * 100).toFixed(1)}% of its light moved from one moment to the next; its light `
      + `swung ${(swingOf(totals) * 100).toFixed(1)}%, most at ${puffing.hz.toFixed(1)} Hz `
      + `(${(puffing.share * 100).toFixed(0)}% of the swing)`,
    `  its point light swung ${(swingOf(reading.lights) * 100).toFixed(1)}%, most at ${flicker.hz.toFixed(1)} Hz`,
  ];
}

/** The faults the reading shows: nothing drawn, a still flame, one blown out white. */
function faultsOf(reading: Reading): string[] {
  const lit = reading.stats.filter((stats) => stats.extent !== null);
  if (!lit.length) return ['the fire drew nothing of its own light'];
  const faults: string[] = [];
  const change = medianOf(reading.changes);
  if (change < STILL) faults.push(`the fire stood still (${(change * 100).toFixed(1)}% of its light moved a moment)`);
  const white = medianOf(lit.map((stats) => stats.white));
  if (white > WHITE_MOST) faults.push(`the fire was blown out white (${(white * 100).toFixed(0)}% of it)`);
  return faults;
}

/** The canaries planted on the reading: a still flame, one drawn white, none drawn; a problem each it missed. */
async function readingCanaries(lab: Lab, fire: Fire, shot: Shot, reading: Reading): Promise<string[]> {
  const missed: string[] = [];
  const first = reading.stats[0];
  const still: Reading = { ...reading, changes: reading.changes.map(() => changeBetween(first.alone, first.alone)) };
  if (!faultsOf(still).some((fault) => fault.includes('stood still'))) missed.push('the still flame went unseen');
  const frame = reading.pictured[0];
  const whiteShown = new ImageData(new Uint8ClampedArray(frame.shown.data), frame.shown.width);
  const lit = frameStats(frame).alone;
  lit.forEach((light, pixel) => {
    if (light >= LIT) whiteShown.data.fill(255, pixel * 4, pixel * 4 + 3);
  });
  const white: Reading = { ...reading, stats: [frameStats({ ...frame, shown: whiteShown })] };
  if (!faultsOf(white).some((fault) => fault.includes('blown out'))) missed.push('the white flame went unseen');
  const none: Reading = { ...reading, stats: [frameStats(await readFire(lab, fire, shot, true))] };
  if (!faultsOf(none).some((fault) => fault.includes('drew nothing'))) missed.push('the fire put out went unseen');
  return missed.map((what) => `canary: ${what}`);
}

/** Whether `object` is drawn: a mesh, points, a line or a sprite. */
function drawable(object: Node): boolean {
  return (object as Mesh).isMesh === true || (object as Points).isPoints === true
    || (object as Line).isLine === true || (object as Sprite).isSprite === true;
}

/** The materials `object` is drawn with. */
function materialsOf(object: Node): Material[] {
  const material = (object as Mesh).material;
  if (!material) return [];
  return Array.isArray(material) ? material : [material];
}

/** Everything the scene draws hidden but `kept`, by its materials (the culled plants show themselves again as they
 *  are packed for each render, `world/culling.ts`: hidden by their meshes, the forest's thicket stood between the fire
 *  and the camera; the lights stay, their count is in every lit program); returns what shows it again. */
function hideAllBut(kept: Node[]): () => void {
  const keep = new Set(kept.flatMap(materialsOf));
  const hidden = new Set<Material>();
  G.scene.traverse((object) => {
    if (!drawable(object)) return;
    for (const material of materialsOf(object)) {
      if (keep.has(material) || !material.visible) continue;
      material.visible = false;
      hidden.add(material);
    }
  });
  return () => {
    for (const material of hidden) material.visible = true;
  };
}

/** The flames' shot from `side` degrees round them from the arena's middle, level with their `height`'s middle. */
function turnShot(fire: Fire, side: number, height: number): Shot {
  const from = towardMiddle(fire).applyAxisAngle(new Vec3(0, 1, 0), Maths.degToRad(side));
  return { name: `from ${side}°`, from, distance: TURN_DISTANCE, rise: height / 2, fov: TURN_FOV };
}

/** `fire`'s flames from `shot` now, nothing else drawn (its bed and logs, the particles, the world), the grade's
 *  adaptation held off (left on, it set each picture's exposure by itself: what's left of the world, the haze over the
 *  forest, showed in the difference between them, its edges where the flames' box stood), and the logs taken from
 *  the flames' shader (hidden, they still cut the flames behind them: from behind, the bonfire's flames were 0.42
 *  alike their front's mirror, carved by logs not drawn). */
async function readFlames(lab: Lab, fire: Fire, shot: Shot): Promise<FireFrame> {
  const restore = hideAllBut(fire.parts);
  // (the particles' pools hidden by their own switch: the engine draws a pool by its points' `visible`, not its
  // material's, and the forest's motes and the fire's sparks, left in, made its flames 0.55 alike their mirror)
  const pools = [particles.glow.points, particles.smoke.points];
  const shown = pools.map((pool) => pool.visible);
  for (const pool of pools) pool.visible = false;
  const flames = flamesOf(fire);
  renderer.holdAdaptation(true);
  try {
    return await (flames ? logsUnknownWhile(flames, () => readFire(lab, fire, shot)) : readFire(lab, fire, shot));
  } finally {
    renderer.holdAdaptation(false);
    pools.forEach((pool, at) => {
      pool.visible = shown[at];
    });
    restore();
  }
}

/** The flames seen from each of `TURN_SIDES` at one moment, and how the far side's compares with the near's. */
interface TurnReading {
  frames: FireFrame[];
  /** each side's light alone, a share of white a pixel */
  alone: Float32Array[];
  width: number;
  turning: Turning;
}

/** `fire`'s flames read from round them now, `height` m tall. */
async function readTurning(lab: Lab, fire: Fire, height: number): Promise<TurnReading> {
  const frames: FireFrame[] = [];
  for (const side of TURN_SIDES) frames.push(await readFlames(lab, fire, turnShot(fire, side, height)));
  const alone = frames.map((frame) => frameStats(frame).alone);
  const width = frames[0].shown.width;
  const far = TURN_SIDES.indexOf(180);
  return { frames, alone, width, turning: turningOf(alone[0], alone[far], width) };
}

/** Whether flames seen from behind as `turning` says turn with the camera. */
const turnsWithCamera = (turning: Turning): boolean => !tooEven(turning)
  && (turning.mirrored < MIRROR_LEAST || turning.unmirrored >= turning.mirrored);

/** Whether flames seen as `turning` says are as even both ways as their mirror, so neither turned nor not. */
const tooEven = (turning: Turning): boolean => turning.even > EVEN_MOST;

/** How the flames compare seen from behind. */
function turningLine(turning: Turning): string {
  const even = tooEven(turning) ? `; too even to tell (${turning.even.toFixed(2)} alike its own mirror)` : '';
  return `  seen from behind, level from ${TURN_DISTANCE} m: its detail ${turning.mirrored.toFixed(2)} alike its `
    + `front's mirror (a flame's own from behind), ${turning.unmirrored.toFixed(2)} its front as it is${even}`;
}

/** The column round `fire` no plant may reach into, by its flames' `width` from beside them (m). */
function columnOf(fire: Fire, width: number): Column {
  return { x: fire.at.x, z: fire.at.z, base: fire.base, radius: width / 2 + PLANT_CLEAR, height: PLANT_HEIGHT };
}

/** `reaching` said, mesh by mesh. */
function reachingText(reaching: Reaching[]): string {
  const said = reaching.map((each) => `${each.name} (${counted(each.instances, 'instance')}, `
    + `${counted(each.points, 'point')})`);
  return said.join(', ');
}

/** The plants over `fire` as the last frame drew them, in `column`. */
function plantsLine(reaching: Reaching[], column: Column): string {
  const over = reaching.length ? reachingText(reaching) : 'none';
  return `  plants over it (${column.radius.toFixed(2)} m round its middle, up to ${column.height} m over its bed, `
    + `as the top-down view draws them): ${over}`;
}

/** The turning's and the plants' canaries: the far side's flames its near side's as they are, and a plant grown in
 *  the fire's middle; a problem each it missed. */
function roundCanaries(turned: TurnReading, group: Node, column: Column): string[] {
  const missed: string[] = [];
  // (flames too even to tell say nothing of a face shown twice either)
  const sameFace = turningOf(turned.alone[0], turned.alone[0], turned.width);
  if (!tooEven(turned.turning) && !turnsWithCamera(sameFace)) {
    missed.push('canary: the flames showing the same face from behind went unseen');
  }
  const uproot = plantIn(group, column);
  try {
    // (by its name: with plants already over the fire, any reaching passed it)
    const grown = reachingInto(group, G.camera, column).some((each) => each.name === CANARY_PLANT);
    if (!grown) missed.push('canary: the plant grown over the fire went unseen');
  } finally {
    uproot();
  }
  return missed;
}

/** `time` run with the game's camera on `shot` of `fire`, each of its renders drawing the frame as it stands. */
async function timedFrom<T>(lab: Lab, fire: Fire, shot: Shot, time: (draw: () => void) => Promise<T>): Promise<T> {
  const restore = aim(fire, shot);
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    return await time(() => renderer.render());
  } finally {
    lab.drawing = drawing;
    restore();
  }
}

/** A frame's time as frames a second. */
const fpsOf = (ms: number): number => (ms > 0 ? 1000 / ms : 0);

/** What the flames take of the GPU from `where` (beside them, or as the game shows them): the frame with them and
 *  without, each as frames a second too, and what they take, the median of each round's own difference (`apart`: the
 *  two sides' medians drift with what else holds the GPU). */
function costLine(cost: FlameCost | null, where: string): string {
  if (!cost) return `  its flames' cost on the GPU ${where}: untimed (the browser has no timer)`;
  const shown = `${cost.shown.toFixed(2)} ms, ${fpsOf(cost.shown).toFixed(0)} fps`;
  const hidden = `${cost.hidden.toFixed(2)} ms, ${fpsOf(cost.hidden).toFixed(0)} fps`;
  // (a cost under twice its own error says nothing: said, so it isn't read as a cost or a saving)
  const told = Math.abs(cost.apart) > 2 * cost.error ? '' : ', inside the noise';
  const takes = `${cost.apart.toFixed(2)} ms \u00b1${cost.error.toFixed(2)}${told}`;
  return `  its flames' cost on the GPU ${where}: ${takes} (the frame ${shown}, with them; `
    + `${hidden}, without; the median of ${cost.renders} renders each, in turns)`;
}

/** What the flames take of the GPU as the game shows them, over the shoulder with the hero before the fire, drawn and
 *  not in turns. */
async function gameViewCost(lab: Lab, biome: BiomeId, fire: Fire, at: Vec2, facing: number):
  Promise<FlameCost | null> {
  await standIn(lab, { biome, view: 'third', facing, at: [at.x, at.y] });
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    return await flameCost(fire.parts, () => renderer.render());
  } finally {
    lab.drawing = drawing;
    await standIn(lab, { biome, view: 'top', facing, at: [at.x, at.y] });
  }
}

/** the quality levels `levelCosts` times the flames at, and the frames each is given to settle */
const COST_LEVELS: QualityLevel[] = ['high', 'medium', 'low', 'verylow'];
const LEVEL_SETTLE = 20;

/** `--cost --levels`: the flames timed at each quality level in turn within one page, from beside them, where they
 *  fill the view (over the shoulder their few pixels read inside the timer's noise at every level, on main too), the
 *  level put back after. Its canary is the cost's own (the flames drawn four times over), at High. */
async function levelCosts(lab: Lab, biome: BiomeId, fire: Fire, canary: boolean): Promise<Report> {
  const shots = shotsOf(fire);
  const was = qualityLevel();
  const lines = [`${biome}: its flames' cost at each quality level, in turns within one page`];
  const problems: string[] = [];
  try {
    for (const level of COST_LEVELS) {
      useQuality(level);
      await lab.step(LEVEL_SETTLE);
      const beside = await timedFrom(lab, fire, shots.beside, (draw) => flameCost(fire.parts, draw));
      lines.push(`  ${level}:`, costLine(beside, 'from beside them'));
      if (canary && level === 'high' && beside) {
        problems.push(...(await costCanary(lab, fire, shots.beside, beside)).map((missed) => `${biome}: ${missed}`));
      }
    }
  } finally {
    useQuality(was);
  }
  // (nothing pictured: the command's pictures are each biome's moments)
  return { text: lines.join('\n'), problems, moments: [] };
}

/** The cost's canary: the flames drawn four times over must cost `CANARY_COST_LEAST` times theirs or more; a problem
 *  if not. */
async function costCanary(lab: Lab, fire: Fire, shot: Shot, cost: FlameCost): Promise<string[]> {
  const single = cost.shown - cost.hidden;
  const planted = await timedFrom(lab, fire, shot, (draw) => canaryCost(fire.parts, draw));
  if (planted === null || planted <= 0 || planted < single * CANARY_COST_LEAST) {
    return [`canary: the flames drawn over went unseen (${planted?.toFixed(2)} ms against their own `
      + `${single.toFixed(2)})`];
  }
  return [];
}

/** The game's views of the fire with the hero before it, each as the player sees it, round the fire. */
async function viewsOf(lab: Lab, biome: BiomeId, fire: Fire, at: Vec2, facing: number): Promise<Pictured[]> {
  const corners = [-1, 1].flatMap((side) => [0, 1.8].map((rise) => {
    const across = new Vec3(-towardMiddle(fire).z, 0, towardMiddle(fire).x).multiplyScalar(side);
    return fire.at.clone().setY(fire.base + rise).add(across);
  }));
  const pictured: Pictured[] = [];
  for (const view of ['top', 'third', 'first'] as const) {
    await standIn(lab, { biome, view, facing, at: [at.x, at.y] });
    // (through the eyes the hero is the camera: round the fire alone)
    const round = view === 'first' ? corners : [...corners, G.player.pos];
    pictured.push(await lab.screen(`${biome}: ${view}`, [], screenArea(round)));
  }
  await standIn(lab, { biome, view: 'top', facing, at: [at.x, at.y] });
  renderer.setZoom(CAMERA.lobbyZoom);
  for (let i = 0; i < 3; i++) renderer.updateCamera(10, G.player.pos, lab.model.height);
  pictured.push(await lab.screen(`${biome}: lobby`, [], screenArea([...corners, G.player.pos])));
  renderer.setZoom(1);
  return pictured;
}

/** `lab fire` in one biome: its first fire read and pictured; its faults and the canaries missed are problems. */
export async function fire(lab: Lab, options: FireOptions): Promise<Report> {
  const { biome, seconds, canary } = options;
  for (const [path, values] of Object.entries(options.tune ?? {})) window.__tune?.(path, values);
  if (G.arena.biome !== biome) G.arena.setBiome(biome);
  const fires = firesIn(biome);
  if (!fires.length) return { text: `${biome}: no fire`, problems: [`${biome}: no warm light, no fire found`] };
  const found = fires[0];
  const stand = new Vec2(found.at.x, found.at.z).addScaledVector(
    new Vec2(towardMiddle(found).x, towardMiddle(found).z), HERO_OFF);
  const facing = Maths.radToDeg(Math.atan2(found.at.x - stand.x, found.at.z - stand.y));
  await standIn(lab, { biome, view: 'top', facing, at: [stand.x, stand.y] });
  await lab.step(SETTLE_FRAMES);
  const fire = found;
  if (!fire.parts.length) return { text: `${biome}: no fire drawn`, problems: [`${biome}: its fire draws nothing`] };
  if (options.cost && options.levels) return levelCosts(lab, biome, fire, canary);
  const shots = shotsOf(fire);
  const reading = await readOver(lab, fire, shots.beside, seconds);
  // (a second at least: flashes are counted in a second, and over half of one the strobe flashed twice)
  const lights = await screenLights(lab, Math.max(seconds, 1));
  const flashes = flashesIn(lights);
  // (the top-down view's last frame drawn: its culled plants are those it drew)
  const group = G.arena.groupOf(biome);
  const size = sizeOf(reading, shots.beside);
  const column = columnOf(fire, size.width);
  const plants = reachingInto(group, G.camera, column);
  const cost = options.cost
    ? await timedFrom(lab, fire, shots.beside, (draw) => flameCost(fire.parts, draw))
    : undefined;
  const fromGame = options.cost ? await gameViewCost(lab, biome, fire, stand, facing) : undefined;
  const turned = await readTurning(lab, fire, size.height);
  const lines = [
    `${biome}: ${counted(fires.length, 'fire')}; the first at ${fire.at.x.toFixed(1)}, ${fire.at.z.toFixed(1)}, `
      + `its bed ${fire.base.toFixed(2)} m up, its own light drawn by ${counted(fire.parts.length, 'part')}`,
    ...shapeLines(reading, shots.beside),
    ...motionLines(reading),
    turningLine(turned.turning),
    plantsLine(plants, column),
    ...(cost === undefined ? [] : [costLine(cost, 'from beside them')]),
    ...(fromGame === undefined ? [] : [costLine(fromGame, 'over the shoulder, as the game shows them')]),
    `  the top-down view flashed at most ${flashes} times in a second`,
  ];
  const problems = faultsOf(reading).map((fault) => `${biome}: ${fault}`);
  if (flashes >= FLASHES_MOST) problems.push(`${biome}: the screen flashed ${flashes} times in a second by the fire`);
  if (turnsWithCamera(turned.turning)) {
    problems.push(`${biome}: the fire turns with the camera (seen from behind, its detail `
      + `${turned.turning.unmirrored.toFixed(2)} alike its front, ${turned.turning.mirrored.toFixed(2)} its mirror)`);
  }
  if (plants.length) problems.push(`${biome}: plants reach over the fire: ${reachingText(plants)}`);
  if (canary) {
    const readingMissed = await readingCanaries(lab, fire, shots.beside, reading);
    problems.push(...readingMissed.map((missed) => `${biome}: ${missed}`));
    if (flashesIn(strobed(lights)) < FLASHES_MOST) problems.push(`${biome}: canary: the strobe went unseen`);
    problems.push(...roundCanaries(turned, group, column).map((missed) => `${biome}: ${missed}`));
    if (cost) {
      problems.push(...(await costCanary(lab, fire, shots.beside, cost)).map((missed) => `${biome}: ${missed}`));
    }
  }
  const above = await readFire(lab, fire, shots.above);
  const flames = flamesOf(fire);
  const solids = solidsUnder(G.arena.groupOf(G.arena.biome), fire);
  const below = flames && inBowl(solids, fire) ? await readFromBelow(lab, fire, flames, solids, canary) : null;
  if (below) {
    const found = belowFound(below, canary);
    lines.push(found.line);
    problems.push(...found.problems.map((problem) => `${biome}: ${problem}`));
  }
  const faded = flames ? await fadeFrames(lab, fire, flames) : null;
  if (faded) {
    const reading = readFade(faded, canary);
    const found = fadeFound(reading, canary);
    lines.push(found.line);
    problems.push(...found.problems.map((problem) => `${biome}: ${problem}`));
    if (flames && reading.flames === 0) problems.push(`${biome}: the flames as they stand: ${stateOf(flames)}`);
  } else if (flames) {
    problems.push(`${biome}: from beside it the flames' box is face-on: no hole's end across its faces alone`);
  }
  const logs = logsIn(G.arena.groupOf(G.arena.biome), fire);
  const overLogs =
    flames && logs.length && knowsLogs(flames) ? await readFromAbove(lab, fire, flames, logs, canary) : null;
  if (overLogs) {
    const found = logsFound(overLogs, canary);
    lines.push(found.line);
    problems.push(...found.problems.map((problem) => `${biome}: ${problem}`));
  }
  const moments: Pictured[] = [
    {
      // (each tile says what it shows: the label names the pictures' files)
      label: `${biome}: close`,
      tiles: [
        ...reading.pictured.map((frame, at) => tileOf(frame.shown, `beside ${PICTURED_AT[at]} s`)),
        tileOf(aloneImage(reading.pictured[0]), 'its own light'),
        tileOf(above.shown, 'above'),
        ...(below ? [tileOf(below.image, 'below'), tileOf(below.found, 'below-found')] : []),
        ...(overLogs ? [tileOf(overLogs.image, 'over-logs'), tileOf(overLogs.unknownImage, 'over-logs-unknown'),
          tileOf(overLogs.found, 'over-logs-found')] : []),
      ],
      notes: lines.slice(1),
    },
    {
      label: `${biome}: round`,
      tiles: [
        ...turned.frames.map((frame, at) => tileOf(frame.shown, `from ${TURN_SIDES[at]}°`)),
        tileOf(aloneImage(turned.frames[0]), `their light alone from ${TURN_SIDES[0]}°`),
      ],
      notes: [turningLine(turned.turning)],
    },
    ...(await viewsOf(lab, biome, fire, stand, facing)),
  ];
  return { text: lines.join('\n'), problems, moments };
}
