// The stone chamber under the ruins (data/houses/trials.ts: its size, its way up, the Waking Stone's object): a natural
// cavern, tall and wide and dark, its rock rising from the floor into a dome, stalactites hanging from it and stalagmites
// along its foot, clusters of pale crystal in its walls, steps rising into the dark of the way up at its front, and at its
// middle the Waking Stone on its rough plinth, veins of cold light running through it, waxing and waning slowly (once
// every 4.5 s, `CHAMBER.pulse`: nothing flashes), motes of its light rising off it, a ring of runes round it on the floor.
// Not the rooms' timber shell (world/rooms.ts's `begin`): the rock is one surface round the middle, cut in slices round
// it so the camera's side is left out of the frame from above (`cutAway`), the dome when the camera is up in it. Lit as
// every room is, as a biome: 10 point lights, two casting the still shadows (the stone's and the way up's). Found by
// world/houses.ts with every other house's room in this folder.
import {
  AdditiveBlending, Color, floats, Geometry, LitMaterial, Mesh, Node, PointLight, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HOUSES, type RoomId } from '../../data/houses';
import { STONE } from '../../data/houses/trials';
import { CHAMBER } from '../../data/trials';
import { flagstone, granite, pbrMaterialMaps, rock, runeCircle, veins } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { valueNoise3 } from '../../core/patterns';
import { particles, col } from '../../fx/particles';
import { mulberry, rand, TAU } from '../../util';
import { boulderGeo, staticShadow, type BiomeLook, type Updater } from '../props';
import { CRYPT_ENV } from '../crypt';
import { Wall } from '../wall';
import { keepApart, mergeRoom, type Room } from '../rooms';
import type { Obstacle } from '../../types';

/** The chamber's light: dark, cold, the stone's the brightest thing in it. */
const LOOK: BiomeLook = {
  background: 0x020406,
  fog: { color: 0x03070a, near: 22, far: 55 },
  hemi: { sky: 0x4a7088, ground: 0x182028, intensity: 0.85 },
  moon: { color: 0x9fd8ff, intensity: 0, pos: [-6, 30, 12] },
  env: CRYPT_ENV,
  envIntensity: 0.14,
};

/** the dome's height at its middle (m), how wide the floor reaches across (x) and along (z) at the rock's foot */
const DOME = 14, REACH = { x: 12.4, z: 10.6 };
/** the way up: its half width (rad round the middle, at the front), how high its mouth (m) and how deep it goes in */
const WAY = { half: 0.26, high: 3.8, deep: 3.6 };
/** the rock's slices round the middle (each cut away on its own), and how many rings up it from the floor to the top */
const SLICES = 12, AROUND = 120, UP = 40;
/** where the dome begins (its share of the way up the rock): cut away whole with the camera above `CEILING_EYE` m */
const DOME_FROM = 0.56, CEILING_EYE = 7;
/** how far in from the rock's foot the camera stands before the slice beside it is cut away (share of the reach) */
const OUTSIDE = 0.82;

/** The rock's reach at its foot the way `a` (rad: 0 the front, +z; π/2 east, +x), before its lumps. */
function footReach(a: number): number {
  const s = Math.sin(a) / REACH.x, c = Math.cos(a) / REACH.z;
  return 1 / Math.sqrt(s * s + c * c);
}

/** how much of the way up's mouth is at the way `a` and height `y` (0 to 1) */
function wayAt(a: number, y: number): number {
  const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  const across = d >= WAY.half ? 0 : 1 - (d / WAY.half) ** 4;
  const up = y >= WAY.high ? 0 : 1 - (y / WAY.high) ** 3;
  return across * up;
}

/** how far the last point `rockAt` made was pushed out (m: in, under 0), which its shade reads */
let pushed = 0;

/** A point of the rock at the way `a` and share `v` of the way up it (0 the floor, 1 the dome's top), pushed in and out
 *  by its lumps; the way up's mouth opened into it. */
