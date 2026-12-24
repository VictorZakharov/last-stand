// Building blocks shared by the biome arenas: the biome contract, UV-scaled boxes, instancing
// and geometry helpers, the spawn-portal membrane, the environment map and the static shadow bake.
import {
  Camera, CanvasTexture, Color, Curve, floats, Geometry, InstancedMesh,
  LightShadow, Material, Mesh, Node, PointLight, Texture,
  UnlitMaterial, Vec3, World,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HERO_SHADOW_LAYER } from '../core/layers';
import { seeThroughFade } from '../core/seeThrough';
import { membraneMaterial, spillMaterial } from './portalNodes';
import { daySkyMaterial, nightSkyMaterial } from './skyNodes';
import { ALL_STILL, type StillDrawn } from './culling';
export { bakeStaticShadows, bakeStaticShadowsSteps } from './shadowBake';
import { rand, TAU } from '../util';
import { particles } from '../fx/particles';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import type { Obstacle } from '../types';
import type { Prop } from './destructible';
import type { Relief } from './ground';
import type { Wall } from './wall';
import { runPhase } from './runPhase';
import { boulderGeo, boxUVs } from './rockGeo';

export { boulderGeo, boxUVs };
import type { Seat } from './seats';
import { boxWithUV, GATE_W, setInstance, staticShadow, STILL_SHADOW, WALL_R, type EnvColours, type RGB, type Updater } from './propKit';
// (the props' kit a room's builder loads, which names nothing of the page: world/propKit.ts)
export { boxWithUV, GATE_W, setInstance, staticShadow, WALL_R, type EnvColours, type RGB, type Updater };

/** A spawn gate: where enemies enter and the direction into the arena. */
export interface Portal { pos: Vec3; dir: Vec3; pulse(): void }

/** Scene-wide lighting a biome sets when it becomes active (the lights themselves are shared). */
export interface BiomeLook {
  background: number;
  fog: { color: number; near: number; far: number };
  hemi: { sky: number; ground: number; intensity: number };
  moon: { color: number; intensity: number; pos: [number, number, number] };
  /** its environment's colours: the map made as the biome is first shown (`envMap`) */
  env: EnvColours;
  envIntensity: number;
  /** how much brighter the biome's ordinary scenes are than the crypt's: scales the top view's large adaptation target (default 1) */
  adapt?: number;
}

/**
 * What a biome builder returns. Everything it creates goes into its own group, which is
 * hidden while another biome is active. Every biome must add the same number of point
 * lights (6): the light count is part of every lit shader, so a different count would
 * recompile them all when switching.
 */
export interface Biome {
  look: BiomeLook;
  obstacles: Obstacle[];
  /** the breakable ones among them (a prop's index is its id on the network) */
  props: Prop[];
  /** what an idle hero sits on (`world/seats.ts`) */
  seats?: Seat[];
  portals: Portal[];
  /** what lies on its floor that feet step onto (`world/ground.ts`) */
  relief?: Relief;
  /** its wall as drawn, and what stands beyond it (`world/wall.ts`): sealed by the arena once built */
  wall: Wall;
  setCalm(v: number): void;
  update(dt: number, t: number): void;
  /** the props a run shapes anew built again from its seed (the crypt's columns, the forest's stumps): the same on
   *  every game in co-op, as each judges its own hits on them */
  roll?(seed: number): void;
  /** What `roll` will build for `seed` made ahead, a piece a call, before the run that needs it (the lobby's next
   *  run): true once it's all made. `roll` with that seed takes it, with any other lets it go. */
  rollAhead?(seed: number): boolean;
}


/** whether the sun's shadow is of what stands still alone, drawn with the still shadows (`setSunShadowStill`) */
let sunStill = false;
/**
 * The sun's (the moon's) shadow of what stands still alone, drawn again only when that changes, as the braziers' is
 * (the quality level's, Very low's): its pass drew the whole biome again, 216k of the forest's 483k triangles a frame
 * and 31 draws (`lab draws --boot low`), of a world that never moves under a sun that never does. The heroes and the
 * foes then cast no shadow by it. On both renderers: a light's shadow is drawn by its `autoUpdate` on each.
 */
