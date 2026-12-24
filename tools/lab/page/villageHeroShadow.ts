// `lab village`'s hero's shadow from a lamp: patches of paving behind him, away from the street lamp he stands by at
// midnight, each read from straight over it with the lamps' shadows at their strength and held off, while he casts
// and while he doesn't: what more they take while he casts is his. The lamps' shadows are drawn once of what stands
// still, and drawn with him hidden he cast none from them (from play: "no shadows from lights"). He stands by every
// lamp in turn, on paving where there is some round it ("it was missing for half of them"). `canary` stops him
// casting by the last lamp, which must be found.
import { DirectionalLight, Node, PointLight, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { heroCastersOf } from '../../../src/entities/models/heroAsOne';
import { holdHour } from '../../../src/game/clock';
import { groundHeight } from '../../../src/world/ground';
import { drawFrame, topLight, type Canvas } from './light';
import { roadLines, SQUARE_R, toPolyline } from '../../../src/world/villagePlan';
import { holdShadowsOnMove } from '../../../src/world/shadowsOnMove';
import type { LightsChecked } from './villageLights';

/** how far from the lamp he stands (m): near it, and further off (from play, by a lamp at the stair: "no shadows
 *  FROM LIGHT, only from moon") */
const BYS = [1.5, 3];
/** the patches of ground read behind him: their turns off the line from the lamp through him (radians), how far
 *  behind him each lies and how far across it is (m), and the camera's height over them */
const SECTOR = [-0.3, -0.15, 0, 0.15, 0.3];
const OFFS = [0.6, 1.2, 1.8, 2.6];
const ACROSS = 0.4;
const OVER = 8;
/** the least his shadow must take of a patch's light, the spots round the lamp tried for paving behind him, and the
 *  frames he's given at each (the casting lights to settle) */
const LEAST_DARKER = 0.15;
/** the least each lamp's shadow of him must take between two lamps: under the engine each lamp is read from its light
 *  cache past 3 m of it (`engine/lightCache.ts`), its shadows as soft as a cell, and the farther lamp's took 10 to
 *  16% at the pairs three read over 15% at (on main as here); none takes nothing, the canary's 0% */
const LEAST_BETWEEN = 0.08;
/** the least share of a patch's light his moon shadow must take, the lamps' shadows held off (the moon's shadow
 *  always there: "moon shadow always there plus 1 or more shadows from lights"): 1.5 m from a lamp its light is most
 *  of the ground's, and his moon shadow took 9% of it on the grass under three; under the engine 6% by lamp 8 and
 *  12 to 28% by every other (`ALONG_HIS_SHADOW`); none takes nothing */
const LEAST_MOON = 0.03;
/** how tall he stands (m), and where along his moon shadow the patches lie (shares of its length): at `OFFS`, 0.6
 *  to 2.6 m behind him, the moon's high at midnight and his shadow by lamp 8 reached the nearest patch alone, by its
 *  edge, as his idle pose let it: it read 0 to 8% from run to run, on main too, and failed the suite's shard 1 */
const HIS_HEIGHT = 1.8;
const ALONG_HIS_SHADOW = [0.2, 0.4, 0.6, 0.8];
const SPOTS = 32;
/** how far inside a road's edge the ground read must lie (m): the meadow's blades over the grass take no lamp's
 *  shadow */
const ON_ROAD = 0.5;
const SETTLE = 150;

/** The mean light of the ground `ACROSS` m square round `at`, in the frame drawn from over it. */
function lightRound(canvas: Canvas, at: Vec3): number {
  const middle = at.clone().project(G.camera);
  const side = at.clone().add(new Vec3(ACROSS / 2, 0, 0)).project(G.camera);
  const x = ((middle.x + 1) / 2) * canvas.width;
  const y = ((middle.y + 1) / 2) * canvas.height;
  const half = Math.max(2, Math.abs(((side.x - middle.x) / 2) * canvas.width));
  let sum = 0;
  let count = 0;
  for (let py = Math.floor(y - half); py <= y + half; py++) {
    for (let px = Math.floor(x - half); px <= x + half; px++) {
      if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) continue;
      sum += topLight(canvas, (py * canvas.width + px) * 4);
      count++;
    }
  }
  return count ? sum / count : 0;
}