function rockAt(a: number, v: number, out: Vec3): Vec3 {
  const up = v * Math.PI / 2, y = DOME * Math.sin(up);
  // (its foot bellied out a little, as worn rock is, the dome closing over)
  const r = footReach(a) * Math.cos(up * 0.98) * (1 + 0.1 * Math.sin(v * Math.PI));
  const x = Math.sin(a) * r, z = Math.cos(a) * r;
  const lump = valueNoise3(x * 0.18, y * 0.22, z * 0.18, 71) - 0.5, ridge = valueNoise3(x * 0.5, y * 0.32, z * 0.5, 73) - 0.5;
  const chip = valueNoise3(x * 1.3, y * 1.3, z * 1.3, 72) - 0.5;
  const push = (1 - v * 0.6) * (3.0 * lump + 1.7 * ridge + 0.45 * chip) + wayAt(a, y) * WAY.deep;
  pushed = push - wayAt(a, y) * WAY.deep;
  const k = r > 0.01 ? (r + push) / r : 1;
  return out.set(x * k, y + (v > 0.97 ? 0 : chip * 0.4 * v), z * k);
}

/** The rock's colour at `p` (linear RGB into `out` at `i`): a cold grey in bands of strata, darker in its recesses and
 *  toward its foot, paler on what stands out. */
function shade(p: Vec3, out: Float32Array, i: number): void {
  const strata = 0.7 + 0.3 * Math.sin(p.y * 1.6 + valueNoise3(p.x * 0.15, p.y * 0.1, p.z * 0.15, 74) * 7);
  const stands = Math.min(1.5, Math.max(0.25, 0.9 + pushed * 0.7));
  const foot = 0.75 + 0.25 * Math.min(1, p.y / 3);
  const k = 0.36 * strata * stands * foot;
  out.set([k * 0.86, k * 0.93, k], i * 3);
}

