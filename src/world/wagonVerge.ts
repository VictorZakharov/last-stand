// Three lanterns mark the road through a mixed wood of firs and ashes.
import { seeThrough } from '../core/seeThrough';
import { bark, pbrMaterialMaps } from '../core/textures';
import { EAST_SILL, PAVED_APRON, roadHalf, roadX, WAGON_END, WAGON_START } from '../data/wagon';
import { beyondSill, croftGrove, roadBeacons, roadTrees } from '../data/wagonWoods';
import { clearing, doorPath } from '../data/wagonStops';
import { Color, DoubleSide, InstancedMesh, LitMaterial, Mat4, type Node } from '../engine/api/index.ts';
import { drawAsClusters } from '../engine/clustered';
import { mulberry, TAU } from '../util';
import { pavingEnd } from './wagonApron';
import { bloomClump } from './castle/blooms';
import { framed } from './castle/joinery';
import { drum } from './castle/kit';
import { FIRS, growFir } from './castle/pass/firs';
import { eased, noiseAt } from './castle/pass/noise';
import { scrubKit } from './castle/pass/scrub';
import { frondTexture } from './castle/pass/treePictures';
import { LEAF_LOOK } from './castle/pass/treeTones';
import { block } from './castle/wallwork';
import { growTree, thinnedLeaves, TREE_KINDS } from './ezTrees';
import { RoadDetail } from './wagonDetail';
import { fernClumpGeo, fernTexture, leafClusterTexture, leafTexture, litterGeo } from './foliage';
import { asGrass, asLeaves, asTree, buildGrassTuft, setInstance } from './props';
import { boulderGeo } from './rockGeo';
import { roadLight, standard } from './wagonGates';
import type { RoadMats } from './wagonRoad';
import { woodlandFloor } from './wagonFloor';
import { bankPatch } from './wagonRelief';
import { wagonStops } from './wagonStops';

type Relief = (d: number, z: number) => number;

const along = (d: number, z: number) => roadX(z) + d;

// Where the cut runs through the west bank, plant on the opposite bank
// at the same distance from the lane. Leave no empty instances at (0,0).
const bank = (d: number, z: number, margin: number) =>
  d < 0 && !beyondSill(along(d, z), z, margin) ? -d : d;

function waylights(node: Node, m: RoadMats) {
  for (const [index, { x, z, r }] of roadBeacons.entries()) {
    const turn = Math.sign(roadX(z) - x);
    const post = framed(node, x, 0, z, turn * 0.73);
    drum(post, 0.4, r, 0.21, 0, -0.02, 0, m.trim, 8);
    drum(post, 0.29, 0.35, 0.88, 0, 0.19, 0, m.stone, 8);
    drum(post, 0.36, 0.32, 0.14, 0, 1.07, 0, m.trim, 8);
    block(post, 0.41, 0.48, 0.1, 0, 0.43, 0.3, m.iron);
    for (let i = 0; i <= index; i++) block(post, 0.045, 0.31, 0.04, (i - index / 2) * 0.1, 0.51, 0.35, m.bronze);
    block(post, 0.23, 2.12, 0.23, 0, 1.2, 0, m.timber);
    for (const y of [1.31, 2.98]) block(post, 0.26, 0.08, 0.26, 0, y, 0, m.bronze);
    block(post, 0.45, 0.11, 0.45, 0, 3.24, 0, m.iron);
    roadLight(post, m, 0, 3.35, 0, index === 1 ? 'cast' : 'lit');
    block(post, 0.87, 0.11, 0.19, 0, 2.88, 0.04, m.timber);
    standard(post, m, 0, 2.91, 0.26, 0.83, 1.49);
  }
}