/** The point lights casting now (the lamps' at midnight). */
function castingLights(): PointLight[] {
  const lights: PointLight[] = [];
  G.scene.traverse((o) => {
    const light = o as PointLight;
    if (light.isPointLight && light.castShadow && light.intensity > 0) lights.push(light);
  });
  return lights;
}

/** On the Rust engine (`src/engine`), the lamps' shadows at `strength`, the still ones and the movers': it reads no
 *  light's own `shadow.intensity`, so with those alone held off both readings were the same and his shadow read 0%
 *  of every patch while the frame showed it. Its switch is the game's tunable (`rust.lampShadows`), read each frame;
 *  nothing on three's renderers. */
function engineLampShadows(strength: number): void {
  if (document.getElementById('rust-canvas')) window.__tune?.('rust.lampShadows', [strength]);
}

/** The middle of `patches`. */
function middleOf(patches: Vec3[]): Vec3 {
  const middle = new Vec3();
  for (const at of patches) middle.add(at);
  return middle.divideScalar(Math.max(1, patches.length));
}

/**
 * The ground's light round each of `patches`, all read from one frame drawn from straight over their middle (they
 * lie within 3 m of it, well inside the view from `OVER`), the point lights' shadows at `strength` (or as they are),
 * the game's camera given back after. A frame was drawn and read back for each patch: 120 by each lamp's stand,
 * which made this check the village's longest, 309 s of the suite's 2259 on the lent PC.
 */
function readOver(lab: Lab, patches: Vec3[], strength: number | null): number[] {
  if (!patches.length) return [];
  const camera = G.camera;
  const kept = { at: camera.position.clone(), turn: camera.quaternion.clone() };
  const lights = castingLights();
  const strengths = lights.map((light) => light.shadow.intensity);
  if (strength !== null) for (const light of lights) light.shadow.intensity = strength;
  if (strength !== null) engineLampShadows(strength);
  const over = middleOf(patches);
  camera.position.set(over.x + 0.01, over.y + OVER, over.z);
  camera.lookAt(over);
  camera.updateMatrixWorld();
  try {
    const canvas = drawFrame(lab);
    return patches.map((at) => lightRound(canvas, at));
  } finally {
    lights.forEach((light, i) => {
      light.shadow.intensity = strengths[i];
    });
    if (strength !== null) engineLampShadows(1);
    camera.position.copy(kept.at);
    camera.quaternion.copy(kept.turn);
    camera.updateMatrixWorld();
  }
}

/** The hero casting no shadow (the canary's fault, and the reading without his): every part of him, or casting
 *  again as he did. */
function heroCasts(on: boolean, kept: Map<Node, boolean>): void {
  const toggle = (part: Node): void => {
    if (!on) {
      if (!kept.has(part)) kept.set(part, part.castShadow);
      part.castShadow = false;
    } else if (kept.has(part)) {
      part.castShadow = kept.get(part)!;
    }
  };
  G.player.obj.traverse(toggle);
  // Merged HeroAsOne shadow casters live under the shared scene holder rather than `G.player.obj`.
  for (const caster of heroCastersOf(G.player.obj)) toggle(caster);
  if (on) kept.clear();
  engineCastsAll(on);
}

/** On the Rust engine, whether the sun's shadow map is kept on the frames the game leaves it out of
 *  (`rust.shadowTurns`): drawn every frame while he's read casting and not, stood still, as the game's movers are. */
function engineShadowTurns(on: boolean): void {
  if (document.getElementById('rust-canvas')) window.__tune?.('rust.shadowTurns', [on ? 1 : 0]);
}

/** On the Rust engine, whether what takes a shadow casts one too (its `rust.castAll`, on as it boots: the village's
 *  still things are in maps of three's the engine hasn't got). Left on, a hero told to cast nothing cast on, as he
 *  takes shadows: both readings were the same, and his shadows read 0%. Off while he casts nothing, and what stands
 *  still casts nothing then either; the patches read lie on open paving behind him. */
function engineCastsAll(on: boolean): void {
  if (document.getElementById('rust-canvas')) window.__tune?.('rust.castAll', [on ? 1 : 0]);
}

/** The share of the ground's light round each of `patches` the lamps' shadows take, read with them at their
 *  strength and held off. */
function lampsTake(lab: Lab, patches: Vec3[]): number[] {
  const shadowed = readOver(lab, patches, null);
  const unshadowed = readOver(lab, patches, 0);
  return patches.map((_, i) => 1 - shadowed[i] / Math.max(unshadowed[i], 1e-3));
}

