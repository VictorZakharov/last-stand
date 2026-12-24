// The Sunscour: a sunlit basin of rippled sand walled in by sandstone cliffs, dunes and mesas standing over the haze
// beyond, with four pylon gates round amber portals and a paved dais with an obelisk at each corner. Broken columns, a
// beast's bones, cacti and boulders break up the floor; clusters of storm glass and two bonfires light it.
import {
  AdditiveBlending, Color, DoubleSide, InstancedMesh, LitMaterial, Mesh, Node, PointLight, UnlitMaterial, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { ARENA } from '../data/balance';
import { bark, flagstone, grunge, pbrMaterialMaps, runeCircle, sand } from '../core/textures';
import { col, particles } from '../fx/particles';
import { clamp, mulberry, rand, smooth, TAU } from '../util';
import { rustLook } from '../engine/custom';
import { sandLook } from '../engine/looks/desert';
import { grassWindLook } from '../engine/looks/forest';
import { inlaidStone } from '../engine/looks/inlaidStone';
import {
  asGrass, boulderGeo, boxWithUV, buildDaySky, buildGrassTuft, contactShadows, setInstance, WALL_R,
  type Biome, type EnvColours, type Portal, type TuftColours, type Updater,
} from './props';
import { asClutter, cullInCells, gridCell, ringSector } from './culling';
import { groupLook, instanceLook, PropSet } from './destructible';
import { bonesGeo, cactusGeo, cliffGeo, columnGeo, drumGeo, dunesGeo, glassGeo, mesaGeo, obeliskGeo } from './desertProps';
import { buildDesertEdge, inTomb } from './desertEdge';
import { buildDesertGate, sandstoneMats } from './desertGate';
import { circlesOver, extentOf, seatOver } from './footprint';
import { buildBonfire } from './forest';
import { runPhase } from './runPhase';
import { fireSeat, stoneSeat, whereSat, type Seat } from './seats';
import { standingSigil } from './standingSigil';
import type { Obstacle } from '../types';
import { Wall } from './wall';

/** the desert's environment's colours */
const DESERT_ENV: EnvColours = { sky: [0.62, 0.68, 0.76], panel: [1.35, 1.2, 0.95] };
/** the haze: the fog, and the sky at the horizon */
const FOG = 0xd8bd97;
const SUN = new Vec3(20, 38, -15);
const GATES = [0, 1, 2, 3].map((k) => (k / 4) * TAU);
/** angular distance from `a` to the nearest spawn gate */
const gateGap = (a: number): number => Math.min(...GATES.map((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g)))));
const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

/** how far out the ground runs (m, past the fog's far end) and its sand's tiles across it (4 m each) */
const GROUND_R = 120, GROUND_TILES = (2 * GROUND_R) / 4;
/** the cells the cliffs and the scrub are culled by */
const CLIFF_CELLS = ringSector(32), FLOOR_CELLS = gridCell(8);
/** which way the wind blows the sand (a unit vector) */
const WIND = [0.94, 0.34];

// --- what stands where: (m out, angle), clear of the gates' ways in ---
const BONFIRES = [Math.PI / 4, (5 * Math.PI) / 4].map((a) => polar(WALL_R - 2.6, a));
const GLASS = [[15.5, 0.52], [16, 2.18], [15.5, 3.7], [16, 5.42]];
/** the standing columns: how high each is broken off (m) as well */
const COLUMNS = [[10.5, 0.88, 2.3], [11, 2.6, 3.4], [19.5, 2.72, 1.5], [10.3, 4.12, 1.7], [20.3, 5.15, 3.2], [19.5, 1.1, 2.8]];
/** the fallen ones: how they lie (rad off their own angle) and how long (m) */
const SHAFTS = [[21, 0.42, 1.2, 3.1], [14.3, 3.55, 0.5, 2.6], [21, 4.3, -0.5, 3.3], [13, 5.75, 1.0, 1.1]];
/** the bones, and how they lie */
const BONES = [[19.5, 2.0, 0.6], [20.5, 5.72, -0.9]];
/** the boulders, and their sizes (m) */
const BOULDERS = [[24, 1.12, 1.2], [15.3, 2.95, 0.75], [24, 2.42, 1.25], [24, 3.55, 1.05], [12.8, 5.02, 0.7], [8.7, 5.85, 0.62], [23.8, 5.03, 1.15], [14.2, 1.24, 0.8]];
/** the cacti, and which of the kinds each is */
const CACTI = [[18.4, 0.8, 0], [23.6, 1.97, 1], [14.6, 2.36, 2], [23.2, 2.8, 0], [18.2, 3.5, 1], [17.5, 4.25, 2], [24.2, 4.4, 0], [16.8, 5.8, 2], [24.4, 5.62, 1], [9.4, 3.72, 2], [24.3, 0.5, 2]];