// Above the west wood a broken tower still commands the crossing. Run the
// foot deep into the slope, varying the torn edges of the breach by course.
function oldWatch(node: Node, m: RoadMats, relief: Relief) {
  const ruin = framed(node, along(-33, 0.7), relief(-33, 0.7), 0.7, 0.2);
  for (let k = 0; k < 14; k++) {
    const a = k * TAU / 14;
    const h = 4.85 - 2.3 * Math.sin(a) + 1.18 * Math.cos(3 * a) + 0.73 * Math.sin(5 * a);
    const pier = framed(ruin, 2.46 * Math.sin(a), 0, 2.46 * Math.cos(a), a);
    block(pier, 1.18, h + 4.6, 0.74, 0, -4.6, 0, m.stone);
    block(pier, 0.91, 0.31, 0.57, 0.09, h, -0.04, m.crag, 0.16);
    if (k % 3 === 0) block(pier, 0.47, h + 3.6, 0.58, 0, -4.4, 0.39, m.stone);
    else if (h > 4.1) {
      block(pier, 0.19, 1.06, 0.05, 0, 2.35, 0.38, m.iron);
      block(pier, 0.44, 0.12, 0.19, 0, 2.24, 0.41, m.trim);
    }
  }
}

// Stone lamps guide the cart round the last outcrop. Past the lamps
// the rock rises behind the road and the firs meet above it.
function cutting(node: Node, m: RoadMats, relief: Relief) {
  for (const s of [-1, 1]) {
    const z = WAGON_END + 3.26;
    const stone = framed(node, along(3.89 * s, z), relief(3.89 * s, z), z);
    drum(stone, 0.55, 0.68, 0.64, 0, -0.38, 0, m.crag, 7);
    drum(stone, 0.35, 0.47, 0.93, 0, 0.25, 0, m.stone, 7);
    drum(stone, 0.42, 0.46, 0.14, 0, 1.17, 0, m.trim, 7);
    roadLight(stone, m, 0, 1.31, 0);
  }
}

function outcrops(group: Node, m: RoadMats, relief: Relief, detail: RoadDetail) {
  const rng = mulberry(122);
  // Split seams of granite, their smallest chips nearest the low ground.
  const seams = Array.from({ length: 29 }, (_, i) =>
    [i % 2 ? -1 : 1, -11 + (i + rng()) * (WAGON_START + 6) / 29, 2 + 10 * rng()]);
  for (let kind = 0; kind < 3; kind++) {
    const count = seams.length * 3;
    const rocks = new InstancedMesh(boulderGeo(486 + kind, 1, 1), m.crag, count);
    rocks.name = 'Weathered granite';
    rocks.castShadow = rocks.receiveShadow = true;
    for (let i = 0; i < count; i++) {
      const [s, centre, away] = seams[i % seams.length];
      const z = Math.max(WAGON_END + 2, centre + 5.4 * (rng() - 0.5));
      const r = (0.28 + rng() * 0.84) * (away > 4 ? 1.82 : 0.76);
      const edge = Math.max(roadHalf(z), roadHalf(z - 1.4 * r), roadHalf(z + 1.4 * r));
      const d = bank(s * (edge + Math.max(1.03 + 2.7 * r, away + rng() * 4 - 1.6)), z, 1.5 * r);
      const h = r * (0.58 + rng() * 0.87);
      setInstance(rocks, i, along(d, z), relief(d, z) - 0.21 * h, z,
        0.17 * rng(), rng() * TAU, rng() * 0.19, r, h, 0.84 * r);
      const tint = 0.66 + 0.55 * rng();
      rocks.setColorAt(i, new Color(tint, tint, tint * (0.91 + 0.17 * rng())));
    }
    group.add(rocks);
  }
  const chips = new InstancedMesh(boulderGeo(192, 1, 0), m.crag, 2080);
  chips.name = 'Road gravel';
  const tint = new Color();
  let centre = 0, across = 0;
  for (let k = 0; k < chips.count; k++) {
    // Gravel lies in pockets at the verge, with scattered fragments
    // of the last paved course where it meets the forest path.
    if (k % 8 === 0) {
      centre = rng() * (WAGON_START + 5) - 9;
      across = (rng() < 0.5 ? -1 : 1) * (k % 40 ? 1.65 + rng() * 1.29 : rng() * 4.2);
    }
    const cobble = k < 148;
    const wear = rng() ** 1.8, cross = rng() * 4.12 - 2.06;
    const out = cobble ? pavingEnd(cross) + 0.05 + wear * 4.1 : 0;
    const z = cobble ? EAST_SILL - out * 0.6 + cross * 0.8 : centre + rng() * 1.14 - 0.57;
    const x = cobble ? roadX(EAST_SILL) + out * 0.8 + cross * 0.6 : along(across + rng() * 0.68 - 0.34, z);
    const r = cobble ? (0.074 + 0.089 * rng()) * (1 - 0.79 * wear) : 0.014 + 0.071 * rng() ** 2;
    setInstance(chips, k, x, 0, z, 0, rng() * TAU, 0, r, r * 0.21, r * 0.7);
    // Fragments of the last dark paving course are half buried in dust.
    const weather = cobble ? 0.38 + 0.3 * wear : 1;
    chips.setColorAt(k, tint.setRGB(1.17, 1.03, 0.84).multiplyScalar((rng() + 0.46) * weather));
  }
  detail.add(chips);
}

