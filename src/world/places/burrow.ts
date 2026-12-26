// The rabbit's burrow in the little wood (`BURROW`, data/villageAnimals.ts): a mound of dug earth against a tree's foot,
// grassed over behind, its mouth worn round and dark under the tree's roots, the soil it threw out trodden flat before it.
import { Attribute, Box3, Color, Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import { taperTube } from '../../entities/models/shapes';
import { surfaceNets } from '../../entities/models/surfaceNets';
import { BURROW } from '../../data/villageAnimals';
import { mulberry } from '../../util';
import { fbm } from '../decorCarve';
import { Blocks, tinted, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { boulderGeo } from '../rockGeo';
import { landHeight } from '../villageLand';

/** its mouth: how high its middle is, half its width and its height, how far in it goes (m from the mound's middle), and its trodden floor */
const MOUTH = { y: 0.145, wide: 0.165, high: 0.175, from: -0.28, floor: 0.014 };
/** how far from its middle no body walks: the mound's shoulders, its mouth's lip left out (m) */
const ROUND = 0.6;

const soft = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
const egg = (x: number, y: number, z: number, rx: number, ry: number, rz: number): number => (Math.hypot(x / rx, y / ry, z / rz) - 1) * Math.min(rx, ry, rz);
/** How far into the mouth's hollow (x, y, z) is, negative within: a round passage in, flaring at its lip. */
function hollow(x: number, y: number, z: number): number {
  const flares = 1 + Math.max(0, z - 0.5) * 0.7, in01 = Math.max(0, MOUTH.from - z), dy = (y - MOUTH.y) / (MOUTH.high * flares);
  return Math.max((Math.hypot(x / (MOUTH.wide * flares), dy, in01 / 0.16) - 1) * MOUTH.wide, MOUTH.floor - y);
}
function ground(x: number, y: number, z: number): number {
  const lumps = (fbm(x * 3.1 + 7, y * 3.1, z * 3.1, 3) - 0.5) * 0.13 + (fbm(x * 13, y * 13 + 3, z * 13, 2) - 0.5) * 0.035;
  const mound = egg(x, y + 0.1, z - 0.06, 0.82, 0.68, 0.78), spoil = egg(x + 0.05, y + 0.05, z - 1, 0.62, 0.115, 0.55);
  // (the lip over its mouth, proud of the mound)
  const lip = Math.hypot(Math.hypot(x / 0.22, (y - MOUTH.y) / 0.235) * 0.23 - 0.23, z - 0.64) - (y > 0.1 ? 0.062 : 0.03);
  return Math.max(soft(soft(mound, spoil, 0.16), lip, 0.1) - lumps, -hollow(x, y, z) - lumps * 0.25);
}

/** The mound as one skin: bare earth at its mouth, grass and moss over its back, black in its passage. */
function mound(): Geometry {
  const net = surfaceNets(ground, new Box3(new Vec3(-1.05, -0.06, -0.95), new Vec3(1.05, 0.75, 1.7)), 0.046), n = net.positions.length / 3;
  const g = new Geometry(), colours = new Float32Array(n * 3), uv = new Float32Array(n * 2), tone = new Color(), moss = new Color(0x4b5a2a), dug = new Color(0x6b4a30), dry = new Color(0x8a6646);
  for (let k = 0; k < n; k++) {
    const x = net.positions[k * 3], y = net.positions[k * 3 + 1], z = net.positions[k * 3 + 2], up = net.normals[k * 3 + 1];
    const within = hollow(x, y, z) < 0.03 ? Math.min(1, Math.max(0, (0.72 - z) / 0.42)) : 0, bare = Math.min(1, Math.max(0, (z - 0.12) * 2.6 + (fbm(x * 6, y * 6, z * 6, 2) - 0.5) * 1.6));
    tone.copy(dug).lerp(dry, fbm(x * 9 + 2, y * 9, z * 9, 3)).lerp(moss, (1 - bare) * Math.max(0, Math.min(1, up * 1.6 + 0.15)) * (0.65 + 0.35 * fbm(x * 15, y * 15, z * 15, 2)));
    tone.multiplyScalar((0.75 + 0.5 * fbm(x * 30, y * 30, z * 30, 2)) * (1 - within) ** 2);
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

function dressed(b: Blocks, H: HouseMats): void {
  const rng = mulberry(803);
  b.mesh(mound(), H.dressed);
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
    if (Math.abs(x) < 0.17) continue;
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
  kit.obstacles.push({ x, z, r: ROUND, h: 0.5 });
}