/** The Sunscour built a piece a step, as every battleground is (the server's too: headless/fight.ts). */
export function* buildDesertSteps(scene: Node): Generator<void, Biome, undefined> {
  const rng = mulberry(8128);
  const r = (a: number, b: number) => a + rng() * (b - a);
  const obstacles: Obstacle[] = [];
  const seats: Seat[] = [];
  const breakable = new PropSet(obstacles);
  const updaters: Updater[] = [];
  const wall = new Wall('desert');
  const h = ARENA.daisHalf;

  // --- Materials ------------------------------------------------------------
  const sandMaps = pbrMaterialMaps(sand(), GROUND_TILES, 1);
  const groundMat = rustLook(new LitMaterial({ ...sandMaps, color: 0xffffff }), sandLook());
  yield;
  const { carved, beds } = sandstoneMats();
  const daisMat = new LitMaterial({
    ...pbrMaterialMaps(flagstone(47, 5), 1, 1.2),
    // (its flags are the crypt's dark grey: bleached to the sandstone round it)
    color: new Color().setRGB(9.6, 6.4, 3.7),
  });
  const paving = 0.36;
  rustLook(daisMat, inlaidStone(paving));
  const cactusMat = new LitMaterial({ ...pbrMaterialMaps(grunge(), [2, 5], 0.8), color: 0x7f9a55, roughness: 0.8 });
  const boneMat = new LitMaterial({ ...pbrMaterialMaps(grunge(), [1, 3], 0.9), color: 0xf2e4c6, roughness: 0.75 });
  const glassMat = new LitMaterial({ color: 0x5a2c08, emissive: 0xff9a24, emissiveIntensity: 0.4, roughness: 0.18, side: DoubleSide });
  const glyphMat = new LitMaterial({ color: 0x000000, emissive: 0xffae3a, emissiveIntensity: 1.5 });
  const fireWood = seeThrough(new LitMaterial({ ...pbrMaterialMaps(bark(), [1, 2], 1.6), color: 0xd8c8b0 }), 'prop');
  for (const m of [cactusMat, boneMat, glassMat, glyphMat]) seeThrough(m, 'prop');
  yield;

  // --- Sky and ground ---------------------------------------------------------
  const sky = buildDaySky(FOG, [0.13, 0.32, 0.68], SUN);
  scene.add(sky.mesh);
  const ground = new Mesh(shapes.circle(GROUND_R, 128).rotateX(-Math.PI / 2), groundMat);
  ground.name = 'sand';
  ground.receiveShadow = true;
  scene.add(ground);
  // the dunes past the cliffs, in the same sand on the same tiles, low behind the gates
  const dunes = new Mesh(dunesGeo(WALL_R + 2.5, GROUND_R, GROUND_TILES, (a) => 1 - smooth(clamp((gateGap(a) - 0.12) / 0.25, 0, 1))), groundMat);
  dunes.name = 'dunes';
  dunes.receiveShadow = true;
  scene.add(dunes);
  yield;

  // --- Central dais: sun-bleached flagstones round an amber rune circle --------
  const lower = new Mesh(boxWithUV(2 * (h + 0.7), 0.18, 2 * (h + 0.7), paving), daisMat);
  lower.position.y = 0.09;
  const upper = new Mesh(boxWithUV(2 * h, 0.35, 2 * h, paving), daisMat);
  upper.position.y = 0.175;
  for (const m of [lower, upper]) {
    m.receiveShadow = m.castShadow = true;
    scene.add(m);
  }
  // (its risers faced in the carved stone, 2 cm out from the flags: the inlaid look darkens a side as it does the
  // border's edge, and in the shade they were black)
  for (const [half, high] of [[h + 0.7, 0.17], [h, 0.34]]) {
    const riser = new Mesh(boxWithUV(2 * half + 0.04, high, 2 * half + 0.04, 1), carved);
    riser.position.y = high / 2;
    riser.castShadow = riser.receiveShadow = true;
    scene.add(riser);
  }
  const runeMat = new UnlitMaterial({ map: runeCircle(23), color: 0x000000, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const rune = new Mesh(shapes.plane(8, 8).rotateX(-Math.PI / 2), runeMat);
  rune.position.y = ARENA.daisHeight + 0.02;
  scene.add(rune);
  const eased = runPhase({ calm: 0 });
  let calmTarget = 0;
  updaters.push((dt, t) => {
    eased.calm += (calmTarget - eased.calm) * Math.min(1, dt * 2);
    const pulse = 0.6 + Math.sin(t * 1.2) * 0.15;
    runeMat.color.setRGB(1.0, 0.5, 0.12).multiplyScalar(pulse * (0.6 + eased.calm * 0.8));
    rune.rotation.y = t * 0.025;
  });
  // an obelisk at each corner, its glyphs facing out
  const inscribe = standingSigil('desert', glyphMat), obelisk = obeliskGeo();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (h - 1.2), z = sz * (h - 1.2), g = new Node(), yaw = Math.atan2(sx, sz);
    scene.add(g);
    const stone = new Mesh(obelisk, carved);
    stone.name = 'obelisk';
    stone.position.set(x, ARENA.daisHeight, z);
    stone.rotation.y = yaw;
    stone.castShadow = stone.receiveShadow = true;
    g.add(stone);
    inscribe(g, x, z, yaw);
    obstacles.push({ x, z, r: 0.85, h: 4, mark: { shape: 'obelisk' } });
    breakable.add(obstacles.length - 1, 60, 0xc09066, groupLook(g, updaters, updaters.length));
  }
  yield;

  // --- Boundary: two ranks of sandstone, the back one taller -----------------------
  for (const [seed, n, tall, out, size] of [[31, 62, 1.0, 1.9, 1.9], [37, 48, 1.55, 4.9, 2.7]]) {
    const cliff = new InstancedMesh(cliffGeo(seed, tall), beds, n);
    let count = 0;
    for (let i = 0; i < n; i++) {
      const a = ((i + r(-0.25, 0.25)) / n) * TAU;
      // (room for the gates' pylons, and the way in behind them)
      if (gateGap(a) < (size * 0.9 + 3.6) / WALL_R) continue;
      if (tall < 1.2 && inTomb(a, size)) continue;
      const [x, z] = polar(WALL_R + out + r(-0.3, 0.7), a), s = size * r(0.85, 1.2);
      setInstance(cliff, count++, x, s * 0.25, z, r(-0.05, 0.05), r(0, TAU), r(-0.05, 0.05), s, s * r(0.8, 1.15), s);
    }
    cliff.count = count;
    cliff.name = tall > 1.2 ? 'far cliffs' : 'cliffs';
    cliff.castShadow = cliff.receiveShadow = true;
    wall.add(cliff, true, tall > 1.2 ? 'beyond' : 'wall', true);
    scene.add(...cullInCells(cliff, CLIFF_CELLS));
    yield;
  }
  yield* buildDesertEdge(scene, wall, { carved, beds, glyph: glyphMat, sand: groundMat }, mulberry(7207));
  // mesas standing over the haze, clear of the ways behind the gates
  for (const [a, out, round, high, seed] of [
    [0.42, 62, 8, 17, 2], [0.95, 78, 13, 24, 3], [1.98, 58, 7, 14, 4], [2.45, 74, 11, 23, 5], [3.62, 66, 9, 19, 6],
    [4.2, 80, 14, 25, 7], [5.12, 60, 7.5, 16, 8], [5.75, 76, 12, 22, 9],
  ]) {
    const [x, z] = polar(out, a);
    const mesa = new Mesh(mesaGeo(seed, round, high), beds);
    mesa.name = 'mesa';
    mesa.position.set(x, 0, z);
    mesa.rotation.y = seed;
    mesa.receiveShadow = true;
    scene.add(mesa);
    wall.add(mesa, true, 'beyond', true);
    yield;
  }

  // --- Gates --------------------------------------------------------------------
  const portals: Portal[] = [];
  for (const a of GATES) {
    portals.push(buildDesertGate(scene, wall, a, { carved, beds }, updaters));
    yield;
  }

  // --- Storm glass and bonfires: 6 of the biome's 10 point lights (and a portal's each) ---
  GLASS.forEach(([rr, a], i) => {
    const [x, z] = polar(rr, a), g = new Node(), from = updaters.length;
    scene.add(g);
    const glass = new Mesh(glassGeo(40 + i), glassMat);
    glass.name = 'storm glass';
    glass.position.set(x, 0, z);
    glass.castShadow = true;
    g.add(glass);
    const light = new PointLight(0xffa23c, GLASS_LIGHT, 7, 3);
    light.position.set(x, 1.5, z);
    g.add(light);
    updaters.push(glassGlow(light, x, z));
    obstacles.push({ x, z, r: 0.8, h: 1.6, mark: { shape: 'glass' } });
    breakable.add(obstacles.length - 1, 9, 0xe0912e, groupLook(g, updaters, from));
  });
  for (const [x, z] of BONFIRES) {
    const g = new Node(), from = updaters.length;
    scene.add(g);
    buildBonfire(g, x, z, carved, fireWood, updaters, true, 165);
    obstacles.push({ x, z, r: 0.9, h: 1, mark: { shape: 'bonfire' } });
    breakable.add(obstacles.length - 1, 12, 0x5a4a38, groupLook(g, updaters, from), 'ember');
    seats.push(fireSeat(obstacles[obstacles.length - 1], [{ root: g }]));
  }
  yield;

  // --- Floor obstacles: columns standing and fallen, bones, boulders, cacti ----------
  COLUMNS.forEach(([rr, a, high], i) => {
    const [x, z] = polar(rr, a), column = new InstancedMesh(columnGeo(60 + i, high), carved, 1);
    setInstance(column, 0, x, 0, z, 0, r(0, TAU), 0, 1);
    column.name = 'column';
    column.castShadow = column.receiveShadow = true;
    scene.add(column);
    obstacles.push({ x, z, r: 0.85, h: high, mark: { shape: 'column' } });
    breakable.add(obstacles.length - 1, 24, 0xc09066, instanceLook(column, 0));
  });
  const drum = drumGeo(), shafts = new InstancedMesh(drum, carved, SHAFTS.length);
  SHAFTS.forEach(([rr, a, turn, long], i) => {
    const [x, z] = polar(rr, a), at = { x, z, yaw: a + turn, y: 0.44 }, from = obstacles.length;
    setInstance(shafts, i, x, at.y, z, 0, at.yaw, 0, long, 1, 1);
    const extent = extentOf([drum], [long, 1, 1]), circles = circlesOver(extent, at, long > 2 ? 'shaft' : 'drum');
    obstacles.push(...circles);
    breakable.add(from, 5 + long * 3, 0xc09066, instanceLook(shafts, i));
    seats.push(seatOver(extent, at, { sit: 0.2, ends: 0.35 }, circles, [shafts], [{ root: shafts, instance: i }]));
  });
  shafts.name = 'fallen columns';
  shafts.castShadow = shafts.receiveShadow = true;
  scene.add(shafts);
  yield;

  BONES.forEach(([rr, a, turn], i) => {
    const [x, z] = polar(rr, a), yaw = a + turn, geometry = bonesGeo(90 + i), bones = new InstancedMesh(geometry, boneMat, 1);
    setInstance(bones, 0, x, 0, z, 0, yaw, 0, 1);
    bones.name = 'bones';
    bones.castShadow = bones.receiveShadow = true;
    scene.add(bones);
    const from = obstacles.length;
    // (circles along the spine: its ribs' span is walked round, its tail's end in the sand walked over)
    [-3.2, -2.2, -1.2, -0.2, 0.8].forEach((along, k) => obstacles.push({
      x: x + Math.cos(yaw) * along, z: z - Math.sin(yaw) * along, r: k ? 0.95 - Math.abs(k - 2) * 0.12 : 0.6, h: k ? 1.4 : 0.8,
      mark: k === 2 ? { shape: 'ribs', along: -yaw } : { shape: 'part' },
    }));
    breakable.add(from, 14, 0xe2d6bb, instanceLook(bones, 0), 'sticks');
  });

  const boulders = new InstancedMesh(cliffGeo(43, 0.85), beds, BOULDERS.length);
  BOULDERS.forEach(([rr, a, s], i) => {
    const [x, z] = polar(rr, a);
    setInstance(boulders, i, x, s * 0.25, z, r(-0.2, 0.2), r(0, TAU), r(-0.2, 0.2), s, s * 0.95, s);
    obstacles.push({ x, z, r: s * 0.95, h: s * 1.05, mark: { shape: 'rock', size: s } });
    breakable.add(obstacles.length - 1, 6 + s * 4, 0xc09066, instanceLook(boulders, i));
    // (a stone of a seat's height, sat on at its rim: a smaller one is a step, a bigger one a ledge)
    if (s >= 0.6 && s <= 0.8) seats.push(stoneSeat(obstacles[obstacles.length - 1], s * 0.7, [boulders], [{ root: boulders, instance: i }]));
  });
  boulders.name = 'boulders';
  boulders.castShadow = boulders.receiveShadow = true;
  scene.add(boulders);

  const kinds = [cactusGeo(5, 3.3, 3), cactusGeo(11, 2.7, 2), cactusGeo(17, 1.7, 1)];
  kinds.forEach((geometry, kind) => {
    const spots = CACTI.filter((spot) => spot[2] === kind), cacti = new InstancedMesh(geometry, cactusMat, spots.length);
    spots.forEach(([rr, a], i) => {
      const [x, z] = polar(rr, a), s = r(0.9, 1.12), high = [3.3, 2.7, 1.7][kind] * s;
      setInstance(cacti, i, x, 0, z, 0, r(0, TAU), 0, s);
      obstacles.push({ x, z, r: 0.42, h: high, mark: { shape: 'cactus' } });
      breakable.add(obstacles.length - 1, 6, 0x6f8f4a, instanceLook(cacti, i), 'wood');
    });
    cacti.name = 'cacti';
    cacti.castShadow = cacti.receiveShadow = true;
    scene.add(cacti);
  });
  yield;

  // --- Scrub and stones underfoot -----------------------------------------------------
  const free = (x: number, z: number, pad: number): boolean =>
    Math.max(Math.abs(x), Math.abs(z)) > h + 1 && obstacles.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + pad);
  const straw: TuftColours = { root: [0.12, 0.08, 0.03], mid: [0.34, 0.25, 0.1], tip: [0.62, 0.5, 0.26], dry: [0.55, 0.38, 0.16], dryShare: 0.4 };
  const grassMat = rustLook(new LitMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide }), grassWindLook({ rate: 1.9, reach: 0.06 }));
  for (const kind of [0, 1]) {
    const tufts = new InstancedMesh(buildGrassTuft(mulberry(171 + kind), 16, straw), grassMat, 130);
    let count = 0;
    for (let tries = 0; count < 130 && tries < 4000; tries++) {
      // (in clumps: at the cliffs' feet, and in the lee of what stands)
      let x: number, z: number;
      if (rng() < 0.5) [x, z] = polar(WALL_R - Math.abs(r(-1, 4) * r(0, 1)), r(0, TAU));
      else {
        const o = obstacles[Math.floor(rng() * obstacles.length)], a = r(-1.2, 1.2), out = o.r + r(0.15, 1.1);
        x = o.x + (WIND[0] * Math.cos(a) - WIND[1] * Math.sin(a)) * out;
        z = o.z + (WIND[1] * Math.cos(a) + WIND[0] * Math.sin(a)) * out;
      }
      if (gateGap(Math.atan2(z, x)) < 0.16 || !free(x, z, 0.1) || whereSat(seats, x, z, 0.3)) continue;
      if (BONFIRES.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 1.6)) continue;
      const s = r(0.8, 1.7);
      setInstance(tufts, count++, x, 0, z, 0, r(0, TAU), 0, s, s * r(0.8, 1.3), s);
    }
    tufts.count = count;
    tufts.receiveShadow = true;
    tufts.name = `dry grass ${kind + 1}`;
    scene.add(...asGrass(...cullInCells(tufts, FLOOR_CELLS)));
    asClutter(tufts);
  }
  const pebbles = new InstancedMesh(boulderGeo(143, 0.2, 1), carved, 220);
  let stones = 0;
  for (let tries = 0; stones < 220 && tries < 2000; tries++) {
    const [x, z] = polar(Math.sqrt(r(0.05, 1)) * WALL_R, r(0, TAU)), s = r(0.25, 1) * r(0.5, 1.4);
    if (!free(x, z, 0.1) || BONFIRES.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 1.3)) continue;
    setInstance(pebbles, stones++, x, 0.02, z, r(-0.3, 0.3), r(0, TAU), r(-0.3, 0.3), s, s * r(0.4, 0.8), s);
  }
  pebbles.count = stones;
  pebbles.name = 'pebbles';
  pebbles.receiveShadow = true;
  scene.add(pebbles);
  asClutter(pebbles);
  updaters.push(contactShadows(scene, obstacles));
  updaters.push(blownSand());
  yield;

  return {
    seats,
    look: {
      // (pale sand under a high sun: its ordinary scenes are brighter still than the Thornwood's)
      adapt: 2.7,
      background: FOG,
      fog: { color: FOG, near: 34, far: 112 },
      hemi: { sky: 0xb9cfe8, ground: 0xa07a50, intensity: 1.15 },
      moon: { color: 0xffe3b4, intensity: 3.9, pos: [SUN.x, SUN.y, SUN.z] },
      env: DESERT_ENV,
      envIntensity: 0.55,
    },
    obstacles,
    wall,
    props: breakable.list,
    portals,
    setCalm(v: number) { calmTarget = v; },
    update(dt: number, t: number) {
      sky.update(t);
      for (const u of updaters) u(dt, t);
    },
  };
}

