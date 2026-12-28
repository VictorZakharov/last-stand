// The fountain in the middle of the village's square (world/village.ts), in three tiers: an octagonal basin, a pilaster
// and a finial at each of its corners; a pedestal rising out of it, four spouts on it arcing water into the basin; a
// scalloped bowl on the pedestal spilling a curtain into the basin, and a small bowl over that under a carved finial,
// spilling into the bowl below, a jet rising from its tip. The water is see-through, clearer looked down into and
// more of a mirror at a glancing angle, its normal bent by rings running out from where water falls on it; the basin's
// floor under it is lit by caustics drifting over it. The falling water is a streaked picture scrolled along thin
// shells and tubes, the foam a picture turning where it lands: their textures' offsets and the game's clock are all
// that move, so nothing compiles after the village's warm-up. What of its light is the sky's (the caustics, the falling
// water's glow) follows the hour (`FountainLight`): by night it's lit by the lamps alone.
import { rustLook } from '../engine/custom';
import { causticsLook, fallingLook, waterLook } from '../engine/looks/water';
import {
  Bezier2Curve3, CanvasTexture, CatmullRom3, DoubleSide, Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node, Outline,
  Sphere, Texture, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { streakTexture } from './fallingStreaks';
import { seeThrough } from '../core/seeThrough';
import { mulberry } from '../util';
import type { Obstacle } from '../types';
import { standing } from './solids';
import { frayedSpill, splashing, type Spill } from './fountainFalls';
import type { Updater } from './props';
import { BOWL, carvedBasin, carvedTiers, CORNERS, FIRST_CORNER, FOUNTAIN, SPOUT, TOP } from './fountainStone';

export { FOUNTAIN };

/** Whether (x, z) lies over the basin's water, inside its octagon's faces. */
export const inBasin = (x: number, z: number): boolean => Math.hypot(x, z)
  < (FOUNTAIN.r - FOUNTAIN.rim) * Math.cos(Math.PI / 8);

/** What an arrow lying at (x, z) lies on over the village's ground (m): the basin's floor, its rim's top; nothing elsewhere. */
export function basinTop(x: number, z: number): number {
  if (inBasin(x, z)) return FOUNTAIN.floor;
  return Math.hypot(x, z) < FOUNTAIN.r ? FOUNTAIN.high : 0;
}

/** how far past the middle bowl's radius its scallops can reach (m) */
const TIERS_PAST = 0.2;

/** the falling water's and the foam's glow at full day (the sky's light scattered through them), and the least of
 *  their glow and of the caustics by night (a share of the day's): from play, "I dont think water reflects light
 *  correctly", its curtains and its floor's web shone cyan at midnight */
const FALLING_GLOW = 0x2a3c42;
const NIGHT_LEAST = 0.06;
/** the share of the falling water's and the foam's whiteness left by night: a sheet of water scatters little of a
 *  light that isn't the sky's, and near white it took the moon and the lamps as paint does (at 0.3, lit by every
 *  street lamp at once, `core/lamps.ts`, the sheets shone a warm brown: "fountain reflections messed up") */
const NIGHT_WHITE = 0.25;
/** the share of the falling water's cover left by night: a sheet's streaks laid dark over what's behind it read as a
 *  brown cone, painted and opaque (a review), where a curtain of water by night is seen through, its streaks caught by
 *  the lamps */
const NIGHT_COVER = 0.3;
/** the share of the water's tint and its pale floor's colour left by night: lit by the night's blue sky light, the
 *  basin read as a lit cyan disc (a review: "bright, opaque cyan that looks lit from inside") */
const NIGHT_POOL = 0.25;

/** the share of the sky's light the water mirrors: the environment is the day's sky whatever the hour,
 *  and the scene's intensity for it, which three sets on every material taking it, is the village's at night too, so
 *  by night its mirror of it shone cyan, the lamps' glints lost in it */
let skyLight = { value: 1 };

/** the water's roughness for the lights round it alone (its mirror of the sky keeps its own): a lamp is a point to
 *  three, and on the near mirror its glint was a spot past white the bloom spread into an orb on the water ("fountain
 *  reflections messed up"), where a lantern's panes, a hand across, glint as a softer streak; rougher for the lights
 *  as a renderer's lights with a size are (their source's size widening the lobe) */
const WATER_LIT_ROUGH = 0.12;
/** the share of the water's highlights the lights round it give (its mirror of the sky keeps its own): at full, a
 *  street lamp's glints 3 m off bloomed into a puddle of light (a review) */
const WATER_LIT_SHINE = 0.3;
/** the most light a glint on the water gives, just under the bloom's threshold (`renderer.ts`, 0.9): over it, the bloom
 *  spread each glint into a soft ball, the lamp's path a cloud of fireflies (a review), and uncapped by day the sun's
 *  lay a white blot across the basin to anyone looking at it from the sun's far side */
const GLINT_MOST = 0.8;

/** The fountain's light set for how much of the day's there is (0 by night, 1 by full day). */
export type FountainLight = (day: number) => void;

/** The fountain at (0, 0) of `scene`, an obstacle round its basin; its water moving by `updaters`. `fine`: its foot
 *  moulded, its jets thrown straight out between the curtains and breaking into drops as they fall (the castle's). */
export function buildFountain(scene: Node, coping: LitMaterial, obstacles: Obstacle[],
  updaters: Updater[], fine = false, stone?: { basin: Geometry; tiers: Geometry }): FountainLight {
  const steps = fountainSteps(scene, coping, obstacles, updaters, fine, stone);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** Build each curtain and stream separately so the drops can be made across frames. */
export function* fountainSteps(scene: Node, coping: LitMaterial, obstacles: Obstacle[],
  updaters: Updater[], fine = false, stone?: { basin: Geometry; tiers: Geometry }): Generator<void, FountainLight> {
  const g = new Node();
  g.name = 'fountain';
  scene.add(g);
  const { r, rim, high, water, floor } = FOUNTAIN;
  const limestone = seeThrough(coping.clone(), 'prop');
  limestone.vertexColors = true;
  limestone.normalScale.set(0.65, 0.65);
  const wall = new Mesh(stone?.basin ?? carvedBasin(), limestone);
  const tiers = new Mesh(stone?.tiers ?? carvedTiers(fine), limestone);
  g.add(wall, tiers);
  // the floor under the water, its caustics, and the water
  const inside = r - rim;
  const sunlit = { value: 1 };
  skyLight = sunlit;
  const floorMat = causticFloor(sunlit);
  flat(g, octagon(inside), floor, floorMat);
  // (one look for the three pools, drawn as one: `asOne` below)
  const pools = [waterMaterial(0x3d6f78)];
  const surfaces = [flat(g, octagon(inside), water, pools[0])];
  surfaces.push(flat(g, bowlPool(), BOWL.water, pools[0]), flat(g, circle(0.5), TOP.water, pools[0]));
  // the falling water: curtains over each bowl's rim, the jet from the finial's tip, the spouts' arcs
  const streaks = streakTexture();
  const curtain = fallingWater(streaks, 0.52, 1.6), jetMat = fallingWater(streaks, 0.5, -2.4);
  const spills: Spill[] = [
    { r0: BOWL.r, r1: BOWL.r + 0.38, bottom: water, top: BOWL.water + 0.06 },
    { r0: TOP.r, r1: TOP.r + 0.2, bottom: BOWL.water, top: TOP.water + 0.04 },
  ];
  const curtains: Mesh[] = [];
  for (const spill of spills) {
    if (fine) {
      yield;
      const frayed = new Mesh(frayedSpill(spill, CORNERS), curtain);
      g.add(frayed);
      curtains.push(frayed);
    } else curtains.push(shell(g, spill.r0, spill.r1, spill.bottom, spill.top, curtain));
  }
  const jet = new Mesh(shapes.cylinder(0.015, 0.03, 0.4, 8, 1, true), jetMat);
  jet.position.y = TOP.tip + 0.2;
  g.add(jet);
  // (the arcs first: merged, the jet and they are sorted where the first stood, `asOne`, and the arcs cross the
  // curtain and the foam where the jet stands clear over the top bowl)
  const streams: Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    if (fine) yield;
    const stream = fine ? breakingArc(k * Math.PI / 2 + SPOUT.between, jetMat, k) : arc(k * Math.PI / 2, jetMat);
    g.add(stream);
    streams.push(stream);
  }
  streams.push(jet);
  if (fine) yield;
  // The white water stays under the spills. Only the round splashes at the ends of the arcs turn.
  const foamMat = new LitMaterial({
    color: 0xeef6f8, emissive: FALLING_GLOW, roughness: 0.3, alphaMap: foamTexture(), transparent: true, opacity: 0.4,
    depthWrite: false, side: DoubleSide,
  });
  seeThrough(foamMat, 'prop');
  const foam: Geometry[] = [];
  for (let k = 0; k < CORNERS; k++) {
    for (const [out, y, size] of [[BOWL.r + 0.38, water, 0.36], [TOP.r + 0.2, BOWL.water, 0.17]]) {
      foam.push(shapes.circle(size, 16).rotateZ(k).rotateX(-Math.PI / 2).scale(1, 1, 0.63)
        .translate(0, y + 0.006, out).rotateY(k * Math.PI * 2 / CORNERS));
    }
  }
  g.add(new Mesh(mergeGeometries(foam), foamMat));
  const splashes: Mesh[] = [];
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + (fine ? SPOUT.between : Math.PI / 4);
    const splash = new Mesh(shapes.circle(0.28, 20).rotateX(-Math.PI / 2), foamMat);
    splash.position.set(Math.sin(a) * SPOUT.lands, water + 0.008, Math.cos(a) * SPOUT.lands);
    g.add(splash);
    splashes.push(splash);
  }
  const falling = new Set<Material>([curtain, jetMat, foamMat]);
  if (fine) thrown(g, spills, updaters, falling);
  g.traverse((o) => {
    if (o instanceof Mesh && !falling.has(o.material as Material) && !o.userData.water) {
      o.castShadow = o.receiveShadow = true;
    }
  });
  // Keep the pools, the curtains and the jets in their original blending order.
  for (const still of [surfaces, curtains, streams]) asOne(g, still);
  // (its basin stood round as drawn, its corners in: a circle 10 cm past its sides left each corner 12 cm outside)
  const [basin] = standing(wall, g, obstacles, { one: true, h: high });
  Object.assign(basin, { sight: { r: BOWL.r + 0.4, h: TOP.tip }, drawn: [wall] });
  // (the tiers stand taller than the basin stops a body: from play, "fountain should be a valid obstacle for arrows")
  obstacles.push({ x: 0, z: 0, r: BOWL.r + TIERS_PAST, h: TOP.tip, drawn: [tiers] });
  updaters.push((_dt, t) => {
    splashes.forEach((s, k) => { s.rotation.y = -t * 0.6 + k; });
  });
  const whites = [curtain, jetMat, foamMat].map((m) => m.color.clone());
  const covers = [curtain, jetMat].map((m) => m.opacity);
  const tints = [...pools, floorMat].map((m) => m.color.clone());
  return (day) => {
    const lit = NIGHT_LEAST + (1 - NIGHT_LEAST) * day;
    const white = NIGHT_WHITE + (1 - NIGHT_WHITE) * day;
    const tint = NIGHT_POOL + (1 - NIGHT_POOL) * day;
    [curtain, jetMat, foamMat].forEach((m, k) => m.color.copy(whites[k]).multiplyScalar(white));
    [curtain, jetMat].forEach((m, k) => { m.opacity = covers[k] * (NIGHT_COVER + (1 - NIGHT_COVER) * day); });
    [...pools, floorMat].forEach((m, k) => m.color.copy(tints[k]).multiplyScalar(tint));
    sunlit.value = lit;
    for (const m of [curtain, jetMat, foamMat]) m.emissiveIntensity = lit;
  };
}

