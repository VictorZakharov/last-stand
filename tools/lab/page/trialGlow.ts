// `lab trialglow`: how bright the stone chamber's glowing features stand against the cavern (round 19, Kenneth: the
// crystal seam up the west wall and the fall down its chute read as neon, "toned down"). Each is looked at from the
// island's rim at its own way round, by the free camera, the eye's adaptation held, and the frame drawn with it shown
// is held to the frame drawn with it hidden: what it adds is its light, read as the pixels it changes (by `CHANGED`
// of white or more), their mean light over the frame drawn without it, the share of them blown past `BLOWN`, and its
// brightest pixel. Each must stay under its own limit (`FEATURES`) and
// `MOST_BLOWN`: its canary doubles the seam's and the fall's
// colour, which must be caught.
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { Vec3 } from './sceneApi.ts';
import { drawFrame, pixelLight, type Canvas } from './light';
import { chamberSpots } from './chamberBright';
import { G } from '../../../src/state';
import { holdAdaptation } from '../../../src/core/renderer';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { islandReach } from '../../../src/world/trials/shape';
import { FALL_FLOW } from '../../../src/world/trials/walls';
import type { Mesh, Node, UnlitMaterial } from '../../../src/engine/api/index.ts';

/** What `lab trialglow` is asked. */
export interface TrialGlowOptions { canary: boolean }

/** the features read, each by its meshes' names, and the most its pixels may add over the frame without it, on
 *  average (a share of white: before round 19 the seam added 0.62, the fall 0.175) */
const FEATURES: readonly { name: string; meshes: readonly string[]; most: number }[] = [
  { name: 'the crystal seam', meshes: ['crystal seam'], most: 0.2 },
  { name: 'the fall', meshes: ['fall 0', 'fall 1', 'fall 2'], most: 0.13 },
];
/** a pixel the feature changes by this much light or more is its */
const CHANGED = 0.01;
/** a pixel this bright or more is blown */
const BLOWN = 0.85;
/** the most of a feature's pixels that may be blown */
const MOST_BLOWN = 0.05;
/** how far up the eye stands over the rim (m), and how far in from it */
const EYE = { up: 3, back: 1 };
/** how much the canary brightens each feature's colour */
const CANARY_BRIGHTER = 2;

/** the least the fall's picture must move down it a second, in its lengths (its scroll is 0.35) */
const LEAST_FLOW = 0.1;

/** How fast the fall's water runs down its ribbon (its picture's lengths a second; less than 0 runs up), read as
 *  drawn: its picture's offset over a frame, and which way its v runs on the ribbon (its top's against its foot's).
 *  A pixel shows the picture at its v plus the offset, so a mark on the picture moves by the offset's fall. */
async function fallFlow(lab: Lab, fall: Mesh): Promise<number> {
  const look = fall.material as UnlitMaterial;
  if (!look.map) throw new Error('lab: trialglow: the fall has no picture');
  const before = look.map.offset.y;
  await lab.step(1);
  const moved = look.map.offset.y - before;
  const step = moved - Math.round(moved);
  const points = fall.geometry.attributes.position, uvs = fall.geometry.attributes.uv;
  let top = 0, foot = 0;
  for (let i = 1; i < points.count; i++) {
    if (points.getY(i) > points.getY(top)) top = i;
    if (points.getY(i) < points.getY(foot)) foot = i;
  }
  const downward = Math.sign(uvs.getY(foot) - uvs.getY(top));
  return -step * downward * 60;
}

/** The fall's water against which way it must run: down, at `LEAST_FLOW` or more. */
async function flowCheck(lab: Lab, group: Node, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  FALL_FLOW.down = !canary;
  try {
    await lab.step(1);
    const flow = await fallFlow(lab, meshesOf(group, ['fall 0'])[0]);
    const way = flow >= LEAST_FLOW ? 'down' : flow <= -LEAST_FLOW ? 'up' : 'barely';
    lines.push(`the fall${canary ? ' (canary, turned up)' : ''}: its water runs ${way}, `
      + `${Math.abs(flow).toFixed(2)} of its picture a second`);
    const wrong = flow < LEAST_FLOW;
    if (wrong && !canary) problems.push(`the fall's water runs ${way}`);
    if (!wrong && canary) problems.push('the fall: canary missed (turned up, it read as running down)');
  } finally {
    FALL_FLOW.down = true;
  }
}

/** What a feature was read to add to the frame. */
interface Glow { pixels: number; added: number; blown: number; brightest: number }