/** The rock between the ways `a0` and `a1` and the shares `v0` and `v1` of the way up, facing in, its UVs in metres. */
function rockPiece(a0: number, a1: number, v0: number, v1: number, cols: number, rows: number): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], p = new Vec3();
  const colour = new Float32Array((cols + 1) * (rows + 1) * 3);
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const a = a0 + (a1 - a0) * (i / cols), v = v0 + (v1 - v0) * (j / rows);
      rockAt(a, v, p);
      shade(p, colour, pos.length / 3);
      pos.push(p.x, p.y, p.z);
      uv.push(a * 11 / 4, p.y / 4);
    }
  }
  const row = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * row + i;
      // (wound to face the middle)
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setAttribute('color', floats(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A spire of rock (a stalagmite, or hung upside down a stalactite): a lumpy stone drawn up into a point, its foot
 *  at 0 and its tip `long` m up, `thick` m round at its foot. */
function spire(seed: number, thick: number, long: number): Geometry {
  const g = boulderGeo(seed, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = Math.min(1, Math.max(0, (p.getY(i) + 0.3) / 1.6)), narrow = (1 - up) ** 1.4 + 0.04;
    p.setXYZ(i, p.getX(i) * thick * narrow, up * long, p.getZ(i) * thick * narrow);
  }
  g.computeVertexNormals();
  return g;
}

/** How high the dome is over (x, z) (m): its rock's height where it's that far out the way it lies. */
function domeOver(x: number, z: number): number {
  const a = Math.atan2(x, z), f = Math.min(0.99, Math.hypot(x, z) / footReach(a));
  return DOME * Math.sqrt(1 - f * f);
}

/** The chamber. */
export function build(group: Node): Room {
  const id: RoomId = 'trials', rng = mulberry(9157), [hx, hz] = HOUSES[id].half;
  const wall = new Wall('village'), obstacles: Obstacle[] = [], updaters: Updater[] = [];
  const M = {
    // (its colour its vertices', `shade`: the strata and the recesses; the rock's relief its own, its mossy colour left off)
    rock: new LitMaterial({ ...pbrMaterialMaps(rock(17), 0.35, 1.5), map: null, roughnessMap: null, vertexColors: true, roughness: 0.92 }),
    floor: new LitMaterial({ ...pbrMaterialMaps(flagstone(47, 5), 0.6, 1), color: 0x6a727c, roughness: 0.85 }),
    stone: new LitMaterial({ ...pbrMaterialMaps(granite(7), 1, 1), color: 0x3c444e, roughness: 0.7 }),
    // (what stands loose of it, the spires and the fallen rock: the rock's grain in its cold grey)
    loose: new LitMaterial({ ...pbrMaterialMaps(granite(7), 0.7, 1.6), color: 0x5e6874, roughness: 0.92 }),
    dark: new UnlitMaterial({ color: 0x000000 }),
  };
  // --- the floor: worn flags under a skin of rock dust, its edges under the rock ---
  const floor = new Mesh(shapes.plane(hx * 2 + 4, hz * 2 + 8).rotateX(-Math.PI / 2), M.floor);
  const fuv = floor.geometry.attributes.uv;
  for (let k = 0; k < fuv.count; k++) fuv.setXY(k, fuv.getX(k) * (hx * 2 + 4) * 0.5, fuv.getY(k) * (hz * 2 + 8) * 0.5);
  floor.receiveShadow = true;
  group.add(floor);
  // --- the rock: its slices round the middle, and the dome over them ---
  const sides: { group: Node; name: string; outside: (e: Vec3) => boolean }[] = [];
  const turnOf = (e: Vec3): number => Math.atan2(e.x, e.z);
  for (let s = 0; s < SLICES; s++) {
    const a0 = (s / SLICES) * TAU - Math.PI / SLICES, a1 = a0 + TAU / SLICES, mid = (a0 + a1) / 2;
    const slice = new Node();
    slice.name = `rock ${s}`;
    group.add(slice);
    const mesh = new Mesh(rockPiece(a0, a1, 0, DOME_FROM, AROUND / SLICES, Math.round(UP * DOME_FROM)), M.rock);
    mesh.receiveShadow = true;
    slice.add(mesh);
    wall.add(slice, true);
    // (cut away while the camera stands out past its foot within 70° of its middle)
    sides.push({
      group: slice, name: slice.name, outside: (e) => {
        const d = Math.abs(Math.atan2(Math.sin(turnOf(e) - mid), Math.cos(turnOf(e) - mid)));
        return d < 1.22 && Math.hypot(e.x, e.z) > footReach(turnOf(e)) * OUTSIDE;
      },
    });
  }
  const ceiling = new Node();
  ceiling.name = 'ceiling';
  group.add(ceiling);
  const dome = new Mesh(rockPiece(-Math.PI, Math.PI, DOME_FROM, 1, AROUND, Math.round(UP * (1 - DOME_FROM)) + 2), M.rock);
  dome.receiveShadow = true;
  ceiling.add(dome);
  // (stalactites hanging from it, long and thin and in clusters, none over the stone's light or the way up)
  for (let k = 0; k < 46; k++) {
    const a = rng() * TAU, f = 0.25 + rng() * 0.6, x = Math.sin(a) * footReach(a) * f, z = Math.cos(a) * footReach(a) * f;
    if (Math.hypot(x - STONE.x, z - STONE.z) < 3.2 || (z > hz - 3 && Math.abs(x) < 3)) continue;
    const top = domeOver(x, z), long = 0.8 + rng() * rng() * 3.6, thick = 0.1 + long * 0.08 + rng() * 0.12;
    const drip = new Mesh(spire(900 + k, thick, long).rotateX(Math.PI), M.loose);
    drip.position.set(x, top + 0.3, z);
    drip.rotation.y = rng() * TAU;
    ceiling.add(drip);
  }
  wall.add(ceiling, true);
  sides.push({ group: ceiling, name: 'ceiling', outside: (e) => e.y > CEILING_EYE });
  // --- the way up: steps of rough stone rising into the dark, the dark beyond them ---
  const way = new Node();
  way.name = 'the way up';
  group.add(way);
  const front = footReach(0);
  for (let k = 0; k < 7; k++) {
    const step = new Mesh(boulderGeo(300 + k, 1, 1), M.stone);
    step.scale.set(1.9 - k * 0.06, 0.26, 0.55);
    step.position.set((rng() - 0.5) * 0.25, 0.08 + k * 0.3, front + 0.9 + k * 0.42);
    step.castShadow = step.receiveShadow = true;
    way.add(step);
  }
  const deep = new Mesh(shapes.plane(3.4, 5), M.dark);
  deep.position.set(0, 2.5, front + WAY.deep - 0.4);
  deep.rotation.y = Math.PI;
  way.add(deep);
  wall.add(way, true);
  // --- rock along its foot: stalagmites and fallen boulders, kept clear of the way up ---
  for (let k = 0; k < 30; k++) {
    const a = rng() * TAU, d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (d < WAY.half + 0.25) continue;
    const f = 0.8 + rng() * 0.12, x = Math.sin(a) * footReach(a) * f, z = Math.cos(a) * footReach(a) * f;
    if (rng() < 0.55) {
      const high = 0.8 + rng() * rng() * 3.2, thick = 0.25 + high * 0.12;
      const mite = new Mesh(spire(700 + k, thick, high), M.loose);
      mite.position.set(x, -0.05, z);
      mite.rotation.y = rng() * TAU;
      mite.castShadow = mite.receiveShadow = true;
      group.add(mite);
      obstacles.push({ x, z, r: thick + 0.15, h: high });
    } else {
      const r = 0.5 + rng() * 0.9;
      const rock = new Mesh(boulderGeo(500 + k, r, 2), M.loose);
      rock.position.set(x, r * 0.15, z);
      rock.rotation.y = rng() * TAU;
      rock.castShadow = rock.receiveShadow = true;
      group.add(rock);
      obstacles.push({ x, z, r: r * 1.05, h: r * 1.1 });
    }
  }
  // --- clusters of pale crystal in the walls, each a light of its own, glowing slowly out of time with the stone ---
  const crystal = nearGlow(new LitMaterial({ color: 0x1a3440, roughness: 0.25, metalness: 0.1, emissive: CHAMBER.vein, emissiveIntensity: 0.9 }));
  const violet = nearGlow(new LitMaterial({ color: 0x281a40, roughness: 0.25, metalness: 0.1, emissive: 0xa47cff, emissiveIntensity: 0.8 }));
  const lights: PointLight[] = [];
  const CLUSTERS: readonly [number, LitMaterial, number][] = [[-2.2, crystal, 0x6fd8ff], [-1.0, violet, 0xa47cff], [1.0, crystal, 0x6fd8ff], [2.3, violet, 0xa47cff]];
  for (const [a, m, colour] of CLUSTERS) {
    const r = footReach(a) * 0.86, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const cluster = new Node();
    cluster.position.set(x, 0, z);
    cluster.rotation.y = a + Math.PI;
    group.add(cluster);
    for (let k = 0; k < 10; k++) {
      const long = 0.6 + rng() * 1.6, thick = 0.12 + rng() * 0.16;
      const shard = new Mesh(shapes.cylinder(thick * 0.4, thick, long, 6), m);
      shard.position.set((rng() - 0.5) * 1.2, long / 2 * 0.8, (rng() - 0.5) * 0.6);
      shard.rotation.set((rng() - 0.5) * 0.9 - 0.25, rng() * TAU, (rng() - 0.5) * 0.9);
      shard.castShadow = true;
      cluster.add(shard);
    }
    obstacles.push({ x, z, r: 0.8, h: 1.4 });
    const l = new PointLight(colour, 14, 9, 2);
    l.position.set(x * 0.92, 1.0, z * 0.92);
    group.add(l);
    lights.push(l);
  }
  // --- the Waking Stone on its plinth, a ring of runes round it ---
  const stone = new Node();
  stone.name = 'waking stone';
  stone.position.set(STONE.x, 0, STONE.z);
  group.add(stone);
  const plinth = new Mesh(boulderGeo(811, 1, 2), M.stone);
  plinth.scale.set(2.0, 0.55, 1.8);
  plinth.position.y = 0.12;
  plinth.castShadow = plinth.receiveShadow = true;
  stone.add(plinth);
  const veinA = veins(41, 6), veinB = veins(77, 5);
  const body = new LitMaterial({
    ...pbrMaterialMaps(granite(7), 1, 1), color: 0x2c343c, roughness: 0.55,
    emissive: CHAMBER.vein, emissiveMap: veinA, emissiveIntensity: 1.6,
  });
  const shape = boulderGeo(812, 1, 3);
  const monolith = new Mesh(shape, body);
  monolith.scale.set(0.95, 2.2, 0.8);
  monolith.position.y = 0.55 + 0.3 * 2.2;
  monolith.rotation.y = 0.4;
  monolith.castShadow = true;
  stone.add(monolith);
  // (a second weave of light a hair over it, waxing as the first wanes: the light seems to move through the stone)
  const weave = nearGlow(new UnlitMaterial({
    map: veinB, color: new Color(CHAMBER.core).multiplyScalar(1.6), transparent: true, opacity: 0.5,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const shell = new Mesh(shape, weave);
  shell.scale.copy(monolith.scale).multiplyScalar(1.015);
  shell.position.copy(monolith.position);
  shell.rotation.copy(monolith.rotation);
  stone.add(shell);
  const runes = nearGlow(new UnlitMaterial({
    map: runeCircle(7), color: new Color(CHAMBER.vein).multiplyScalar(0.55), transparent: true,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const ring = new Mesh(shapes.plane(7.5, 7.5).rotateX(-Math.PI / 2), runes);
  ring.position.y = 0.02;
  stone.add(ring);
  keepApart(stone);
  obstacles.push({ x: STONE.x, z: STONE.z, r: 1.7, h: STONE.high });
  // --- its lights: the stone's (casting) and the glow at its foot, the way up's cold light from above (casting), two
  // high in the dome for its rock to be seen and one behind the stone: with the crystals' four, 10 ---
  const key = new PointLight(CHAMBER.vein, 140, 26, 1.4);
  key.position.set(STONE.x, STONE.high + 1.1, STONE.z + 0.4);
  staticShadow(key);
  const foot = new PointLight(CHAMBER.core, 25, 9, 2);
  foot.position.set(STONE.x, 0.7, STONE.z + 1.8);
  const above = new PointLight(0x9fb8e0, 70, 16, 1.2);
  above.position.set(0, 6, front - 3);
  staticShadow(above);
  const highWest = new PointLight(0x6a90b0, 160, 22, 1), highEast = new PointLight(0x6a90b0, 160, 22, 1);
  highWest.position.set(-7.5, 5, -1);
  highEast.position.set(7.5, 5, -1);
  const behind = new PointLight(0x4a90a8, 120, 18, 1);
  behind.position.set(STONE.x, 4, STONE.z - 6.5);
  for (const l of [key, foot, above, highWest, highEast, behind]) group.add(l);
  // --- slowly: the stone's veins wax and wane, the weave over them the other way, its light with them; motes rise ---
  let due = 0;
  updaters.push((dt, t) => {
    const wave = Math.sin(t * TAU * CHAMBER.pulse), pulse = 0.5 + 0.5 * wave;
    body.emissiveIntensity = 0.9 + 1.6 * pulse;
    weave.opacity = 0.18 + 0.5 * (1 - pulse);
    key.intensity = 110 + 60 * pulse;
    foot.intensity = 18 + 14 * pulse;
    const slow = 0.5 + 0.5 * Math.sin(t * TAU * CHAMBER.pulse * 0.6 + 2);
    crystal.emissiveIntensity = 0.6 + 0.6 * slow;
    violet.emissiveIntensity = 0.6 + 0.6 * (1 - slow);
    lights.forEach((l, i) => { l.intensity = 10 + 6 * (i % 2 ? 1 - slow : slow); });
    due += dt * 7;
    for (; due >= 1; due--) {
      const a = rand(0, TAU), r = rand(0.4, 1.3);
      particles.glow.spawn({
        x: STONE.x + Math.sin(a) * r, y: rand(0.8, 3.6), z: STONE.z + Math.cos(a) * r,
        vx: rand(-0.04, 0.04), vy: rand(0.12, 0.3), vz: rand(-0.04, 0.04),
        life: rand(3, 5), size: rand(0.02, 0.04), sizeEnd: 0.008,
        color: col(CHAMBER.core, 0.7), colorEnd: col(CHAMBER.vein, 0.05), gravity: 0, drag: 0.1,
      });
    }
  });
  wall.seal();
  for (const s of sides) keepApart(s.group, true);
  mergeRoom(group);
  return {
    id, group, look: LOOK, wall, obstacles, seats: [],
    relief: { half: 1, cell: 1, n: 2, heights: new Float32Array(4), dais: false },
    update(dt, t) { for (const u of updaters) u(dt, t); },
    cutAway(eye) { for (const s of sides) s.group.visible = !s.outside(eye); },
    showAll() { for (const s of sides) s.group.visible = true; },
    cutNow: () => sides.filter((s) => !s.group.visible).map((s) => s.name),
    // (no ghosts: the cavern's rock is cut away whole, and no wall stands between two rooms here)
    ghostNow: () => [],
    showSide() { /* a cavern has no house walls */ },
    ghostSide() { /* nor ghosts of them */ },
  };
}