/** The drops thrown up where each spill and each spout's stream lands. */
function thrown(g: Node, spills: readonly Spill[], updaters: Updater[], falling: Set<Material>): void {
  const drops = new LitMaterial({ color: 0xc9dde2, emissive: FALLING_GLOW, roughness: 0.25 });
  falling.add(drops);
  const round = (angle: number, out: number, y: number): Vec3 => new Vec3(Math.sin(angle) * out, y, Math.cos(angle) * out);
  const { mesh, move } = splashing([
    ...spills.flatMap(({ r1, bottom }, bowl) => Array.from({ length: CORNERS }, (_, k) => (
      { at: round((k * Math.PI * 2) / CORNERS, r1, bottom), out: bowl ? 0.08 : 0.17, high: bowl ? 0.06 : 0.13 }))),
    ...Array.from({ length: 4 }, (_, k) => ({ at: round((k * Math.PI) / 2 + SPOUT.between, SPOUT.lands, FOUNTAIN.water), out: 0.15, high: 0.16 })),
  ], drops);
  g.add(mesh);
  updaters.push((_dt, t) => move(t));
}

/** Draw water of one material in one pass, sorted as its first piece was. */
function asOne(g: Node, meshes: Mesh[]): void {
  const parts = meshes.map((mesh) => {
    mesh.updateMatrix();
    const part = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(part.attributes)) if (!['position', 'normal', 'uv'].includes(name)) part.deleteAttribute(name);
    return part.applyMatrix4(mesh.matrix);
  });
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error('fountain: its parts wouldn\'t merge');
  sortedAs(merged, parts[0]);
  for (const part of parts) part.dispose();
  const one = new Mesh(merged, meshes[0].material);
  one.castShadow = meshes[0].castShadow;
  one.receiveShadow = meshes[0].receiveShadow;
  g.add(one);
  for (const mesh of meshes) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
}