/** Whether (x, z) is paved: on the square or a road, `ON_ROAD` inside its edge. */
function paved(x: number, z: number): boolean {
  if (Math.hypot(x, z) < SQUARE_R - ON_ROAD) return true;
  return roadLines.some((road) => toPolyline(x, z, road.line) < road.width / 2 - ON_ROAD);
}

/** The patches of ground behind a hero at `spot`, away from `lamp`: across a sector of it, `offs` m behind. */
function behind(spot: Vec3, lamp: Vec3, offs: number[] = OFFS): Vec3[] {
  const away = Math.atan2(spot.x - lamp.x, spot.z - lamp.z);
  const patches: Vec3[] = [];
  for (const turn of SECTOR) {
    for (const off of offs) {
      const at = new Vec3(spot.x + Math.sin(away + turn) * off, 0, spot.z + Math.cos(away + turn) * off);
      at.y = groundHeight(at.x, at.z);
      patches.push(at);
    }
  }
  return patches;
}

/** Where round `lamp`, `by` m off it, the hero may stand to be read, the ones to try first at the head: those with
 *  paving behind him, then the rest (on the grass), and whether each is paved. */
function spotsBy(lamp: Vec3, by: number): { spot: Vec3; paved: boolean }[] {
  const spots = Array.from({ length: SPOTS }, (_, k) => {
    const a = (k / SPOTS) * Math.PI * 2;
    const spot = new Vec3(lamp.x + Math.sin(a) * by, 0, lamp.z + Math.cos(a) * by);
    spot.y = groundHeight(spot.x, spot.z);
    return spot;
  });
  const each = spots.map((spot) => ({ spot, paved: behind(spot, lamp).every((at) => paved(at.x, at.z)) }));
  return [...each.filter((one) => one.paved), ...each.filter((one) => !one.paved)];
}

/** The hero stood at `spot` facing `lamp`, let settle (the casting lights to take it); the patches behind him, or
 *  null where he couldn't stand there. */
async function standBy(lab: Lab, spot: Vec3, lamp: Vec3): Promise<Vec3[] | null> {
  G.player.walkTo = null;
  G.player.place(spot, Math.atan2(lamp.x - spot.x, lamp.z - spot.z));
  await lab.step(SETTLE);
  if (Math.hypot(G.player.pos.x - spot.x, G.player.pos.z - spot.z) > 0.2) return null;
  return behind(G.player.pos.clone(), lamp);
}

/** The hero stood `by` m off `lamp` at the first spot he can stand at: the patches behind him and whether he's on
 *  paving, or null where he can stand at none (the first on the grass alone was tried, and by the yard's lamp, where
 *  it was blocked, his shadow read as missing). */
async function standOff(lab: Lab, lamp: Vec3, by: number): Promise<{ patches: Vec3[]; paved: boolean } | null> {
  for (const { spot, paved: onPaving } of spotsBy(lamp, by)) {
    const patches = await standBy(lab, spot, lamp);
    if (patches) return { patches, paved: onPaving };
  }
  return null;
}

/** The most of a patch's light his shadow takes: what the lamps' shadows take there while he casts, less what they
 *  take while he doesn't (what stands still there). */
function mostHeTakes(lab: Lab, patches: Vec3[], casts: Map<Node, boolean>, canary: boolean): number {
  if (canary) heroCasts(false, casts);
  const casting = lampsTake(lab, patches);
  heroCasts(false, casts);
  const bare = lampsTake(lab, patches);
  heroCasts(true, casts);
  return Math.max(...casting.map((take, i) => take - bare[i]));
}

/** The moon, the village's light that casts as the sun does. */
function theMoon(): DirectionalLight {
  let moon: DirectionalLight | null = null;
  G.scene.traverse((o) => {
    const light = o as DirectionalLight;
    if (light.isDirectionalLight && light.castShadow) moon = light;
  });
  if (!moon) throw new Error('lab: village: no moon casting');
  return moon;
}