export function setSunShadowStill(on: boolean): void { sunStill = on; }
export const sunShadowStill = (): boolean => sunStill;
/** `object` and all under it standing still for good: their matrices made once, never again each frame (three makes
 *  every object's again as it renders, still or not: the village's cottages, lamps and walls were most of its 860). */
export function standStill(object: Node): void {
  object.updateMatrixWorld(true);
  object.traverse((part) => { part.matrixAutoUpdate = false; });
  object.matrixWorldAutoUpdate = false;
  // (never written again: what doesn't move isn't, `engine/stage.ts`)
  object.userData.standsStill = true;
}

/** pooled lights casting still shadows while they're lit at a lamp (`lampShadow`), and how often one has been
 *  asked to be drawn again (`drawLampShadows`) */
const lampShadows = new Set<PointLight>();
let lampsAsked = 0;
/** the lamp lights whose cubes are being drawn a face a frame (`drawLampShadows`), and the next face of each */
const lampFaces = new Map<PointLight, number>();
/** the faces of a cube */
const CUBE_FACES = 6;

/**
 * `light`, a pooled light lit at a lamp the hero walks past (the village's, `game/village.ts`), casting the still
 * shadows of what stands round it as a biome's warmest lights do, or no longer (`on`). Drawn every frame of all round
 * it, the hero too, two lamps' twelve faces were 6 ms of a frame's GPU on a desktop at midnight (`npm run lab -- perf
 * --village --hour 0`: 8.5 ms of shadows against 2.2 at noon), where the goal is a steady 144 frames a second.
 */
export function lampShadow(light: PointLight, on: boolean): void {
  light.castShadow = on;
  if (!on) {
    lampShadows.delete(light);
    lampFaces.delete(light);
    light.shadow.intensity = 1;
    return;
  }
  light.shadow.mapSize.set(STILL_SHADOW.size, STILL_SHADOW.size);
  light.shadow.camera.near = STILL_SHADOW.near;
  light.shadow.bias = STILL_SHADOW.bias;
  light.shadow.radius = STILL_SHADOW.radius;
  light.shadow.autoUpdate = false;
  lampShadows.add(light);
}

/** what moves that isn't a body: kept out of what's drawn still, and drawn over it each frame as the heroes are */
const movers: Node[] = [];
/** `group`, which moves, drawn over the kept shadow maps each frame. */
export function movesInShadows(group: Node): void {
  movers.push(group);
  group.traverse((part) => part.layers.enable(HERO_SHADOW_LAYER));
}
/** What moves that isn't a body, drawn over the kept shadow maps (`movesInShadows`). */
export const shadowMovers = (): readonly Node[] => movers;
/**
 * The lamps' still shadows asked to be drawn again, with the next frame's still ones; or `light`'s alone, moved to
 * another lamp, a face of its cube a frame over the next six (`nextLampFace`), ready once the last is drawn
 * (`lampShadowReady`: it lights nothing until then, `castOnNearest` in `game/village.ts`). Drawn at once, a hand-over
 * was both lamps' twelve faces of the village in one frame, 142 to 167 draws and 3.5M triangles on Very low, at every
 * lamp he walked past by night (#593; from play, "FPS is not stable, even on high end hardware").
 */
export function drawLampShadows(_light?: PointLight): void {
  // (no cube is kept and no face drawn alone)
  lampsAsked++;
}

/** Whether `light`'s cube is whole at the lamp it stands at, not being drawn a face a frame. */
export const lampShadowReady = (light: PointLight): boolean => !lampFaces.has(light);

/** The next face of a lamp's cube to draw, of those being drawn a face a frame, or null. */
export function nextLampFace(): { light: PointLight; face: number } | null {
  for (const [light, face] of lampFaces) return { light, face };
  return null;
}