/**
 * `merged`'s bounds made a sphere round `first`'s middle, wide enough to hold all of it: three sorts what blends by its
 * bounds' middle, and a merge's own middle lay among all its pieces (the pools' rose to the bowls', and the basin's
 * water was drawn over the curtain falling into it, which vanished at its foot). Culling still meets all of it.
 */
function sortedAs(merged: Geometry, first: Geometry): void {
  first.computeBoundingSphere();
  const middle = first.boundingSphere!.center.clone();
  const position = merged.attributes.position;
  const point = new Vec3();
  let reach = 0;
  for (let k = 0; k < position.count; k++) reach = Math.max(reach, point.fromBufferAttribute(position, k).distanceTo(middle));
  merged.boundingSphere = new Sphere(middle, reach);
}

/** The basin's octagon inside its rim, `radius` to its corners, as a shape laid flat (its corners the basin's). */
function octagon(radius: number): Outline {
  const s = new Outline();
  for (let k = 0; k <= CORNERS; k++) {
    const a = FIRST_CORNER + k * Math.PI * 2 / CORNERS;
    if (k === 0) s.moveTo(Math.sin(a) * radius, -Math.cos(a) * radius);
    else s.lineTo(Math.sin(a) * radius, -Math.cos(a) * radius);
  }
  return s;
}

