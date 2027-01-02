// The rabbit's burrow in the little wood (`BURROW`, data/villageAnimals.ts): a mound of dug earth against a tree's foot,
// grassed over behind, its mouth worn round and dark under the tree's roots, the soil it threw out trodden flat before it.
import { Attribute, Box3, Color, Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import { taperTube } from '../../entities/models/shapes';
import { surfaceNets } from '../../entities/models/surfaceNets';
import { BURROW, burrowFloor } from '../../data/villageAnimals';
import { mulberry } from '../../util';
import { fbm } from '../decorCarve';
import { Blocks, tinted, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { boulderGeo } from '../rockGeo';
import { landHeight } from '../villageLand';

/** its mouth: how high its middle is, half its width and its height, how far in it goes (m from the mound's middle), and its trodden floor */
const MOUTH = { y: 0.165, wide: 0.181, high: 0.184, from: -0.28 };
/** how far from its middle no body walks: the mound's shoulders, its mouth's lip left out (m) */
const ROUND = 0.6;

const soft = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
const egg = (x: number, y: number, z: number, rx: number, ry: number, rz: number): number => (Math.hypot(x / rx, y / ry, z / rz) - 1) * Math.min(rx, ry, rz);
/** How far into the mouth's hollow (x, y, z) is, negative within: a round passage in, flaring at its lip. */
function hollow(x: number, y: number, z: number): number {
  const flares = 1 + Math.max(0, z - 0.5) * 0.7, in01 = Math.max(0, MOUTH.from - z), dy = (y - MOUTH.y) / (MOUTH.high * flares);
  return Math.max((Math.hypot(x / (MOUTH.wide * flares), dy, in01 / 0.16) - 1) * MOUTH.wide, burrowFloor(z) - y);
}
function ground(x: number, y: number, z: number): number {
  const lumps = (fbm(x * 3.1 + 7, y * 3.1, z * 3.1, 3) - 0.5) * 0.13 + (fbm(x * 13, y * 13 + 3, z * 13, 2) - 0.5) * 0.035;
  const mound = egg(x + 0.11 * y, y + 0.1, z - 0.06, 0.82, 0.68, 0.78);
  // Two banks of kicked-out soil either side of the smooth runway.
  const spoil = soft(egg(x + 0.27, y + 0.045, z - 0.98, 0.45, 0.154, 0.55), egg(x - 0.25, y + 0.045, z - 0.84, 0.34, 0.126, 0.54), 0.08);
  // (the lip over its mouth, proud of the mound)
  const lip = Math.hypot(Math.hypot(x / 0.22, (y - MOUTH.y) / 0.235) * 0.23 - 0.23, z - 0.64) - (y > 0.1 ? 0.062 : 0.03);
  const rough = Math.min(1, Math.abs(x) * 6);
  return Math.max(soft(soft(mound, spoil, 0.16), lip, 0.1) - lumps, -hollow(x, y, z) - lumps * 0.22 * rough);
}

/** The mound as one skin: bare earth at its mouth, grass and moss over its back, black in its passage. */
function mound(): Geometry {
  const net = surfaceNets(ground, new Box3(new Vec3(-1.05, -0.06, -0.95), new Vec3(1.05, 0.75, 1.7)), 0.046), n = net.positions.length / 3;
  const g = new Geometry(), colours = new Float32Array(n * 3), uv = new Float32Array(n * 2), tone = new Color(), moss = new Color(0x4b5a2a), dug = new Color(0x6b4a30), dry = new Color(0x8a6646);
  for (let k = 0; k < n; k++) {
    const x = net.positions[k * 3], y = net.positions[k * 3 + 1], z = net.positions[k * 3 + 2], up = net.normals[k * 3 + 1];
    const within = hollow(x, y, z) < 0.03 ? Math.min(1, Math.max(0, (0.74 - z) / 0.52)) : 0, bare = Math.min(1, Math.max(0, (z - 0.26) * 2.6 + (fbm(x * 6, y * 6, z * 6, 2) - 0.5) * 1.6));
    tone.copy(dug).lerp(dry, fbm(x * 9 + 2, y * 9, z * 9, 3)).lerp(moss, (1 - bare) * Math.max(0, Math.min(1, up * 1.6 + 0.15)) * (0.65 + 0.35 * fbm(x * 15, y * 15, z * 15, 2)));
    const clay = Math.sin(y * 74 + x * 4 + 3 * fbm(x * 5, y * 3, z * 5, 2)) * bare * (1 - Math.max(0, up));
    tone.multiplyScalar((0.75 + 0.16 * clay + 0.5 * fbm(x * 30, y * 30, z * 30, 2)) * (1 - within) ** 2);
    tone.toArray(colours, k * 3);
    uv.set([x * 0.9 + y * 0.4, z * 0.9 + y * 0.4], k * 2);
  }
  g.setAttribute('position', new Attribute(net.positions, 3));
  g.setAttribute('normal', new Attribute(net.normals, 3));
  g.setAttribute('uv', new Attribute(uv, 2));
  g.setAttribute('color', new Attribute(colours, 3));
  g.setIndex(new Attribute(net.index, 1));
  return g;
}
/** The mound's top at (x, z), from over it. */
function topAt(x: number, z: number): number {
  for (let y = 0.75; y > 0; y -= 0.012) if (ground(x, y, z) < 0) return y;
  return 0;
}

/** Broken fern fronds and young leaves in the shade of the roots. Each leaflet is
 * folded along a lighter midrib. Everything shares the mound's one material. */
function understory(b: Blocks, H: HouseMats): void {
  const rng = mulberry(1947), points: number[] = [], colours: number[] = [], faces: number[] = [];
  const leaf = (base: Vec3, tip: Vec3, width: number, tint: number): void => {
    const mid = base.clone().lerp(tip, 0.54), n = points.length / 3, tone = new Color(tint);
    const side = new Vec3(tip.z - base.z, 0, base.x - tip.x).normalize().multiplyScalar(width);
    const left = mid.clone().add(side), right = mid.clone().sub(side);
    mid.y += width * 0.45;
    for (const [p, shade] of [[base, 0.46], [left, 0.85], [mid, 1.26], [right, 0.67], [tip, 1.12]] as const) {
      points.push(p.x, p.y, p.z);
      colours.push(tone.r * shade, tone.g * shade, tone.b * shade);
    }
    for (const [i, j] of [[0, 1], [1, 4], [4, 3], [3, 0]]) faces.push(n + j, n + i, n + 2);
  };
  for (const [x, z] of [[-0.59, 0.36], [0.52, 0.52], [0.36, -0.32], [-0.46, -0.36], [-0.28, 0.22]]) {
    const start = new Vec3(x, topAt(x, z) - 0.018, z);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.047 + 0.35 * rng(), r = 0.13 + rng() * 0.16, height = 0.12 + rng() * 0.14;
      const dx = Math.sin(a), dz = Math.cos(a);
      const at = (t: number): Vec3 => new Vec3(x + dx * t * r, start.y + height * t * (2.45 - 1.65 * t), z + dz * t * r);
      const stem = [start, at(0.25), at(0.5), at(0.75), at(1)];
      b.mesh(taperTube(stem, t => 0.0026 - 0.0016 * t, 6, 3), H.dressed, 0x667134).castShadow = false;
      for (let j = 0; j < 7; j++) for (const s of [-1, 1]) {
        const t = 0.28 + j * 0.1 + s * 0.012, p = at(t), spread = s * (1 - t) ** 0.5 * 0.062;
        const tip = at(t + 0.09);
        tip.x += dz * spread;
        tip.z -= dx * spread;
        tip.y += 0.014;
        leaf(p, tip, 0.012 * (1 - t * 0.68), rng() > 0.34 ? 0x62813b : 0x85933f);
      }
      leaf(at(0.9), at(1.06), 0.008, 0x98a743);
    }
  }
  // Curled beech litter on the spoil, leaving a worn strip for the paws.
  for (let i = 0; i < 52; i++) {
    const x = (i % 2 ? -1 : 1) * (0.24 + rng() * 0.48), z = 0.55 + rng() * 0.93, a = rng() * Math.PI * 2;
    const tx = x + Math.cos(a) * 0.086, tz = z + Math.sin(a) * 0.086;
    leaf(new Vec3(x, topAt(x, z) + 0.008, z), new Vec3(tx, topAt(tx, tz) + 0.021, tz), 0.022, [0x996a29, 0xb78a43, 0x6e4722, 0x65532c][i % 4]);
  }
  const leaves = new Geometry();
  leaves.setAttribute('position', new Attribute(Float32Array.from(points), 3));
  leaves.setAttribute('color', new Attribute(Float32Array.from(colours), 3));
  leaves.setAttribute('uv', new Attribute(new Float32Array(points.length / 3 * 2), 2));
  leaves.setIndex(faces);
  leaves.computeVertexNormals();
  b.mesh(leaves, H.dressed).castShadow = false;
}

/** A lightning-split old stump over the run. Irregular fluting becomes the buttress
 * roots. A ragged pale rim surrounds the darker, sunken and ringed heartwood. */
function stump(b: Blocks, H: HouseMats): void {
  const count = 56, p: number[] = [], c: number[] = [], index: number[] = [], colour = new Color();
  const rings = [
    [0.21, 0.37, 0x3e3823], [0.5, 0.287, 0x51472b], [0.67, 0.217, 0x45311e],
    [0.83, 0.192, 0x563e2a], [0.98, 0.19, 0x715139], [0.982, 0.173, 0xb88b54],
    [0.96, 0.157, 0x825936], [0.846, 0.143, 0x4c3625], [0.838, 0.117, 0x725338],
    [0.831, 0.106, 0x4f3724], [0.826, 0.083, 0x805f3d], [0.819, 0.072, 0x513824], [0.815, 0.003, 0x332319],
  ];
  for (let j = 0; j < count; j++) {
    const a = j * Math.PI * 2 / count, x = Math.sin(a), z = Math.cos(a);
    const ridges = Math.sin(19 * a) * 0.5 + Math.cos(11 * a) * 0.28 + Math.sin(7 * a) * 0.22;
    const broken = 0.105 * Math.sin(a * 3) + 0.045 * Math.cos(a * 7) + 0.054 * ridges;
    rings.forEach(([y, radius, tint], k) => {
      const r = radius * (1 + 0.068 * ridges + Math.sin(5 * a + y) * (k < 2 ? 0.21 : 0.04));
      const top = y + (k < 3 || k > 6 ? 0 : broken * (k === 3 ? 0.52 : 1));
      p.push(x * r - 0.063 * y, top, z * r - 0.29 + 0.035 * y);
      colour.set(tint).multiplyScalar((0.93 + ridges * (k < 5 ? 0.51 : 0.13)) * (j % 17 === 6 ? 0.54 : 1));
      c.push(colour.r, colour.g, colour.b);
      if (!k) return;
      const i = j * rings.length + k, next = ((j + 1) % count) * rings.length + k;
      index.push(i - 1, next - 1, i, next - 1, next, i);
    });
  }
  const trunk = new Geometry();
  trunk.setAttribute('position', new Attribute(Float32Array.from(p), 3));
  trunk.setAttribute('color', new Attribute(Float32Array.from(c), 3));
  trunk.setAttribute('uv', new Attribute(new Float32Array(p.length / 3 * 2), 2));
  trunk.setIndex(index);
  trunk.computeVertexNormals();
  b.mesh(trunk, H.dressed);
  // Thin brackets grow in overlapping fans on the damp side of the bark.
  for (const [x, y, z, size] of [[-0.225, 0.7, -0.16, 0.105], [-0.252, 0.75, -0.22, 0.074], [-0.18, 0.8, -0.119, 0.062], [0.112, 0.66, -0.13, 0.089]]) {
    const cap = b.mesh(boulderGeo(207 + Math.round(y * 100), 1, 1), H.dressed, (u, v, w, into) =>
      into.set(v < 0 || Math.hypot(u, w) > 0.8 ? 0xd8b37a : 0x996138));
    cap.scale.set(size, size * 0.19, size * 0.82);
    cap.position.set(x, y, z);
  }
}

function dressed(b: Blocks, H: HouseMats): void {
  const rng = mulberry(803);
  b.mesh(mound(), H.dressed);
  stump(b, H);
  understory(b, H);
  // (the tree's roots, down over the mound and either side of its mouth)
  const roots: [number, number][][] = [
    [[-0.1, -0.74], [-0.34, -0.4], [-0.42, 0.02], [-0.33, 0.4], [-0.42, 0.78]],
    [[0.02, -0.74], [0.1, -0.34], [0.05, 0.08], [0.2, 0.42], [0.36, 0.74]],
    [[0.12, -0.72], [0.45, -0.44], [0.66, -0.02], [0.72, 0.38]],
  ];
  roots.forEach((way, k) => {
    const points: Vec3[] = [];
    for (let i = 0; i + 1 < way.length; i++) for (let s = 0; s < 3; s++) {
      const t = s / 3, x = way[i][0] + (way[i + 1][0] - way[i][0]) * t, z = way[i][1] + (way[i + 1][1] - way[i][1]) * t;
      points.push(new Vec3(x + (rng() - 0.5) * 0.04, topAt(x, z) + 0.012 - (i + t) * 0.004, z));
    }
    const [ex, ez] = way[way.length - 1];
    points.push(new Vec3(ex, topAt(ex, ez) - 0.03, ez));
    b.mesh(taperTube(points, (t) => (0.052 - k * 0.006) * (1 - t) ** 0.75 + 0.008, 44, 8), H.dressed, (x, y, z, into) => into.set(0x4a3626).multiplyScalar(0.7 + 0.6 * fbm(x * 40, y * 14, z * 14, 2)));
    // Fork each root at the surface and bury the tips before they reach the opening.
    for (const j of [4, 7, 9]) {
      if (!points[j]) continue;
      const start = points[j], fork = [start];
      for (let i = 1; i <= 5; i++) {
        const x = start.x + (k ? 1 : -1) * (i * 0.045 + 0.02 * rng()), z = start.z + 0.028 * i + 0.045 * Math.sin(i * 0.9);
        fork.push(new Vec3(x, topAt(x, z) + 0.012 - 0.007 * i, z));
      }
      b.mesh(taperTube(fork, t => 0.024 * (1 - t) + 0.002, 9, 5), H.dressed, 0x543721);
    }
  });
  // (grass on its back, longest at its foot; a few stones it dug out)
  const at: number[] = [], normal: number[] = [], colour: number[] = [], tone = new Color();
  for (let k = 0; k < 430; k++) {
    const a = rng() * 6.283, r = 0.18 + Math.sqrt(rng()) * 0.72, x = Math.sin(a) * r, z = -0.06 + Math.cos(a) * r * 0.9;
    if (z > 0.22 + rng() * 0.2 && Math.abs(x) < 0.55) continue;
    const y = topAt(x, z) - 0.01, high = 0.07 + rng() * 0.13 + r * 0.06, turn = rng() * 6.283, wide = 0.006 + rng() * 0.004, leans = 0.25 + rng() * 0.4, lx = Math.sin(a) * leans * high, lz = Math.cos(a) * leans * high;
    const cx = Math.cos(turn) * wide, cz = Math.sin(turn) * wide, tips: [number, number, number][] = [[x - cx, y, z - cz], [x + cx, y, z + cz], [x + lx, y + high, z + lz]];
    tone.set(rng() < 0.3 ? 0x8a8a44 : 0x4f7030).multiplyScalar(0.7 + rng() * 0.6);
    for (const order of [[0, 1, 2], [1, 0, 2]]) for (const i of order) {
      at.push(...tips[i]);
      normal.push(Math.sin(a) * 0.4, 0.9, Math.cos(a) * 0.4);
      const lit = i === 2 ? 1.25 : 0.6;
      colour.push(tone.r * lit, tone.g * lit, tone.b * lit);
    }
  }
  const blades = new Geometry();
  blades.setAttribute('position', new Attribute(Float32Array.from(at), 3));
  blades.setAttribute('normal', new Attribute(Float32Array.from(normal), 3));
  blades.setAttribute('uv', new Attribute(new Float32Array(at.length / 3 * 2), 2));
  blades.setAttribute('color', new Attribute(Float32Array.from(colour), 3));
  b.mesh(blades, H.dressed).castShadow = false;
  for (let k = 0; k < 9; k++) {
    const x = (rng() - 0.5) * 1.1, z = 0.75 + rng() * 0.75, size = 0.022 + rng() * 0.035;
    if (Math.abs(x) < 0.23) continue;
    const stone = b.mesh(tinted(boulderGeo(31 + k * 7, 1, 1), 0x8d8474), H.dressed);
    stone.position.set(x, topAt(x, z) + size * 0.3, z);
    stone.scale.set(size * 1.3, size, size);
    stone.castShadow = false;
  }
}

export function build(kit: PlaceKit): void {
  const node = new Node(), { x, z, faces } = BURROW;
  node.name = 'burrow';
  node.userData.mergeApart = true;
  node.position.set(x, landHeight(x, z), z);
  node.rotation.y = faces;
  kit.scene.add(node);
  dressed(new Blocks(node), kit.M.house);
  node.userData.solid = true;
  kit.obstacles.push({ x, z, r: ROUND, h: 0.56 });
  kit.obstacles.push({ x: x - Math.sin(faces) * 0.27, z: z - Math.cos(faces) * 0.27, r: 0.23, h: 1.03 });
}