/** `face` of `light`'s cube drawn: on to its next, or ready. */
export function lampFaceDrawn(light: PointLight, face: number): void {
  if (face + 1 < CUBE_FACES) lampFaces.set(light, face + 1);
  else lampFaces.delete(light);
}

/** The pooled lights casting the lamps' still shadows now (`lampShadow`). */
export const lampShadowLights = (): ReadonlySet<PointLight> => lampShadows;

/** How often the lamps' still shadows have been asked to be drawn again (`drawLampShadows`). */
export const lampShadowsAsked = (): number => lampsAsked;

/**
 * Where the shadow maps of `shown`'s still-shadow lights were drawn again, of what stands in it alone. Nothing is
 * drawn now:
 */
export function drawStillShadows(_renderer: unknown, _scene: World, _camera: Camera,
  _shown: Node, _kept: LightShadow, _drawn: StillDrawn = ALL_STILL): void {
  // (under the Rust engine none of three's shadow maps is read: the engine casts the sun's own. Drawn all the same,
  // three built its shaders for every still thing in view at each change of place, 4 s on a warm page and 20 s on
  // a cold one, the game stopped meanwhile. From play: "it cannot freeze 20sec")
}

/** how far a prop's contact shadow reaches past its circle (a share of its radius), and how dark its middle is */
const CONTACT_REACH = 1.7;
const CONTACT_DARK = 0.7;

/** A soft round shadow's alpha, dark in its middle and gone at its edge. */
function contactTexture(): CanvasTexture {
  const size = 128;
  const canvas = canvasOf(size);
  const g = ctx2d(canvas);
  const fall = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (let k = 0; k <= 8; k++) {
    // (eased out: a straight fall read as a disc with an edge)
    const t = k / 8;
    fall.addColorStop(t, `rgba(0,0,0,${((1 - t) ** 2 * (1 + t)).toFixed(3)})`);
  }
  g.fillStyle = fall;
  g.fillRect(0, 0, size, size);
  return textureFromCanvas(canvas, false);
}

/**
 * The contact shadows under a biome's props: a soft dark patch on the floor round each obstacle circle, one instanced
 * draw, gone with its prop as it breaks and back as it's restored. The moon's shadow falls away from a prop, and under
 * it the floor was lit to its foot by the sky: a fallen drum or a column stood on the floor as if pasted over it.
 * Returns its updater (each prop's patch shown while it stands).
 */