/** Follow the middle bowl's lip: a circle leaves dry crescents inside the lobes. */
function bowlPool(): Outline {
  const pool = new Outline();
  for (let k = 0; k <= 64; k++) {
    const a = k * Math.PI / 32, r = BOWL.r - 0.075 + 0.045 * Math.cos(8 * a);
    if (!k) pool.moveTo(0, -r);
    else pool.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
  }
  return pool;
}

/** A circle as a shape laid flat. */
function circle(radius: number): Outline {
  const s = new Outline();
  s.absarc(0, 0, radius, 0, Math.PI * 2, false);
  return s;
}

/** A flat surface of `shape` at height `y` (water, or the floor under it). */
function flat(g: Node, shape: Outline, y: number, m: Material): Mesh {
  const geometry = shapes.flat(shape, 24).rotateX(-Math.PI / 2);
  const uv = geometry.attributes.uv, p = geometry.attributes.position;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, p.getX(k), p.getZ(k));
  const mesh = new Mesh(geometry, m);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.userData.water = true;
  g.add(mesh);
  return mesh;
}

/** A spill over each scallop. The sheets leave the lip almost horizontally and narrow as they fall.
 *  Start each on a different part of the streak map so the same threads don't line up across the bowl. */
function shell(g: Node, r0: number, r1: number, bottom: number, top: number, m: Material): Mesh {
  const random = mulberry(Math.round(r0 * 1000));
  const sheets: Geometry[] = [];
  for (let k = 0; k < CORNERS; k++) {
    const width = 0.22 + random() * 0.14;
    const start = k * Math.PI * 2 / CORNERS - width / 2;
    const sheet = shapes.cylinder(r0, r1, top - bottom, 6, 4, true, start, width);
    const { position, uv } = sheet.attributes;
    const u0 = random(), v0 = random();
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), t = 1 - uv.getY(i);
      const a = start + width * (0.5 + (u - 0.5) * (1 - t * 0.35));
      const radius = r0 + (r1 - r0) * t + r0 * 0.04 * Math.cos(8 * a) * (1 - t);
      position.setXYZ(i, radius * Math.sin(a), top - (top - bottom) * t * t, radius * Math.cos(a));
      uv.setXY(i, u0 + u * width * r0 * 1.6, v0 + 1 - t);
    }
    sheet.computeVertexNormals();
    sheets.push(sheet);
  }
  const mesh = new Mesh(mergeGeometries(sheets), m);
  g.add(mesh);
  return mesh;
}