/** The patches behind a hero at `spot` away from the moon: along where its shadow of him falls, by its length. */
function behindFromMoon(spot: Vec3): Vec3[] {
  const moon = theMoon();
  const toMoon = moon.position.clone().sub(moon.target.position);
  const length = (HIS_HEIGHT * Math.hypot(toMoon.x, toMoon.z)) / Math.max(toMoon.y, 1e-3);
  const away = toMoon.setY(0).normalize();
  return behind(spot, spot.clone().add(away), ALONG_HIS_SHADOW.map((share) => share * length));
}

/** The most of a patch's light his moon shadow takes: what it darkens there while he casts, over the patch's light
 *  while he doesn't, the lamps' shadows held off throughout (with `canary`, read while he casts nothing). As a share
 *  of the moon's own light it read over 100%: the moon's shadow dims the sky's light there too (`AMBIENT_IN_SHADOW`
 *  in `core/renderer.ts`), and with the lamps' shadows his lamp shadows were in it. */
function mostOfTheMoon(lab: Lab, patches: Vec3[], casts: Map<Node, boolean>,
  canary: boolean): number {
  if (canary) heroCasts(false, casts);
  const casting = readOver(lab, patches, 0);
  heroCasts(false, casts);
  const bare = readOver(lab, patches, 0);
  heroCasts(true, casts);
  return Math.max(...patches.map((_, i) => 1 - casting[i] / Math.max(bare[i], 1e-3)));
}

/** The ground round `patches` pictured from straight over their middle, as `readOver` reads it, the lamps' shadows
 *  held off: what the moon's reading sees, to look at when it disagrees with the game's own view. */
async function picturedOver(lab: Lab, patches: Vec3[], label: string): Promise<Pictured> {
  const camera = G.camera;
  const kept = { at: camera.position.clone(), turn: camera.quaternion.clone() };
  const over = middleOf(patches);
  camera.position.set(over.x + 0.01, over.y + OVER, over.z);
  camera.lookAt(over);
  camera.updateMatrixWorld();
  engineLampShadows(0);
  try {
    return await lab.screen(label);
  } finally {
    engineLampShadows(1);
    camera.position.copy(kept.at);
    camera.quaternion.copy(kept.turn);
    camera.updateMatrixWorld();
  }
}

/** One lamp's reading: the most his shadow takes behind him by it at each of `BYS`, the most his moon shadow takes
 *  of a patch's light there, and whether he stood on paving. */
interface ByLamp { lamp: number; his: (number | null)[]; moon: (number | null)[]; paved: boolean }

/** The hero by each street lamp in turn at midnight: the lamps' shadows taking more of the ground behind him while he
 *  casts (from play, "your light test for each light need to test SHADOW, it was missing for half of them"). */
export async function heroShadowByLamp(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const lanterns = G.arena.village.lanterns;
  holdHour(0);
  const casts = new Map<Node, boolean>();
  const read: ByLamp[] = [];
  const moments: Pictured[] = [];
  // (his shadow drawn every frame: it's read with him casting and not, stood still, which a level that draws the
  // movers only as they move never sees change)
  holdShadowsOnMove('every');
  engineShadowTurns(false);
  try {
    await lab.step(SETTLE);
    if (!castingLights().length) throw new Error('lab: village: no lamp casting at midnight');
    for (let lamp = 0; lamp < lanterns.length; lamp++) {
      const planted = canary && lamp === lanterns.length - 1;
      const reading: ByLamp = { lamp, his: [], moon: [], paved: true };
      for (const by of BYS) {
        const stood = await standOff(lab, lanterns[lamp], by);
        reading.paved &&= stood?.paved ?? false;
        const patches = stood && stood.patches;
        reading.his.push(patches && mostHeTakes(lab, patches, casts, planted));
        const fromMoon = patches && behindFromMoon(G.player.pos.clone());
        reading.moon.push(fromMoon && mostOfTheMoon(lab, fromMoon, casts, planted));
        if (fromMoon && lamp === 0 && by === BYS[0]) {
          moments.push(await picturedOver(lab, fromMoon, 'from over the ground away from the moon, by lamp 0'));
        }
      }
      read.push(reading);
    }
  } finally {
    holdShadowsOnMove('level');
    engineShadowTurns(true);
    heroCasts(true, casts);
    holdHour(null);
  }
  return { ...shadowsChecked(read, canary), moments };
}