export function contactShadows(scene: Node, obstacles: Obstacle[],
  floor: (x: number, z: number) => number = () => 0): Updater {
  const circles = [...obstacles];
  const mat = new UnlitMaterial({
    color: 0x000000, alphaMap: contactTexture(), transparent: true, opacity: CONTACT_DARK, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new InstancedMesh(shapes.plane(1, 1).rotateX(-Math.PI / 2), mat, circles.length);
  const standing = circles.map(() => true);
  const place = (i: number, shown: boolean): void => {
    const o = circles[i], d = shown ? o.r * 2 * CONTACT_REACH : 0;
    // (just over the floor and the crypt's walks, under anything on them)
    setInstance(mesh, i, o.x, floor(o.x, o.z) + 0.03, o.z, 0, 0, 0, d, 1, d);
  };
  circles.forEach((_, i) => place(i, true));
  mesh.name = 'contact shadows';
  mesh.renderOrder = -1;
  scene.add(mesh);
  return () => {
    let changed = false;
    circles.forEach((o, i) => {
      const shown = !o.prop?.broken;
      if (shown === standing[i]) return;
      standing[i] = shown;
      place(i, shown);
      changed = true;
    });
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  };
}

/** `parts` marked as a tree's (its bark, its leaves, its roots, the copies casting their shadows): what the developer
 *  mode's Trees checkbox takes out of what's drawn (`src/dev/marked.ts`). Returns them. */
export function asTree<T extends Node>(...parts: T[]): T[] {
  for (const part of parts) part.userData.tree = true;
  return parts;
}

/** `parts` marked as grass (its blades, the copies `cullInCells` returns): what the developer mode's Grass checkbox
 *  takes out of what's drawn (`src/dev/marked.ts`). Returns them. */
export function asGrass<T extends Node>(...parts: T[]): T[] {
  for (const part of parts) part.userData.grass = true;
  return parts;
}

/** `material` marked as leaves' (leaf cards, fronds, fallen leaves, ivy): every mesh drawn in it is what the
 *  developer mode's Leaves checkbox takes out of what's drawn (`src/dev/marked.ts`). A mark on the material, as a
 *  tree's leaves are merged and culled into meshes of their own; its clones keep it. Returns it. */
export function asLeaves<M extends Material>(material: M): M {
  material.userData.leaves = true;
  return material;
}

/** where a biome's small trees may stand: `n` of them `near` to `far` m from the middle, `apart` from each other */
export interface TreeSpots { n: number; near: number; far: number; apart: number }
/**
 * Spots for a biome's small trees in the play area, one in each of `n` equal slices of the ring round the middle (drawn
 * anywhere, three of the forest's six stood within a quarter of it, by one gate), from a stream of their own (`rng`:
 * drawn from the biome's, every prop placed after them would move): clear of the gates' lanes (`laneGap`: an angle's
 * from the nearest gate's), of every obstacle by 1.5 m and of what `keepOff` says. A slice with no room has none.
 */
export function treeSpots(rng: () => number, { n, near, far, apart }: TreeSpots, laneGap: (a: number) => number,
  obstacles: Obstacle[], keepOff: (x: number, z: number) => boolean = () => false): [number, number][] {
  const spots: [number, number][] = [];
  for (let slice = 0; slice < n; slice++) {
    for (let tries = 0; tries < 400; tries++) {
      const a = (slice + rng()) / n * TAU;
      // (even over the slice's area, not crowded towards the middle)
      const rr = Math.sqrt(near * near + rng() * (far * far - near * near));
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      // (a gate's lane: half its width and the way the foes walk in from it)
      if (laneGap(a) * rr < GATE_W) continue;
      if (keepOff(x, z) || obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1.5)) continue;
      if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < apart)) continue;
      spots.push([x, z]);
      break;
    }
  }
  return spots;
}

/** Nudge every vertex along its direction from the origin by a hash of its position, so
 * duplicated (non-indexed) corners move together and the surface stays closed. */