// Stems in reach stand exactly on the shared collision circles. Give
// these firs headroom under the lowest boughs. Younger trees grow freely
// on the banks beyond the accessible wood, down to their lowest branches.
function trees(group: Node, relief: Relief) {
  const rng = mulberry(7782);
  const pine = asLeaves(new LitMaterial({ map: frondTexture(), alphaTest: 0.42, side: DoubleSide, roughness: 0.9 }));
  const bole = new LitMaterial({ ...pbrMaterialMaps(bark(), [1, 6], 1.2), color: 0xab886d });
  const leaves = asLeaves(new LitMaterial({
    map: leafClusterTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.8, vertexColors: true,
  }));
  seeThrough(pine, 'roadWood');
  seeThrough(bole, 'roadWood');
  seeThrough(leaves, 'roadWood');

  const woods = roadTrees.map(({ x, z, r }) => {
    const ash = noiseAt(x / 13, z / 17, 901) + rng() > 0.87;
    const kind = ash ? 3 : Math.floor(rng() * 2);
    const h = 5.2 + 11 * r + 3.1 * rng();
    return { x, y: bankPatch(relief, x, z, r).foot - 0.045, z, h, kind, r };
  });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 136; i++) {
      const z = -11 + rng() * (WAGON_START + 9);
      const d = side * (roadHalf(z) + 2.6 + 16 * rng());
      const x = along(d, z);
      if (!beyondSill(x, z, 2)) continue;
      if (Math.hypot(x - along(-33, 0.7), z - 0.7) < 4.3) continue;
      if (woods.some(p => Math.abs(x - p.x) < 1.45 && Math.abs(z - p.z) < 1.45)) continue;
      const y = relief(d, z);
      if (y < -3.2) continue;
      woods.push({ x, y: y - 0.33, z, h: 4.2 + 9 * rng(), kind: 2, r: 0 });
    }
  }
  // A wooded windbreak beyond the last cobbles. Seen across the bend
  // as the camera comes through the gate, well outside the playable verge.
  const grove = mulberry(16483);
  for (let i = 0; i < 110; i++) {
    const x = 4.6 + grove() * 37, z = EAST_SILL + 2.6 - grove() * 14;
    const d = x - roadX(z);
    if (d < roadHalf(z) + 1.75 || woods.some(p => Math.hypot(x - p.x, z - p.z) < 2.1)) continue;
    woods.push({ x, y: relief(d, z) - 0.24, z, h: 5 + grove() * 7, kind: 2, r: 0 });
  }
  for (let k = 0; k < 4; k++) {
    const sites = woods.filter(p => p.kind === k && !croftGrove(p.x, p.z));
    if (!sites.length) continue;
    const ash = k === 3 ? growTree(TREE_KINDS[1]) : null;
    const fir = ash ? null : growFir(k === 2 ? { ...FIRS[0], tiers: 11 }
      : { ...FIRS[k], from: 0.36, hang: 0.31, tiers: 15 + k });
    const trunks = new InstancedMesh(ash ? ash.bark : fir!.bark, bole, sites.length);
    const crowns = ash
      ? new InstancedMesh(thinnedLeaves(ash.leaves, 0.5, 1.38, 48), leaves, sites.length)
      : new InstancedMesh(fir!.boughs, pine, sites.length);
    trunks.name = ash ? 'Ash trunks' : 'Fir trunks';
    crowns.name = ash ? 'Ash sprays' : 'Fir boughs';
    sites.forEach(({ x, y, z, h, r }, i) => {
      const yaw = rng() * TAU;
      const girth = r ? r / (ash?.trunkFoot ?? 0.021) : h;
      setInstance(trunks, i, x, y, z, 0, yaw, 0, girth, h, girth);
      const width = ash ? girth : h * (1.04 + rng() * 0.25);
      setInstance(crowns, i, x, y, z, 0, yaw, 0, width, h, width);
      crowns.setColorAt(i, (ash ? LEAF_LOOK.leafy : LEAF_LOOK.fir)({ tone: rng() }));
    });
    trunks.castShadow = trunks.receiveShadow = true;
    crowns.castShadow = k !== 2;
    // Reuse the village's subpixel cut for dense ash branches. Fir trunks are six-sided cylinders.
    if (ash) drawAsClusters(trunks);
    group.add(...asTree(trunks, crowns));
  }
  return bole;
}