/** A spout's arc of water (the spout facing `a` rad round), out and down into the basin, its streaks along it. */
function arc(a: number, m: Material): Mesh {
  const dir = (out: number, y: number): Vec3 => new Vec3(Math.sin(a) * out, y, Math.cos(a) * out);
  const turned = a + Math.PI / 4;
  const landing = new Vec3(Math.sin(turned) * SPOUT.lands, FOUNTAIN.water, Math.cos(turned) * SPOUT.lands);
  const curve = new Bezier2Curve3(dir(SPOUT.at + 0.12, SPOUT.y), dir(SPOUT.at + 0.9, SPOUT.y + 0.65), landing);
  const geometry = shapes.tube(curve, 24, 0.016, 6, false);
  // (along the tube as v, so the streaks run down it as they do the curtains)
  const uv = geometry.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getY(k), uv.getX(k) * 2);
  return new Mesh(geometry, m);
}

/** A spout's arc thrown straight out (`a` rad round), thinning as it goes and broken into drops before it lands. */
function breakingArc(a: number, m: Material, seed: number): Mesh {
  const at = (share: number, up = 0, aside = 0): Vec3 => {
    const out = SPOUT.at + 0.12 + (SPOUT.lands - SPOUT.at - 0.12) * share;
    const y = SPOUT.y + 1.12 * share - (1.12 + SPOUT.y - FOUNTAIN.water) * share * share + up;
    return new Vec3(Math.sin(a) * out + Math.cos(a) * aside, y, Math.cos(a) * out - Math.sin(a) * aside);
  };
  const random = mulberry(400 + seed);
  const [whole, steps, sides] = [0.66, 22, 7];
  const line = new CatmullRom3(Array.from({ length: 12 }, (_, k) => at((k / 11) * whole)));
  const stream = shapes.tube(line, steps, 1, sides, false);
  const { position, uv } = stream.attributes;
  const middle = new Vec3(), point = new Vec3();
  for (let step = 0; step <= steps; step++) {
    line.getPointAt(step / steps, middle);
    const r = 0.017 - 0.008 * (step / steps) + (random() - 0.5) * 0.004 * (step / steps);
    for (let k = 0; k <= sides; k++) {
      const i = step * (sides + 1) + k;
      point.fromBufferAttribute(position, i).sub(middle).multiplyScalar(r).add(middle);
      position.setXYZ(i, point.x, point.y, point.z);
      uv.setXY(i, k / sides, (step / steps) * 1.4);
    }
  }
  const parts: Geometry[] = [stream.toNonIndexed()];
  for (let k = 0; k < 26; k++) {
    const share = whole - 0.03 + ((1.03 - whole) * (k + random() * 0.8)) / 26;
    const loose = (share - whole) * 0.14;
    const drop = shapes.octahedron(0.006 + random() * 0.0065, 1);
    drop.scale(1, 1.5, 1);
    const spot = at(share, (random() - 0.5) * loose, (random() - 0.5) * loose);
    parts.push(drop.translate(spot.x, spot.y, spot.z));
  }
  return new Mesh(mergeGeometries(parts)!, m);
}