export function lumpy(g: Geometry, amount: number, seed: number): Geometry {
  const pos = g.attributes.position, v = new Vec3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed) * 43758.5453;
    const n = (k - Math.floor(k)) * 2 - 1;
    v.multiplyScalar(1 + n * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** A tuft of thin curved blades with vertex colors (`base` at the root, `tip` at the tips, linear
 * RGB); normals point up so the tufts light like the ground they grow from. */
export function buildGrassGeo(rng: () => number, base: RGB, tip: RGB): Geometry {
  const pos: number[] = [], colr: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = rng() * TAU, d = rng() * 0.12, w = 0.03 + rng() * 0.02, ht = 0.25 + rng() * 0.3, bend = 0.08 + rng() * 0.12;
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx + Math.cos(a) * bend, ht, cz + Math.sin(a) * bend);
    colr.push(...base, ...base, ...tip);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('color', floats(colr, 3));
  g.setAttribute('normal', floats(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

/** A tuft's blades' colours: at the root, halfway up and at the tip (linear RGB), and the share of tips yellowed. */
export interface TuftColours { root: RGB; mid: RGB; tip: RGB; dry: RGB; dryShare: number }

/**
 * A tuft of grass: `blades` blades, each a strip tapering to its tip in `SEGMENTS` segments, curving out and over as it
 * rises (its lean growing with the square of its height) and twisting a little, coloured from a dark root to a lighter
 * tip (some tips yellowed). Its normals lie between the blade's face and straight up, so a tuft is lit round rather
 * than as flat cards.
 */
export function buildGrassTuft(rng: () => number, blades: number, c: TuftColours): Geometry {
  const SEGMENTS = 3;
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  for (let i = 0; i < blades; i++) {
    // rooted round the tuft's middle, leaning out from it
    const at = rng() * TAU, d = Math.sqrt(rng()) * 0.09, cx = Math.cos(at) * d, cz = Math.sin(at) * d;
    const lean = at + (rng() - 0.5) * 1.2, height = 0.25 + rng() * 0.35, width = 0.016 + rng() * 0.016;
    const over = height * (0.2 + rng() * 0.55), twist = (rng() - 0.5) * 1.4, shade = 0.75 + rng() * 0.45;
    const tip = rng() < c.dryShare ? c.dry : c.tip;
    const lx = Math.cos(lean), lz = Math.sin(lean);
    // a point up the blade (k: 0 at the root, 1 at the tip), `side` of its width
    const point = (k: number, side: number): [number, number, number] => {
      const turn = lean + Math.PI / 2 + twist * k, half = width * Math.pow(1 - k, 0.8) * side;
      const out = over * k * k;
      return [cx + lx * out + Math.cos(turn) * half, height * (k - 0.35 * (over / height) * k * k * k), cz + lz * out + Math.sin(turn) * half];
    };
    // the face's normal blended with up, outward a little
    const normal = (k: number): [number, number, number] => {
      const turn = lean + twist * k, nx = Math.cos(turn) * 0.55 + lx * 0.2, nz = Math.sin(turn) * 0.55 + lz * 0.2, ny = 0.8;
      const len = Math.hypot(nx, ny, nz);
      return [nx / len, ny / len, nz / len];
    };
    const colour = (k: number): RGB => {
      const base = k < 0.5 ? mix(c.root, c.mid, k * 2) : mix(c.mid, tip, (k - 0.5) * 2);
      return [base[0] * shade, base[1] * shade, base[2] * shade];
    };
    const vertex = (k: number, side: number) => { pos.push(...point(k, side)); nor.push(...normal(k)); col.push(...colour(k)); };
    for (let s = 0; s < SEGMENTS; s++) {
      const k0 = s / SEGMENTS, k1 = (s + 1) / SEGMENTS;
      if (s === SEGMENTS - 1) {
        vertex(k0, -1); vertex(k0, 1); vertex(k1, 0);
        continue;
      }
      vertex(k0, -1); vertex(k0, 1); vertex(k1, 1);
      vertex(k0, -1); vertex(k1, 1); vertex(k1, -1);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('normal', floats(nor, 3));
  g.setAttribute('color', floats(col, 3));
  return g;
}

/**
 * Swirling portal membrane (a GATE_W x 4.4 plane standing at local z = 0.1) that
 * brightens when enemies come through: a twisting vortex with a dark heart and a bright core
 * inside a crackling rim, light spilling onto the floor in front, and motes drawn into it.
 * Square-cornered by default (a gate with a lintel), round-topped with `arch`.
 * Returns the portal for the gate at `angle`.
 */
/** a portal's light (each gate's one of its biome's point lights): how bright, how far it reaches (m), how far out in
 *  front of the membrane and how high it stands (over any head: at 2 m, a hand's breadth from a face beside the gate, it
 *  blew it out white, "blinding light on face"), and how much more as foes come through (`pulse`) */
const PORTAL_LIGHT = { intensity: 12, reach: 11, out: 1.2, up: 3.4, pulse: 1.2 };

export function portalMembrane(parent: Node, angle: number, colors: { a: RGB; b: RGB; core: RGB }, updaters: Updater[], arch = false,
  place?: GatePlace): { mesh: Mesh; portal: Portal } {
  const uniforms = {
    uTime: { value: 0 }, uPower: { value: 0.4 }, uArch: { value: arch ? 1 : 0 },
    uA: { value: new Color(...colors.a) }, uB: { value: new Color(...colors.b) }, uCore: { value: new Color(...colors.core) },
  };
  // alpha-blended, not additive: the vortex hides what's behind the gate; it hides the hero too, so it fades as the
  // gate round it dissolves
  const membrane = seeThroughFade(membraneMaterial(uniforms), 'prop');
  const mesh = new Mesh(shapes.plane(GATE_W, 4.4), membrane);
  // (the lab's handle on its uniforms: `lab village`)
  mesh.userData.portal = uniforms;
  mesh.position.set(0, 2.2, 0.1);
  parent.add(mesh);
  // light spilling across the floor in front of the gate
  const spill = new Mesh(shapes.plane(GATE_W + 2.5, 4).rotateX(-Math.PI / 2).rotateY(Math.PI),
    spillMaterial(uniforms));
  spill.position.set(0, 0.04, 2.0);
  parent.add(spill);
  // its light on what stands round it: the arch, the wall, the floor, a body coming through (a glow on the floor alone,
  // "portals emit no light")
  const glow = new PointLight(new Color(...colors.b).lerp(new Color(...colors.core), 0.5),
    PORTAL_LIGHT.intensity, PORTAL_LIGHT.reach, 2);
  glow.position.set(0, PORTAL_LIGHT.up, PORTAL_LIGHT.out);
  // (a renderer that bakes its still lights reads it by a strength of its own, its pulse: lightCache.ts `StillLight`)
  glow.userData.still = { side: 'apart', full: PORTAL_LIGHT.intensity };
  parent.add(glow);

  const pos = new Vec3(Math.cos(angle) * (WALL_R - 2.5), 0, Math.sin(angle) * (WALL_R - 2.5));
  const dir = new Vec3(-Math.cos(angle), 0, -Math.sin(angle));
  // the membrane's centre in the world, and the direction along it
  let cx = Math.cos(angle) * (WALL_R + 0.7), cz = Math.sin(angle) * (WALL_R + 0.7), sx = -Math.sin(angle), sz = Math.cos(angle);
  if (place) {
    dir.set(Math.sin(place.facing), 0, Math.cos(place.facing));
    pos.set(place.x + dir.x * 3.3, 0, place.z + dir.z * 3.3);
    cx = place.x + dir.x * 0.1;
    cz = place.z + dir.z * 0.1;
    sx = Math.cos(place.facing);
    sz = -Math.sin(place.facing);
  }
  const coreCol = new Color(...colors.core), edgeCol = new Color(...colors.b), mistCol = new Color(...colors.a);
  const due = runPhase({ pulse: 0, acc: 0 });
  updaters.push((dt, t) => {
    due.pulse = Math.max(0, due.pulse - dt * 0.8);
    const pulse = due.pulse;
    uniforms.uTime.value = t;
    uniforms.uPower.value = 0.35 + pulse * 1.3;
    glow.intensity = PORTAL_LIGHT.intensity * (1 + pulse * PORTAL_LIGHT.pulse);
    due.acc += dt * (1 + pulse * 4);
    while (due.acc > 0.07) {
      due.acc -= 0.07;
      // motes drawn in from the rim towards the core
      const a = Math.random() * TAU, ex = Math.cos(a) * GATE_W * 0.48, ey = 2.2 + Math.sin(a) * 2.1;
      particles.glow.spawn({
        x: cx + sx * ex, y: ey, z: cz + sz * ex, vx: -sx * ex * 1.1, vy: (2.2 - ey) * 1.1, vz: -sz * ex * 1.1,
        life: rand(0.6, 0.9), size: rand(0.05, 0.1), color: edgeCol.clone().multiplyScalar(1.6), colorEnd: coreCol.clone().multiplyScalar(0.6), drag: 0.5,
      });
      // and a low mist spilling out onto the floor
      if (Math.random() < 0.15) {
        const u = rand(-1.6, 1.6);
        particles.smoke.spawn({
          x: cx + sx * u + dir.x * 0.6, y: 0.25, z: cz + sz * u + dir.z * 0.6, vx: dir.x * rand(0.4, 0.8), vy: 0.02, vz: dir.z * rand(0.4, 0.8),
          life: rand(2.5, 4), size: rand(1.5, 2.5), sizeEnd: 4, color: mistCol.clone().multiplyScalar(0.8), alpha: 0.12,
        });
      }
    }
  });
  return { mesh, portal: { pos, dir, pulse() { due.pulse = 1; } } };
}

/** Night sky dome: fog colour at the horizon (where the ground fades into it), a faint glow
 * just above, `zenith` overhead, a moon towards `moonDir` and a sprinkle of stars. Unfogged, behind everything. */
export function buildSky(fogColor: number, moonDir: Vec3, zenith: RGB = [0.004, 0.005, 0.012]): Mesh {
  const fog = new Color(fogColor);
  const uniforms = {
    uFog: { value: new Vec3(fog.r, fog.g, fog.b) }, uMoon: { value: moonDir }, uZenith: { value: new Vec3(...zenith) },
  };
  const sky = new Mesh(shapes.sphere(150, 32, 16), nightSkyMaterial(uniforms));
  sky.renderOrder = 100;
  sky.frustumCulled = false;
  return sky;
}

/** Day sky dome: `horizon` (the fog colour, where the ground fades into it) rising into `zenith`, a sun
 * towards `sunDir` with a warm glow round it, and slow soft clouds. Unfogged, behind everything. */
export function buildDaySky(horizon: number, zenith: RGB, sunDir: Vec3): { mesh: Mesh; update: (t: number) => void } {
  const hz = new Color(horizon);
  const uniforms = {
    uHorizon: { value: new Vec3(hz.r, hz.g, hz.b) }, uZenith: { value: new Vec3(...zenith) },
    uSun: { value: sunDir.clone().normalize() }, uTime: { value: 0 },
  };
  const mesh = new Mesh(shapes.sphere(150, 32, 16), daySkyMaterial(uniforms));
  mesh.renderOrder = 100;
  mesh.frustumCulled = false;
  return { mesh, update: (t) => { uniforms.uTime.value = t; } };
}

/** Place a gate group on the boundary at `angle`, its local +Z facing the arena center. */
export function placeGate(g: Node, angle: number, place?: GatePlace): void {
  if (place) {
    g.position.set(place.x, 0, place.z);
    g.rotation.y = place.facing;
    return;
  }
  const r = WALL_R + 0.8;
  g.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
  g.lookAt(0, 0, 0);
}

/** A gate stood anywhere (the village's): its middle, and the way its front faces (rad about y: 0 faces +z). */
export interface GatePlace { x: number; z: number; facing: number }

/** what stands for a biome's environment in `scene.environment`: the engine reads only that one is set (its sky's
 *  fill, `engine/globals.ts`), never a map, as it lights by the sky's two halves alone */
const ENVIRONMENT_SET = new Texture();

/**
 * The environment of `colours`, as the scene holds it. While three drew the scene, a map baked by its generator (a
 * sky gradient and a panel captured, blurred and convolved): under the engine nothing read the map, and its bake made
 * its pipelines in the GPU's process's main thread as a run began (a frame of 118 ms after Start, `npm run stalls --
 * --scenario boot --dawn`), compiled again with each generator.
 */
export function envMap(_renderer: unknown, _colours: EnvColours): Texture {
  return ENVIRONMENT_SET;
}


/** Tube along `curve` whose radius tapers linearly from r0 to r1. */
export function taperedTube(curve: Curve<Vec3>, r0: number, r1: number): Geometry {
  const segs = 24, radial = 8;
  const g = shapes.tube(curve, segs, 1, radial, false);
  const pos = g.attributes.position, uv = g.attributes.uv, c = new Vec3(), v = new Vec3();
  for (let i = 0; i <= segs; i++) {
    const k = i / segs;
    curve.getPointAt(k, c);
    const rad = r0 + (r1 - r0) * k;
    for (let j = 0; j <= radial; j++) {
      const idx = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(rad).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
      // u round it and v along it, as a trunk's and `taperTube`'s are (three's tube runs u along it)
      uv.setXY(idx, j / radial, k);
    }
  }
  g.computeVertexNormals();
  return g;
}