function forestFloor(detail: RoadDetail, relief: Relief) {
  const rng = mulberry(561);
  const fern = asLeaves(new LitMaterial({ map: fernTexture(), alphaTest: 0.5, side: DoubleSide, roughness: 0.8 }));
  const leaf = asLeaves(new LitMaterial({ map: leafTexture(), alphaTest: 0.5, roughness: 0.9 }));
  const bracken = new InstancedMesh(fernClumpGeo(rng, 6), fern, roadTrees.length * 3);
  const litter = new InstancedMesh(litterGeo(), leaf, roadTrees.length * 10);
  const pose = new Mat4();
  const tint = new Color();
  for (const [i, tree] of roadTrees.entries()) {
    const angle = TAU * rng();
    for (let j = 0; j < 3; j++) {
      const a = angle + (j - 1) * (1 + rng()), r = tree.r + 0.34 + 0.73 * rng();
      const x = tree.x + Math.cos(a) * r, z = tree.z + Math.sin(a) * r;
      const s = 0.68 + 0.88 * rng();
      // A lower clutter setting keeps a prefix. Scatter one per trunk before
      // adding a second, so thinning never strips one whole side of the road.
      const at = j * roadTrees.length + i;
      setInstance(bracken, at, x, relief(x - roadX(z), z) - 0.016, z, 0, a, 0, s);
      bracken.setColorAt(at, tint.setRGB(0.15 + 0.16 * rng(), 0.27 + 0.22 * rng(), 0.08 + 0.1 * rng()));
    }
    for (let j = 0; j < 10; j++) {
      const a = angle + rng() * TAU, r = tree.r + 0.15 + 1.28 * rng();
      const x = tree.x + Math.cos(a) * r, z = tree.z + Math.sin(a) * r;
      const at = j * roadTrees.length + i;
      const yaw = rng() * TAU, scale = 0.72 + 0.63 * rng();
      const u = Math.cos(yaw) * scale, v = Math.sin(yaw) * scale;
      const p = bankPatch(relief, x, z, 0.08 * scale);
      // litterGeo lifts its plane 15 mm before scaling.
      pose.set(u, 0, v, x, u * p.dx - v * p.dz, scale, v * p.dx + u * p.dz, p.y - 0.015 * scale + 0.003,
        -v, 0, u, z, 0, 0, 0, 1);
      litter.setMatrixAt(at, pose);
      litter.setColorAt(at, tint.setRGB(0.19 + 0.49 * rng(), 0.15 + 0.22 * rng(), 0.058));
    }
  }
  bracken.receiveShadow = litter.receiveShadow = true;
  for (const part of asGrass(bracken, litter)) detail.add(part, true);
}