/** a cluster of storm glass's light (cd) */
const GLASS_LIGHT = 15;

/** Storm glass at (x, z) breathing light, now and then a spark leaping off it. */
function glassGlow(light: PointLight, x: number, z: number): Updater {
  const due = runPhase({ sparks: 0 });
  return (dt, t) => {
    light.intensity = GLASS_LIGHT + Math.sin(t * 1.5 + x) * 1.6;
    due.sparks += dt;
    while (due.sparks > 0.2) {
      due.sparks -= 0.2;
      particles.glow.spawn({
        x: x + rand(-0.7, 0.7), y: rand(0.4, 1.5), z: z + rand(-0.7, 0.7), vx: rand(-0.15, 0.15), vy: rand(0.2, 0.6), vz: rand(-0.15, 0.15),
        life: rand(0.8, 1.6), size: rand(0.04, 0.09), color: col(0xffc060, 1.5), colorEnd: col(0xa04808, 0.3),
      });
    }
  };
}

/** Sand on the wind: low veils sliding over the floor, and grains glinting in the sun. */
function blownSand(): Updater {
  const due = runPhase({ grains: 0, veils: 0 });
  const veil = col(0xe2c496), bright = col(0xffe6b0, 0.6), dull = col(0xd8b078, 0.1);
  return (dt) => {
    due.grains += dt;
    while (due.grains > 0.05) {
      due.grains -= 0.05;
      const [x, z] = polar(Math.sqrt(Math.random()) * 28, Math.random() * TAU), speed = rand(2.2, 4.2);
      particles.glow.spawn({
        x, y: rand(0.15, 1.6), z, vx: WIND[0] * speed, vy: rand(-0.1, 0.25), vz: WIND[1] * speed,
        life: rand(1, 2), size: rand(0.02, 0.04), color: bright, colorEnd: dull, alpha: 0.7,
      });
    }
    due.veils += dt;
    while (due.veils > 0.45) {
      due.veils -= 0.45;
      const [x, z] = polar(Math.sqrt(Math.random()) * 27, Math.random() * TAU), speed = rand(1.6, 2.8);
      particles.smoke.spawn({
        x, y: 0.25, z, vx: WIND[0] * speed, vy: 0.03, vz: WIND[1] * speed,
        life: rand(2.5, 4.5), size: rand(2, 3.5), sizeEnd: 6, color: veil, alpha: 0.07,
      });
    }
  };
}
