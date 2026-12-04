// The stone chamber under the ruins (data/houses/trials.ts: its size, its way up, the Waking Stone's object): an island
// of rock standing in a vast dark cavern, its broken rim dropping sheer to water glinting far below, crevices cut down its
// cliffs, the cavern's walls far off and broken, its roof lost high in the dark and hung with stalactites and crystal
// (world/trials/cavern.ts, its shape world/trials/shape.ts); its floor old flagstones, broken (world/trials/flags.ts);
// at its middle the Waking Stone floating over its pedestal in a shaft of light (world/trials/stone.ts). A body is kept
// inside a guard short of the rim, never shown, low broken stones along the rim itself, so the drop stays plain beside
// him and he can't step off it. Lit as every room is, as a biome: 10 point lights, two casting the still shadows (the
// shaft's from high over the stone, and the way up's); the crystals among the rocks, two lanterns on the rim and the
// stone's own glow are the rest. Found by world/houses.ts with every other house's room in this folder.
import { LitMaterial, Mesh, Node, PointLight, UnlitMaterial, Color } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { type RoomId } from '../../data/houses';
import { STONE } from '../../data/houses/trials';
import { CHAMBER } from '../../data/trials';
import { granite, pbrMaterialMaps, rock } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { particles, col } from '../../fx/particles';
import { mulberry, rand, TAU } from '../../util';
import { boulderGeo, staticShadow, type BiomeLook, type Updater } from '../props';
import { CRYPT_ENV } from '../crypt';
import { Wall } from '../wall';
import { keepApart, mergeRoom, type Room } from '../rooms';
import { buildCavern, crystalShard, spire } from '../trials/cavern';
import { brokenFlags } from '../trials/flags';
import { buildStone, PEDESTAL } from '../trials/stone';
import { frontOf, guardReach, islandReach, keptClear, ROOF } from '../trials/shape';
import type { Obstacle } from '../../types';

/** The chamber's light: dark and cold, deep enough to see far down and far up, the stone the brightest thing in it. */
const LOOK: BiomeLook = {
  // (its fog a cold haze, so what's far reads far: the walls, the water down the drop)
  background: 0x050a10,
  fog: { color: 0x0b1622, near: 18, far: 160 },
  // (as much light from below as above: the roof, the walls' overhangs and the stalactites face down)
  hemi: { sky: 0x2c4258, ground: 0x34485e, intensity: 1.5 },
  moon: { color: 0x9fd8ff, intensity: 0, pos: [-6, 30, 12] },
  env: CRYPT_ENV,
  envIntensity: 0.14,
};

/** the eye's height past which the roof is cut away (m): never, short of a free camera */
const CEILING_EYE = ROOF - 8;