// Short drifts of gorse and heather amongst the bracken. Keep them low
// where players can walk, taller where the woods start up the banks.
function thickets(detail: RoadDetail, relief: Relief) {
  const rng = mulberry(29307), { shapes, sprays } = scrubKit();
  const patches = shapes.map(() => [] as { x: number; z: number; d: number; size: number }[]);
  for (let i = 0; i < 146; i++) {
    const z0 = -5 + 147 * rng();
    const x0 = roadX(z0) + (i % 2 ? -1 : 1) * (4.8 + 21 * rng() ** 1.6);
    const kind = noiseAt(x0 / 18, z0 / 17, 77);
    const patch = patches[kind > 0.27 ? 0 : kind < -0.22 ? 1 : 2];
    for (let j = 0; j < 5; j++) {
      const x = x0 + (rng() - 0.5) * 3.2, z = z0 + (rng() - 0.5) * 5.8, d = x - roadX(z);
      if (!beyondSill(x, z, 3.5) || Math.abs(d) < 4.4 || clearing(x, z, 0.8) || doorPath(x, z)) continue;
      if (roadBeacons.some(p => Math.hypot(x - p.x, z - p.z) < 1.8)) continue;
      const size = (0.51 + 0.58 * rng()) * (Math.abs(d) > roadHalf(z) + 1 ? 1.7 : 0.88);
      patch.push({ x, z, d, size });
    }
  }
  // Where the forest breaks onto the river, irregular clumps follow the brow
  // of the bank. Leave the bridge, its lamps and the sightline to the gate clear.
  const bankSeed = mulberry(6549);
  for (const side of [-1, 1]) {
    for (let off = 4.2; off < 26; off += 1.1 + bankSeed() * 2.6) {
      const row = patches[Math.floor(bankSeed() * patches.length)];
      for (let j = 0; j < 5; j++) {
        const d = side * (off + bankSeed() * 2.2), z = WAGON_END + 0.06 + bankSeed() ** 2 * 1.95;
        row.push({ x: along(d, z), z, d, size: (0.75 + bankSeed() * 0.76) * Math.min(1, off / 7) });
      }
    }
  }
  const tint = new Color();
  for (const [kind, row] of patches.entries()) {
    const bush = new InstancedMesh(shapes[kind], sprays, row.length);
    row.forEach(({ x, z, d, size }, i) => {
      const h = croftGrove(x, z) ? 0.24 : Math.abs(d) < roadHalf(z) ? 0.57 : 0.91;
      setInstance(bush, i, x, relief(d, z) - 0.08 * size, z, 0, rng() * TAU, 0, size, size * h, size);
      bush.setColorAt(i, tint.setScalar(0.67 + 0.54 * rng()));
    });
    bush.receiveShadow = true;
    detail.shrubs(asGrass(bush)[0]);
  }
}