/** The meshes named `names` in `group`, each found or the measure fails. */
function meshesOf(group: Node, names: readonly string[]): Mesh[] {
  return names.map((name) => {
    const mesh = group.getObjectByName(name) as Mesh | undefined;
    if (!mesh) throw new Error(`lab: trialglow: the chamber has no mesh "${name}"`);
    return mesh;
  });
}

/** The middle of the meshes' points, in the room's space (they stand in its slices, at the origin). */
function middleOf(meshes: Mesh[]): Vec3 {
  const sum = new Vec3();
  let count = 0;
  for (const mesh of meshes) {
    const points = mesh.geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      sum.x += points.getX(i);
      sum.y += points.getY(i);
      sum.z += points.getZ(i);
      count++;
    }
  }
  return sum.multiplyScalar(1 / count);
}

/** The frame drawn with the meshes shown or hidden: a frame drawn first, as the engine shows `visible` a frame late. */
function frameWith(lab: Lab, meshes: Mesh[], shown: boolean): Canvas {
  for (const mesh of meshes) mesh.visible = shown;
  drawFrame(lab);
  return drawFrame(lab);
}

/** What the frame `lit` adds over `dark`. */
function glowIn(lit: Canvas, dark: Canvas): Glow {
  let pixels = 0, added = 0, blown = 0, brightest = 0;
  for (let at = 0; at < lit.pixels.length; at += 4) {
    const shown = pixelLight(lit, at), more = shown - pixelLight(dark, at);
    if (more < CHANGED) continue;
    pixels++;
    added += more;
    if (shown >= BLOWN) blown++;
    brightest = Math.max(brightest, shown);
  }
  return { pixels, added: pixels ? added / pixels : 0, blown: pixels ? blown / pixels : 0, brightest };
}

/** The eye at the rim on the feature's way round, aimed at its middle. */
async function lookAt(lab: Lab, middle: Vec3): Promise<void> {
  const way = Math.atan2(middle.x, middle.z), reach = islandReach(way) - EYE.back;
  const eye = new Vec3(Math.sin(way) * reach, EYE.up, Math.cos(way) * reach);
  const dx = middle.x - eye.x, dy = middle.y - eye.y, dz = middle.z - eye.z;
  placeFreeCam(eye, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
  await lab.step(4);
}

/** The canary: each feature's colour brightened, put back by the function returned. */
function brightened(meshes: Mesh[]): () => void {
  const looks = [...new Set(meshes.map((mesh) => mesh.material as UnlitMaterial))];
  const before = looks.map((look) => look.color.clone());
  for (const look of looks) look.color.multiplyScalar(CANARY_BRIGHTER);
  return () => looks.forEach((look, k) => look.color.copy(before[k]));
}

/** A glow in a line. */
const said = (glow: Glow): string => `${glow.pixels} px, adding ${glow.added.toFixed(3)} of white on average, `
  + `${(glow.blown * 100).toFixed(1)}% blown, the brightest ${glow.brightest.toFixed(2)}`;

/** `lab trialglow`: the chamber's seam and fall, how much light each adds. */
export async function trialGlow(lab: Lab, options: TrialGlowOptions): Promise<Report> {
  await intoChamber(lab);
  const group = G.arena.rooms.trials?.group;
  if (!group) throw new Error('lab: trialglow: the chamber was never built');
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: trialglow: the free camera never came on (a dev build has it)');
  holdAdaptation(true);
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  try {
    await flowCheck(lab, group, options.canary, lines, problems);
    for (const feature of FEATURES) {
      const meshes = meshesOf(group, feature.meshes);
      await lookAt(lab, middleOf(meshes));
      const putBack = options.canary ? brightened(meshes) : null;
      const glow = glowIn(frameWith(lab, meshes, true), frameWith(lab, meshes, false));
      for (const mesh of meshes) mesh.visible = true;
      await lab.step(2);
      if (!options.canary) moments.push(await lab.screen(`trialglow-${feature.meshes[0].replace(/ /g, '-')}`,
        [`${feature.name} from the rim`]));
      putBack?.();
      lines.push(`${feature.name}${options.canary ? ' (canary, brightened)' : ''}: ${said(glow)}`);
      if (!glow.pixels) problems.push(`${feature.name}: nothing of it in the frame`);
      const loud = glow.added > feature.most || glow.blown > MOST_BLOWN;
      if (loud && !options.canary) problems.push(`${feature.name}: too bright (${said(glow)})`);
      if (!loud && options.canary) problems.push(`${feature.name}: canary missed (${said(glow)})`);
    }
  } finally {
    holdAdaptation(false);
    setFreeCam(false);
  }
  await lab.step(2);
  await chamberSpots(lab, group, options.canary, lines, problems, moments);
  return { text: lines.join('\n'), problems, moments };
}