/** the most two lamps may stand apart for him to be read between them (m: each casting light's reach is 15), where
 *  along the way from one to the other he's tried (the shares of it, halfway first), and the least patches behind him
 *  away from each that must be paved (of 20). Each spot passed over sends him further from one lamp, and the far
 *  lamp's shadow fades with it: the shares go out from halfway by twentieths, and 7 patches are enough to read (the
 *  darkest of them is read). At 8, by tenths, the grown village's lamp on the Thornwood road, 0.3 m off where it
 *  stood, left 7 paved at 0.4 of the way from it, and he was read at 0.3, 7 m from the other lamp, whose shadow of
 *  him took 6% there (14% at 0.4); by twentieths, the Crypt road's first lamp, 0.9 m further out, left 7 at halfway
 *  from the stair's lamp, and he was read 6.7 m from it, its shadow 3% (18% at halfway on main) */
const BETWEEN_MOST = 24;
const ALONG = [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7];
const LEAST_PAVED = 7;
/** the farthest he's read from either lamp (m): past it the far lamp's shadow of him has faded, as the shares above
 *  say. Lamps 2 and 7 have too little paving at halfway, and he was read 0.3 of the way, 9.7 m from lamp 7, whose
 *  shadow took 2% there (lamps 1 and 7 at 7.8 m took 13%): such a pair is left out, as one with no paving is */
const FARTHEST_READ = 8.5;

/** Two lamps and the spots between them where those two are the nearest lamps (the two casting there). */
interface Pair { lamps: [number, number]; spots: Vec3[] }

/** The patches behind a hero at `spot` away from `lamp` that lie on paving. */
function pavedBehind(spot: Vec3, lamp: Vec3): Vec3[] {
  return behind(spot, lamp).filter((at) => paved(at.x, at.z));
}

/** The spots between lamps `a` and `b` with paving enough behind them away from each, and those two nearest. */
function spotsBetween(a: number, b: number): Vec3[] {
  const lanterns = G.arena.village.lanterns;
  const off = (lamp: Vec3, spot: Vec3): number => Math.hypot(lamp.x - spot.x, lamp.z - spot.z);
  const spots: Vec3[] = [];
  for (const share of ALONG) {
    const spot = new Vec3().lerpVectors(lanterns[a], lanterns[b], share);
    spot.y = groundHeight(spot.x, spot.z);
    const farthest = Math.max(off(lanterns[a], spot), off(lanterns[b], spot));
    const nearer = lanterns.some((lamp, i) => i !== a && i !== b && off(lamp, spot) < farthest);
    if (farthest > FARTHEST_READ) continue;
    const paving = [a, b].every((i) => pavedBehind(spot, lanterns[i]).length >= LEAST_PAVED);
    if (!nearer && paving) spots.push(spot);
  }
  return spots;
}

/** Every two lamps near each other with spots between them to read him at. */
function pairsToStandBetween(): Pair[] {
  const lanterns = G.arena.village.lanterns;
  const pairs: Pair[] = [];
  for (let a = 0; a < lanterns.length; a++) {
    for (let b = a + 1; b < lanterns.length; b++) {
      if (Math.hypot(lanterns[a].x - lanterns[b].x, lanterns[a].z - lanterns[b].z) > BETWEEN_MOST) continue;
      const spots = spotsBetween(a, b);
      if (spots.length) pairs.push({ lamps: [a, b], spots });
    }
  }
  return pairs;
}

/** Two lamps' readings, the most his shadow takes behind him away from each, as he stands between them, and the
 *  most his moon shadow takes of a patch's light there. */
interface BetweenRead { lamps: [number, number]; his: [number, number] | null; moon: number | null; off?: string }

/** How far he stands from each of two lamps (m), as a reading says it. */
function offEach(a: Vec3, b: Vec3): string {
  const at = G.player.pos;
  return `${Math.hypot(a.x - at.x, a.z - at.z).toFixed(1)}/${Math.hypot(b.x - at.x, b.z - at.z).toFixed(1)} m`;
}

/** The hero halfway between every two lamps near each other at midnight: his shadow from each (from play, "supposed
 *  to be 2 shadows here, right ? from both lights"). `canary` stops him casting for the last pair's second lamp's
 *  reading, which must be found. */