function pasture(detail: RoadDetail, relief: Relief) {
  const rng = mulberry(981);
  const grass = buildGrassTuft(rng, 5, {
    root: [0.046, 0.054, 0.017], mid: [0.168, 0.22, 0.04], tip: [0.35, 0.43, 0.106],
    dry: [0.48, 0.32, 0.098], dryShare: 0.17,
  });
  const plants = new LitMaterial({ vertexColors: true, side: DoubleSide, roughness: 1 });
  // The low setting keeps a prefix. Interleave both thresholds with the
  // meadow so the bridge and gate never lose all of their ground cover.
  const batch = 37;
  const tufts = new InstancedMesh(grass, plants, batch * 210);
  tufts.name = 'Rough grass and oats';
  const tint = new Color();
  const sedge = mulberry(837), arch = mulberry(1421);
  for (let i = 0; i < tufts.count; i++) {
    if (i % batch < 2) {
      const z = WAGON_END + sedge() ** 2 * 2.3;
      const d = (i % 2 ? 1 : -1) * (2.7 + sedge() ** 1.45 * 17);
      const x = along(d, z), scale = 0.62 + 0.65 * sedge() + noiseAt(x, z, 48) * 0.48;
      setInstance(tufts, i, x, relief(d, z) - 0.034, z, 0, sedge() * TAU, 0, 1.31, scale, 1.31);
      tufts.setColorAt(i, tint.setRGB(0.8 + sedge() * 0.48, 0.91, 0.65));
      continue;
    }
    if (i % batch === 2) {
      const reach = PAVED_APRON - 2.9 + arch() * 6.6;
      const side = (i % 2 ? 1 : -1) * (2.34 + arch() ** 1.4 * 1.62);
      const z = EAST_SILL - reach * 0.6 + side * 0.8;
      const x = roadX(EAST_SILL) + reach * 0.8 + side * 0.6;
      const size = (0.32 + 0.42 * arch()) * (0.78 + noiseAt(x, z, 25) * 0.53);
      setInstance(tufts, i, x, relief(x - roadX(z), z) - 0.015, z, 0, arch() * TAU, 0, 1.12, size, 1.12);
      tufts.setColorAt(i, tint.setRGB(0.89 + arch() * 0.31, 0.86, 0.72));
      continue;
    }
    const z = -9 + rng() * (WAGON_START + 8);
    const room = roadHalf(z);
    const off = i % 3 ? 2.52 + rng() ** 1.9 * (room - 2.52) : room + 3.2 * rng() - 1.45;
    const d = bank((i % 2 ? -1 : 1) * off, z, 0.4);
    const x = along(d, z), dry = eased(0.43 + noiseAt(x / 6.7, z / 8.3, 582));
    const fringe = eased((off - 3.82) / 4.3);
    const patch = 0.78 + noiseAt(x, z, 25) * 0.53;
    const across = 0.6 * (x - roadX(EAST_SILL)) + 0.8 * (z - EAST_SILL);
    const out = 0.8 * (x - roadX(EAST_SILL)) - 0.6 * (z - EAST_SILL);
    const verge = eased(Math.max(Math.abs(across) - 2.21, out - PAVED_APRON) / 0.5);
    const size = verge * (0.33 + 0.74 * fringe) * patch * (clearing(x, z) ? 0.09 * (1 - doorPath(x, z)) : 1);
    setInstance(tufts, i, x, relief(d, z) - 0.009 - 0.035 * fringe, z, 0, rng() * TAU, 0, 1.13, size, 1.13);
    tufts.setColorAt(i, tint.setRGB(0.77 + dry * 0.68, 1 - dry * 0.07, 0.71 + dry * 0.1));
  }
  detail.add(asGrass(tufts)[0]);

  // Small irregular drifts, following the contour of the bend. The
  // garden's clumps keep a stem under every flower even at ground level.
  const blooms = [
    ['daisy', { foot: 0xc1a777, lip: 0xfff7d9, heart: 0xe1a122 }, 66],
    ['lavender', { foot: 0x543786, lip: 0xa586de, heart: 0 }, 49],
    ['marigold', { foot: 0xdd721b, lip: 0xffc940, heart: 0x8d4610 }, 43],
  ] as const;
  for (const [kind, dye, groups] of blooms) {
    const patch = new InstancedMesh(bloomClump(kind, dye, groups * 3, true), plants, groups * 5);
    patch.name = 'Highland ' + kind;
    for (let k = 0; k < groups; k++) {
      const side = k % 2 ? 1 : -1;
      const centre = -8 + rng() * (WAGON_START + 6), across = rng() ** 2;
      for (let j = 0; j < 5; j++) {
        const z = centre + (rng() - 0.5) * 2.37;
        const off = 3.23 + across * (roadHalf(z) - 3.39) + 1.03 * (rng() - 0.5);
        const d = bank(side * off, z, 0.4);
        const size = (0.56 + rng() * 0.45) * (clearing(along(d, z), z) ? 0.015 : 1);
        setInstance(patch, 5 * k + j, along(d, z), relief(d, z) - 0.012, z,
          0, rng() * TAU, 0, size * 1.19, size * 0.88, size * 1.19);
      }
    }
    detail.add(asGrass(patch)[0], true);
  }
}

/** The three waystones and reachable trunks have matching obstacles. */
export function wagonVerge(group: Node, m: RoadMats, relief: Relief) {
  const detail = new RoadDetail(group);
  waylights(group, m);
  cutting(group, m, relief);
  oldWatch(group, m, relief);
  outcrops(group, m, relief, detail);
  const bark = trees(group, relief);
  wagonStops(group, m, bark);
  forestFloor(detail, relief);
  woodlandFloor(group, m, relief, detail);
  thickets(detail, relief);
  pasture(detail, relief);
  return detail;
}