/** The chamber. */
export function build(group: Node): Room {
  const id: RoomId = 'trials', rng = mulberry(9161);
  const wall = new Wall('village'), obstacles: Obstacle[] = [], updaters: Updater[] = [];
  const M = {
    // (its colour its vertices': the strata, the recesses, the cliffs going dark; the rock's relief its own)
    rock: new LitMaterial({ ...pbrMaterialMaps(rock(17), 0.35, 1.5), map: null, roughnessMap: null, vertexColors: true, roughness: 0.92 }),
    flags: new LitMaterial({ ...pbrMaterialMaps(granite(7), 0.5, 1.2), map: null, vertexColors: true, roughness: 0.88 }),
    // (what stands loose of it, the spires and the fallen rock: the rock's grain in its cold grey)
    loose: new LitMaterial({ ...pbrMaterialMaps(granite(7), 0.7, 1.6), color: 0x5e6874, roughness: 0.92 }),
  };
  // --- the cavern, the island and the drop ---
  const cavern = buildCavern(group, updaters, M);
  const flags = new Mesh(brokenFlags(), M.flags);
  flags.receiveShadow = true;
  flags.name = 'flagstones';
  group.add(flags);
  // --- low broken stones along the rim, gaps between them, the drop beyond plain through them ---
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * TAU + (rng() - 0.5) * 0.03;
    if (frontOf(a) > 0.3 || rng() < 0.35) continue;
    const r = islandReach(a) - 0.4 - rng() * 0.2, size = 0.2 + rng() * 0.3;
    const lip = new Mesh(boulderGeo(1500 + k, size, 1), M.loose);
    lip.position.set(Math.sin(a) * r, size * 0.15, Math.cos(a) * r);
    lip.rotation.y = rng() * TAU;
    lip.castShadow = lip.receiveShadow = true;
    group.add(lip);
  }
  // --- rock on the island: stalagmites and fallen boulders, clear of the stone and the way in ---
  for (let k = 0; k < 40; k++) {
    const a = rng() * TAU, f = 0.45 + rng() * 0.45, r = (guardReach(a) - 1.2) * f, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (keptClear(x, z, 1.2) || frontOf(a) > 0.5) continue;
    if (rng() < 0.45) {
      const high = 1 + rng() * rng() * 4, thick = 0.3 + high * 0.12;
      const mite = new Mesh(spire(700 + k, thick, high), M.loose);
      mite.position.set(x, -0.05, z);
      mite.rotation.y = rng() * TAU;
      mite.castShadow = mite.receiveShadow = true;
      group.add(mite);
      obstacles.push({ x, z, r: thick + 0.15, h: high });
    } else {
      const size = 0.45 + rng() * 0.8;
      const boulder = new Mesh(boulderGeo(500 + k, size, 1), M.loose);
      boulder.position.set(x, size * 0.15, z);
      boulder.rotation.y = rng() * TAU;
      boulder.castShadow = boulder.receiveShadow = true;
      group.add(boulder);
      obstacles.push({ x, z, r: size * 1.05, h: size * 1.1 });
    }
  }
  // --- clusters of crystal among the rocks near the rim, each a light of its own, glowing slowly out of time ---
  const crystal = nearGlow(new LitMaterial({ color: 0x1a3440, roughness: 0.25, metalness: 0.1, emissive: CHAMBER.vein, emissiveIntensity: 0.9 }));
  const lights: PointLight[] = [];
  for (const a of [-1.62, -0.92, 1.4, 2.45]) {
    const r = guardReach(a) - 0.7, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const cluster = new Node();
    cluster.position.set(x, 0, z);
    cluster.rotation.y = a + Math.PI;
    group.add(cluster);
    for (let k = 0; k < 11; k++) {
      const shard = new Mesh(crystalShard(0.12 + rng() * 0.18, 0.6 + rng() * 1.8), crystal);
      shard.position.set((rng() - 0.5) * 1.1, -0.1, (rng() - 0.5) * 0.7);
      shard.rotation.set((rng() - 0.5) * 0.9, rng() * TAU, (rng() - 0.5) * 0.9);
      shard.castShadow = true;
      cluster.add(shard);
    }
    obstacles.push({ x, z, r: 0.8, h: 1.6 });
    const l = new PointLight(CHAMBER.vein, 14, 10, 2);
    l.position.set(x * 0.94, 1.1, z * 0.94);
    group.add(l);
    lights.push(l);
  }
  // --- two lanterns on posts at the rim behind the stone, old and warm against the cold ---
  const timber = new LitMaterial({ color: 0x4a3626, roughness: 0.85 });
  const flame = nearGlow(new UnlitMaterial({ color: new Color(0xffb35a).multiplyScalar(2.4) }));
  for (const a of [Math.PI - 0.55, Math.PI + 0.62]) {
    const r = guardReach(a) - 0.35, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const post = new Mesh(shapes.box(0.16, 2.6, 0.16).translate(0, 1.3, 0), timber);
    post.position.set(x, 0, z);
    post.rotation.z = (rng() - 0.5) * 0.08;
    post.castShadow = true;
    group.add(post);
    const arm = new Mesh(shapes.box(0.7, 0.1, 0.1), timber);
    arm.position.set(x, 2.5, z);
    arm.rotation.y = a + Math.PI / 2;
    group.add(arm);
    const glass = new Mesh(shapes.box(0.22, 0.3, 0.22), flame);
    glass.position.set(x - Math.sin(a) * 0.3, 2.2, z - Math.cos(a) * 0.3);
    group.add(glass);
    obstacles.push({ x, z, r: 0.3, h: 2.6 });
    const l = new PointLight(0xffa850, 16, 11, 2);
    l.position.set(glass.position.x, 2.1, glass.position.z);
    group.add(l);
  }
  // --- the Waking Stone, floating over its pedestal in its shaft of light ---
  const stone = buildStone(group, updaters, M.loose);
  obstacles.push({ x: STONE.x, z: STONE.z, r: 2.1, h: STONE.high });
  // --- its lights: the shaft's from high over it (casting), its own glow and the runes' at its foot, the way up's cold
  // light from above it (casting): with the crystals' four and the lanterns' two, 10 ---
  const shaft = new PointLight(0xb8dcff, 700, 50, 1.3);
  shaft.position.set(STONE.x, 26, STONE.z + 0.6);
  staticShadow(shaft);
  // (low, on the floor round the pedestal, and under the stone on the pedestal's top: lit from in front it read white)
  const glow = new PointLight(CHAMBER.vein, 30, 12, 1.6);
  glow.position.set(STONE.x, 1.2, STONE.z + 2.6);
  const foot = new PointLight(CHAMBER.core, 14, 5, 2);
  foot.position.set(STONE.x, PEDESTAL.high + 0.5, STONE.z);
  const above = new PointLight(0x9fb8e0, 70, 16, 1.2);
  above.position.set(0, 6, cavern.front - 3);
  staticShadow(above);
  for (const l of [shaft, glow, foot, above]) group.add(l);
  // --- slowly: the stone's lights with its veins, the crystals out of time with it; motes rise off it, drift down the
  // shaft ---
  let due = 0;
  updaters.push((dt, t) => {
    const pulse = stone.pulse();
    glow.intensity = 22 + 20 * pulse;
    foot.intensity = 9 + 10 * pulse;
    const slow = 0.5 + 0.5 * Math.sin(t * TAU * CHAMBER.pulse * 0.6 + 2);
    crystal.emissiveIntensity = 0.6 + 0.6 * slow;
    lights.forEach((l, i) => { l.intensity = 10 + 6 * (i % 2 ? 1 - slow : slow); });
    due += dt * 9;
    for (; due >= 1; due--) {
      const inShaft = due % 2 < 1, a = rand(0, TAU), r = inShaft ? rand(0, 1.6) : rand(0.6, 1.6);
      particles.glow.spawn({
        x: STONE.x + Math.sin(a) * r, y: inShaft ? rand(2, 12) : rand(STONE.float - 1.5, STONE.float + 1.5), z: STONE.z + Math.cos(a) * r,
        vx: rand(-0.04, 0.04), vy: inShaft ? rand(-0.15, -0.05) : rand(0.12, 0.3), vz: rand(-0.04, 0.04),
        life: rand(3, 5), size: rand(0.02, 0.045), sizeEnd: 0.008,
        color: col(CHAMBER.core, 0.7), colorEnd: col(CHAMBER.vein, 0.05), gravity: 0, drag: 0.1,
      });
    }
  });
  // --- the guard: what the wall keeps a body inside of (never shown, never in the scene) ---
  wall.add(cavern.guard, true);
  wall.seal();
  const sides = [...cavern.slices, { group: cavern.ceiling, name: 'ceiling', outside: (e: { y: number }) => e.y > CEILING_EYE }];
  for (const s of sides) keepApart(s.group, true);
  keepApart(stone.group);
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