export async function heroShadowBetweenLamps(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const lanterns = G.arena.village.lanterns;
  holdHour(0);
  const casts = new Map<Node, boolean>();
  const read: BetweenRead[] = [];
  holdShadowsOnMove('every');
  // (the moon's map drawn on every frame read: kept on a frame between its turns, it held him casting as he
  // stopped, and his moon shadow read 0% between every two lamps)
  engineShadowTurns(false);
  try {
    await lab.step(SETTLE);
    const pairs = pairsToStandBetween();
    if (!pairs.length) throw new Error('lab: village: no two lamps with paving between them');
    for (const [k, { lamps: [a, b], spots }] of pairs.entries()) {
      let stood = null;
      // (the first spot he can stand on: halfway may be in the fountain)
      for (const spot of spots) {
        stood = await standBy(lab, spot, lanterns[b]);
        if (stood) break;
      }
      if (!stood) {
        read.push({ lamps: [a, b], his: null, moon: null });
        continue;
      }
      const fromB = pavedBehind(G.player.pos.clone(), lanterns[b]);
      const planted = canary && k === pairs.length - 1;
      const hisA = mostHeTakes(lab, pavedBehind(G.player.pos.clone(), lanterns[a]), casts, false);
      const hisB = mostHeTakes(lab, fromB, casts, planted);
      const moon = mostOfTheMoon(lab, behindFromMoon(G.player.pos.clone()), casts, false);
      read.push({ lamps: [a, b], his: [hisA, hisB], moon, off: offEach(lanterns[a], lanterns[b]) });
    }
  } finally {
    holdShadowsOnMove('level');
    engineShadowTurns(true);
    heroCasts(true, casts);
    holdHour(null);
  }
  return betweenChecked(read, canary);
}

/** The readings between lamps as lines and problems; with `canary`, whether the last pair's second was missing. */
function betweenChecked(read: BetweenRead[], canary: boolean): LightsChecked {
  const each = read.map(({ lamps: [a, b], his, moon, off }) => his === null ? `${a}|${b} no stand`
    : `${a}|${b} ${his.map(percent).join('/')} moon ${percent(moon)} (${off} off)`);
  const line = `hero's two lamp shadows: between two lamps, the most each one's shadows take of a patch behind him `
    + `away from it while he casts, over while he doesn't, and the most his moon shadow takes of a patch's light: `
    + `${each.join(', ')}`;
  // (a pair he can stand nowhere between, the fountain between them, is no fault of the shadows)
  const missing = read.filter(({ his, moon }) => his !== null
    && (his.some((take) => take < LEAST_BETWEEN) || moon === null || moon < LEAST_MOON));
  if (canary) {
    const last = read[read.length - 1];
    const caught = last.his !== null && last.his[1] < LEAST_BETWEEN && last.his[0] >= LEAST_BETWEEN;
    return { lines: [line], problems: [], caught, moments: [] };
  }
  const problems = missing.map(({ lamps: [a, b] }) => `${line}: between lamps ${a} and ${b} one shadow is missing`);
  return { lines: [line], problems, caught: null, moments: [] };
}

/** A share as a whole percentage, or why there is none. */
const percent = (share: number | null): string => share === null ? 'no stand' : `${(share * 100).toFixed(0)}%`;

/** Whether a lamp's readings show his shadow missing, from the lamp or from the moon. */
const shadowMissing = ({ his, moon }: ByLamp): boolean => his.some((take) => take === null || take < LEAST_DARKER)
  || moon.some((take) => take === null || take < LEAST_MOON);

/** The readings by every lamp as lines and problems; with `canary`, whether the last lamp's was found missing. */
function shadowsChecked(read: ByLamp[], canary: boolean): LightsChecked {
  const each = read.map(({ lamp, his, moon, paved: onPaving }) => `${lamp} ${his.map(percent).join('/')} `
    + `moon ${moon.map(percent).join('/')}${onPaving ? '' : ' (grass)'}`);
  const line = `hero's lamp and moon shadows: by each lamp, ${BYS.join(' and ')} m off it, the most the lamps' `
    + `shadows take of a patch behind him while he casts, over what they take there while he doesn't; and the most his `
    + `moon shadow takes of a patch's light away from the moon: ${each.join(', ')}`;
  const missing = read.filter(shadowMissing);
  if (canary) {
    const last = read[read.length - 1].lamp;
    return { lines: [line], problems: [], caught: missing.some(({ lamp }) => lamp === last), moments: [] };
  }
  const problems = missing.map(({ lamp }) => `${line}: by lamp ${lamp} a shadow of his is missing`);
  return { lines: [line], problems, caught: null, moments: [] };
}