/**
 * Water: see-through and tinted, the sky in it, clearer looked down into and more of a mirror at a glancing angle; its
 * normal bent by rings running out from the middle (where the water falls) and two slow crossing swells, all on the
 * engine's frame clock.
 */
function waterMaterial(colour: number): LitMaterial {
  const m = new LitMaterial({
    color: colour, roughness: 0.1, metalness: 0.1, transparent: true, depthWrite: false,
  });
  rustLook(m, waterLook(skyLight, { rough: WATER_LIT_ROUGH, shine: WATER_LIT_SHINE }));
  // (each glint held under the bloom's threshold: the engine holds a material's light to it)
  m.userData.litMost = GLINT_MOST;
  return seeThrough(m, 'prop');
}

/**
 * The basin's floor: pale stone with the light the water above focuses drifting over it, a web of bright lines that
 * shifts as the ripples do (two warped grids of waves, their troughs' meeting lit), on the game's clock.
 */
function causticFloor(sunlit: { value: number }): LitMaterial {
  const m = new LitMaterial({ color: 0x8f9a92, roughness: 0.85 });
  rustLook(m, causticsLook(sunlit));
  return seeThrough(m, 'propFoot');
}

/** Falling water, see-through between streaks, moving at `speed` tiles per second. */
function fallingWater(streaks: Texture, opacity: number, speed: number): LitMaterial {
  const m = new LitMaterial({
    color: 0xdfeef2, emissive: FALLING_GLOW, roughness: 0.85, alphaMap: streaks, transparent: true, opacity, depthWrite: false,
    side: DoubleSide,
  });
  rustLook(m, fallingLook(skyLight, speed));
  // (a hero behind the fountain showed through its stone, its water left whole over him)
  return seeThrough(m, 'prop');
}

/** Soft flecks of foam spreading out from the point of impact. */
function foamTexture(): Texture {
  const size = 256, c = canvasOf(size), x = ctx2d(c);
  const rng = mulberry(91);
  x.fillStyle = '#000';
  x.fillRect(0, 0, size, size);
  const inner = size * 0.06;
  // (a haze where the curtain strikes, thinning out: flecks alone, up to 5 px, read as a ring of white dots)
  const haze = x.createRadialGradient(size / 2, size / 2, inner, size / 2, size / 2, size / 2);
  haze.addColorStop(0, 'rgba(225, 225, 225, 0.95)');
  haze.addColorStop(0.45, 'rgba(165, 165, 165, 0.45)');
  haze.addColorStop(1, 'rgba(0, 0, 0, 0)');
  x.fillStyle = haze;
  x.fillRect(0, 0, size, size);
  for (let k = 0; k < 1400; k++) {
    const a = rng() * Math.PI * 2, out = rng(), d = out * size / 2;
    const r = 1.5 + rng() * 5 * (1 - out), bright = Math.round(255 * (1 - out * 0.8));
    const fleck = x.createRadialGradient(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, 0,
      size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, r);
    fleck.addColorStop(0, `rgba(${bright}, ${bright}, ${bright}, 0.6)`);
    fleck.addColorStop(1, `rgba(${bright}, ${bright}, ${bright}, 0)`);
    x.fillStyle = fleck;
    x.fillRect(size / 2 + Math.cos(a) * d - r, size / 2 + Math.sin(a) * d - r, r * 2, r * 2);
  }
  return new CanvasTexture(c);
}
