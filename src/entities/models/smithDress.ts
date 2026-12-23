// What the forge's smith wears and is made of below the neck (entities/models/smith.ts builds the rig, gives him his head
// and moves him): a slate linen shirt, its sleeves rolled high over his arms; the arms themselves, sculpted muscle by
// muscle; a long hide apron, burnt and sooted by the work, buckled on straps crossed at his back; a wide belt with his
// tongs and a small hammer hung from it; a leather guard on the shoulder the sparks come at, a long gauntlet on the hand
// that holds hot steel, a laced bracer on the one that swings; trousers bloused into capped boots.
import {
  CanvasTexture, CatmullRom3, DoubleSide, DynamicDrawUsage, floats, Geometry, LitMaterial, type Material, mergeGeometries, Mesh, type Node, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { createKit } from '../../core/materials';
import { cloth as clothMaps, leather as leatherMaps, oiled as oiledMaps, pbrMaterialMaps, wool as woolMaps } from '../../core/textures';
import { clamp, lerp, mulberry, smooth } from '../../util';
import { foot as bootFoot, sole as bootSole } from './boot';
import { cord, oval, rowsSurface } from './merchant';
import type { Joints } from './rig';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a bump: 1 at `at`, gone some `wide` either side */
const bump = (v: number, at: number, wide: number): number => Math.exp(-(((v - at) / wide) ** 2));
/** the angle from `at` to `a`, the short way round */
const turnTo = (a: number, at: number): number => Math.atan2(Math.sin(a - at), Math.cos(a - at));

export type Add = (geometry: Geometry, material: Material, on: Node, name: string, cast?: boolean) => Mesh;
export type SmithCloths = ReturnType<typeof smithCloths>;

/** What he's dressed in, his arms' skin the hands' (`skin`). */
export function smithCloths(kit: ReturnType<typeof createKit>, skin: LitMaterial) {
  const tex = (maps: ReturnType<typeof woolMaps>, bumps = 1, times = 1) => {
    const m = pbrMaterialMaps(maps, times, bumps);
    return { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: m.normalScale };
  };
  const hide = tex(oiledMaps(), 0.8, 4);
  return {
    shirt: kit.rim({ color: 0x474c4f, roughness: 1, ...tex(clothMaps(), 0.8), side: DoubleSide }, 0x8a929a, 0.18),
    apron: kit.std({ color: 0xffffff, roughness: 0.85, ...hide, map: burntHide(), side: DoubleSide }),
    strap: kit.std({ color: 0x3f2b1d, roughness: 0.74, ...tex(leatherMaps(), 0.45), side: DoubleSide }),
    thread: kit.std({ color: 0x8d7650, roughness: 0.95 }),
    brass: kit.std({ color: 0xa87c3c, metalness: 0.75, roughness: 0.42 }),
    steel: kit.std({ color: 0x4d5258, metalness: 0.7, roughness: 0.42 }),
    wood: kit.std({ color: 0x8a6238, roughness: 0.7 }),
    trousers: kit.std({ color: 0x51453a, roughness: 1, ...tex(woolMaps(), 1.2) }),
    boot: kit.std({ color: 0x33241a, roughness: 0.6, ...tex(leatherMaps(), 0.8, 2) }),
    sole: kit.std({ color: 0x15100c, roughness: 0.85 }),
    glove: kit.std({ color: 0x3a2f28, roughness: 0.92, ...tex(leatherMaps(), 1, 2), side: DoubleSide }),
    band: kit.std({ color: 0x8e3324, roughness: 1, ...tex(clothMaps(), 1), side: DoubleSide }),
    arm: kit.rim({ color: skin.color.clone().multiplyScalar(1.06), roughness: 0.56, map: workedSkin() }, 0xb87850, 0.24),
  };
}

/** a canvas painted by `paint`, its random numbers always the same */
function painted(w: number, h: number, seed: number, paint: (cx: CanvasRenderingContext2D, rnd: () => number) => void): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!, mulberry(seed));
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = 'repeat' as never;
  t.colorSpace = 'srgb' as never;
  t.anisotropy = 4;
  return t;
}
function spot(cx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, tall = 1): void {
  cx.fillStyle = fill;
  cx.beginPath();
  cx.ellipse(x, y, r, r * tall, 0, 0, 7);
  cx.fill();
}

/** the apron's height down its picture: its skirt the low share of it, the bib above */
const APRON = { skirt: 0.64, half: 0.27 };
/** The apron's hide, painted whole (its hem at the picture's foot, the bib's top at its head): soot rubbed into the lap and
 *  wiped off down the thighs, sparks burnt into it, the edges folded and sewn in two rows. */
const burntHide = (): CanvasTexture => painted(512, 1024, 71, (cx, rnd) => {
  cx.fillStyle = '#6f4a2e';
  cx.fillRect(0, 0, 512, 1024);
  for (let k = 0; k < 420; k++) spot(cx, rnd() * 512, rnd() * 1024, 8 + rnd() ** 2 * 60, rnd() < 0.55 ? `rgba(58,34,20,${0.03 + rnd() * 0.06})` : `rgba(196,146,96,${0.02 + rnd() * 0.05})`, 0.6 + rnd());
  // the soot: heaviest over the lap and under the bib, where he wipes his hands
  for (let k = 0; k < 300; k++) {
    const low = rnd() < 0.7, y = low ? 400 + rnd() * 260 : 60 + rnd() * 240;
    spot(cx, 256 + (rnd() + rnd() - 1) * 210, y, 14 + rnd() * 52, `rgba(20,15,13,${0.03 + rnd() * 0.055})`, 0.7 + rnd() * 1.4);
  }
  for (let k = 0; k < 44; k++) {
    const x = 90 + rnd() * 330, y = 380 + rnd() * 260;
    cx.strokeStyle = `rgba(16,12,11,${0.08 + rnd() * 0.12})`;
    cx.lineWidth = 7 + rnd() * 9;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.quadraticCurveTo(x + rnd() * 24 - 12, y + 40, x + rnd() * 40 - 20, y + 70 + rnd() * 90);
    cx.stroke();
  }
  // scratches, pale where the hide's cut
  for (let k = 0; k < 90; k++) {
    const x = rnd() * 512, y = rnd() * 1024, a = rnd() * 7, l = 6 + rnd() * 34;
    cx.strokeStyle = rnd() < 0.6 ? `rgba(214,170,120,${0.14 + rnd() * 0.22})` : `rgba(30,18,10,${0.2 + rnd() * 0.2})`;
    cx.lineWidth = 0.8 + rnd();
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    cx.stroke();
  }
  // burns: a brown ring round a black heart, the small ones by the dozen
  for (let k = 0; k < 150; k++) {
    const r = 1.2 + rnd() ** 5 * 9, x = rnd() * 512, y = 120 + rnd() * 860;
    spot(cx, x, y, r * 2.1, `rgba(44,22,10,${0.25 + rnd() * 0.2})`);
    spot(cx, x, y, r, 'rgba(12,8,6,0.85)');
  }
  // the edges, darker where they're folded over, and their stitches
  const edge = 20;
  cx.fillStyle = 'rgba(34,20,12,0.5)';
  for (const [x, y, w, h] of [[0, 0, 512, edge], [0, 1024 - edge, 512, edge], [0, 0, edge, 1024], [512 - edge, 0, edge, 1024]]) cx.fillRect(x, y, w, h);
  cx.strokeStyle = 'rgba(168,140,98,0.85)';
  cx.lineWidth = 2;
  cx.setLineDash([8, 6]);
  for (const d of [edge - 7, edge + 5]) cx.strokeRect(d, d, 512 - 2 * d, 1024 - 2 * d);
  cx.setLineDash([]);
});

/** His arms' skin over the hands' own colour (white leaves it): round the arm across, from the wrist (its foot) to the
 *  shoulder: dark hair down the forearm, soot worn into it, old burns healed pale. */
const workedSkin = (): CanvasTexture => painted(256, 512, 19, (cx, rnd) => {
  cx.fillStyle = '#ece6e2';
  cx.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 160; k++) spot(cx, rnd() * 256, rnd() * 512, 6 + rnd() * 26, rnd() < 0.5 ? `rgba(196,120,96,${0.03 + rnd() * 0.05})` : `rgba(120,84,66,${0.02 + rnd() * 0.05})`);
  // (the picture's head is the shoulder's end; the forearm is its lower half)
  for (let k = 0; k < 95; k++) {
    const low = rnd() < 0.8, y = low ? 300 + rnd() * 212 : 120 + rnd() * 160;
    spot(cx, rnd() * 256, y, 5 + rnd() * 22, `rgba(28,22,20,${0.04 + rnd() * 0.07})`, 0.5 + rnd() * 1.6);
  }
  for (let k = 0; k < 900; k++) {
    const x = rnd() * 256, y = 262 + rnd() * 235, l = 5 + rnd() * 9, over = Math.cos((x / 256) * Math.PI * 2 - Math.PI) * 0.5 + 0.5;
    if (rnd() > 0.25 + 0.75 * over) continue;
    cx.strokeStyle = `rgba(26,18,14,${0.2 + rnd() * 0.3})`;
    cx.lineWidth = 0.7;
    cx.beginPath();
    cx.moveTo(x, y);
    cx.quadraticCurveTo(x + 2, y + l * 0.5, x + 3 + rnd() * 3, y + l);
    cx.stroke();
  }
  for (let k = 0; k < 9; k++) {
    const x = rnd() * 256, y = 300 + rnd() * 180, r = 2 + rnd() * 4;
    spot(cx, x, y, r + 1.4, 'rgba(150,84,66,0.4)', 0.5);
    spot(cx, x, y, r, 'rgba(255,238,226,0.75)', 0.45);
  }
});

/** A limb's surface hanging down -y: rings at `ys` (bottom to top), each point where `at` puts angle `a` (0 ahead, +x a
 *  quarter turn on), its picture round it and from `v0` at its foot to `v1`. */
function limb(ys: readonly number[], round: number, at: (y: number, a: number) => [number, number, number], v0 = 0, v1 = 1): Geometry {
  const g = rowsSurface(ys.map((y) => Array.from({ length: round + 1 }, (_, i) => V(...at(y, (i / round) * Math.PI * 2)))));
  const uv = g.attributes.uv, low = ys[0], high = ys[ys.length - 1];
  for (let j = 0; j < ys.length; j++) for (let i = 0; i <= round; i++) uv.setXY(j * (round + 1) + i, i / round, lerp(v0, v1, (ys[j] - low) / (high - low)));
  sealed(g, ys.length, round + 1);
  return g;
}
/** A closed ring's seam smoothed: its first and last points share a normal. */
function sealed(g: Geometry, rows: number, n: number): void {
  const N = g.attributes.normal, v = V(0, 0, 0);
  for (let j = 0; j < rows; j++) {
    const a = j * n, b = a + n - 1;
    v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z);
    N.setXYZ(b, v.x, v.y, v.z);
  }
}
/** evenly spaced from `a` to `b`, `n` steps */
const steps = (a: number, b: number, n: number): number[] => Array.from({ length: n + 1 }, (_, k) => lerp(a, b, k / n));
/** a profile's value at `y`, through [y, value] points from the lowest */
function profile(points: readonly (readonly [number, number])[], y: number): number {
  let k = 1;
  while (k < points.length - 1 && y > points[k][0]) k++;
  const [y0, r0] = points[k - 1], [y1, r1] = points[k];
  return lerp(r0, r1, smooth(clamp((y - y0) / (y1 - y0), 0, 1)));
}

/** The upper arm (on its shoulder, `s` 1 his left): the biceps standing off its front, the triceps' long and outer heads
 *  behind, the brachialis between them at the side, closed under the elbow. */
function upperArm(s: number, long: number): Geometry {
  const girth: [number, number][] = [[-long - 0.052, 0.004], [-long - 0.046, 0.026], [-long - 0.03, 0.043], [-long, 0.051], [-0.25, 0.053], [-0.2, 0.0565], [-0.14, 0.06], [-0.05, 0.062]];
  return limb([-long - 0.052, -long - 0.05, -long - 0.044, ...steps(-long - 0.034, -0.05, 26)], 36, (y, a) => {
    const side = s * Math.sin(a), out = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    const biceps = 0.019 * bump(y, -0.185, 0.066) * bump(turnTo(a, out * 0.06), 0, 0.72);
    const long1 = 0.011 * bump(y, -0.15, 0.07) * bump(turnTo(a, Math.PI - out * 0.45), 0, 0.5);
    const outer = 0.012 * bump(y, -0.17, 0.055) * bump(turnTo(a, Math.PI + out * 0.45), 0, 0.42);
    const between = 0.005 * bump(y, -0.235, 0.04) * Math.max(0, side) ** 2;
    const groove = -0.0045 * bump(y, -0.2, 0.06) * (bump(turnTo(a, out * 0.98), 0, 0.16) + bump(turnTo(a, -out * 0.98), 0, 0.2));
    const point = 0.009 * bump(y, -long, 0.024) * bump(turnTo(a, Math.PI), 0, 0.5);
    const r = profile(girth, y) + (biceps + long1 + outer + between + groove + point) * clamp((y + long + 0.052) / 0.02, 0, 1);
    return [Math.sin(a) * r * 0.97, y, Math.cos(a) * r];
  }, 0.52, 1);
}

/** The forearm (on its elbow): the brachioradialis swelling over the elbow and down the thumb's side, the flexors' mass
 *  within, the extensors' ridge behind, two veins, then flat and wide and corded to the wrist. */
function foreArm(s: number, long: number): Geometry {
  const girth: [number, number][] = [[-long - 0.014, 0.024], [-long, 0.031], [-long * 0.82, 0.033], [-long * 0.6, 0.042], [-long * 0.36, 0.0525], [-0.03, 0.054], [0.012, 0.05], [0.036, 0.034], [0.048, 0.004]];
  return limb([...steps(-long - 0.014, 0.022, 30), 0.03, 0.037, 0.043, 0.047], 36, (y, a) => {
    const out = s > 0 ? Math.PI / 2 : -Math.PI / 2, t = clamp(-y / long, 0, 1);
    const thumb = 0.0125 * bump(y, -0.055, 0.062) * bump(turnTo(a, out * 0.55), 0, 0.5);
    const inner = 0.0095 * bump(y, -0.085, 0.06) * bump(turnTo(a, -out * 0.75), 0, 0.62);
    const back = 0.007 * bump(y, -0.09, 0.07) * bump(turnTo(a, Math.PI - out * 0.1), 0, 0.36);
    const split = -0.004 * bump(y, -0.1, 0.07) * (bump(turnTo(a, out * 1.35), 0, 0.14) + bump(turnTo(a, 0), 0, 0.15));
    const cords = 0.0026 * bump(t, 0.86, 0.15) * (bump(turnTo(a, 0.22), 0, 0.12) + bump(turnTo(a, -0.24), 0, 0.12));
    const vein = 0.0021 * bump(t, 0.52, 0.3) * (bump(turnTo(a, out * 0.32 + 0.32 * Math.sin(y * 34)), 0, 0.09) + bump(turnTo(a, out * 1.62 + 0.26 * Math.sin(y * 41 + 1)), 0, 0.09));
    const elbow = 0.008 * bump(y, 0.004, 0.024) * bump(turnTo(a, Math.PI), 0, 0.42);
    const r = profile(girth, y) + (thumb + inner + back + split + cords + vein + elbow) * clamp((0.048 - y) / 0.03, 0, 1);
    return [Math.sin(a) * r * lerp(1, 1.17, smooth(t)), y, Math.cos(a) * r * lerp(1, 0.8, smooth(t))];
  }, 0, 0.5);
}

/** A copy of what `keep` keeps of `g`'s faces, stood `lift` off it: a toe's cap over a boot. */
function shell(g: Geometry, keep: (x: number, y: number, z: number) => boolean, lift: number): Geometry {
  const src = g.index ? g.toNonIndexed() : g.clone(), p = src.attributes.position, n = src.attributes.normal, u = src.attributes.uv;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    if (![0, 1, 2].every((k) => keep(p.getX(i + k), p.getY(i + k), p.getZ(i + k)))) continue;
    for (const k of [i, i + 1, i + 2]) {
      pos.push(p.getX(k) + n.getX(k) * lift, p.getY(k) + n.getY(k) * lift, p.getZ(k) + n.getZ(k) * lift);
      nor.push(n.getX(k), n.getY(k), n.getZ(k));
      uv.push(u ? u.getX(k) : 0, u ? u.getY(k) : 0);
    }
  }
  const out = new Geometry();
  out.setAttribute('position', floats(pos, 3));
  out.setAttribute('normal', floats(nor, 3));
  out.setAttribute('uv', floats(uv, 2));
  return out;
}

/** Stitches along `pts`: short lengths of thread, a gap between each. */
function stitches(pts: Vec3[], gap = 0.0115, r = 0.0013): Geometry {
  const curve = new CatmullRom3(pts), n = Math.max(2, Math.round(curve.getLength() / gap)), out: Geometry[] = [];
  for (let k = 0; k < n; k++) {
    const a = curve.getPointAt(k / n), b = curve.getPointAt((k + 0.62) / n);
    out.push(shapes.tube(new CatmullRom3([a, b]), 1, r, 4, false));
  }
  return mergeGeometries(out);
}

/** A strap along `path`, `wide` and `thick`, lying the way `out` faces: its top, its two edges and its underside. */
function strapOf(path: CatmullRom3, n: number, wide: number, thick: number, out: (p: Vec3) => Vec3): Geometry {
  const rows: Vec3[][] = [];
  for (let k = 0; k <= n; k++) {
    const p = path.getPointAt(k / n), along = path.getTangentAt(k / n), up = out(p).normalize(), side = V(0, 0, 0).crossVectors(along, up).normalize();
    rows.push([[-1, 0], [-1, 0.7], [-0.86, 1], [0, 1.15], [0.86, 1], [1, 0.7], [1, 0]].map(([u, h]) => p.clone().addScaledVector(side, (u * wide) / 2).addScaledVector(up, h * thick)));
  }
  return rowsSurface(rows, 3);
}

/** A buckle's frame, `w` by `h`, facing +z: four bars and a tongue. */
function buckleOf(w: number, h: number, r = 0.0032): Geometry {
  const x = w / 2, y = h / 2, c = r * 1.6;
  return mergeGeometries([
    cord([V(-x + c, -y, 0), V(x - c, -y, 0), V(x, -y + c, 0), V(x, y - c, 0), V(x - c, y, 0), V(-x + c, y, 0), V(-x, y - c, 0), V(-x, -y + c, 0)], r, true, 32),
    cord([V(-x, 0, 0.001), V(0, 0, 0.004), V(x + r * 0.6, 0, 0.0025)], r * 0.75, false, 6),
  ]);
}

/** His clothes on the rig. Returns the apron's skirt, its columns and what's sewn on it. */
export function* dressSmith(j: Joints, add: Add, M: SmithCloths): Generator<void, { lap: Mesh; cols: number; sewn: Mesh[] }, undefined> {
  const body = torso(j, add, M);
  yield;
  const apron = wearApron(j, add, M, body);
  yield;
  wearBelt(j, add, M);
  yield;
  legs(j, add, M);
  yield;
  for (const [shoulder, elbow, s] of [[j.shoulderL, j.elbowL, 1], [j.shoulderR, j.elbowR, -1]] as const) {
    armOf(j, add, M, shoulder, elbow, s);
    yield;
  }
  return apron;
}

/** a ring of him: its height, half its width and depth, how deep its folds, how far his belly stands out of it */
type Row = readonly [number, number, number, number, number];
const N = 48;
function ring([y, w, d, fold, belly]: Row, seed: number, grow = 0): Vec3[] {
  return Array.from({ length: N + 1 }, (_, i) => {
    const a = (i / N) * Math.PI * 2, [x, z] = oval(a, w + grow, d + grow);
    const f = 1 + fold * (Math.sin(a * 7 + seed + y * 16) * 0.55 + Math.sin(a * 13 + seed * 2 - y * 23) * 0.45) * (0.65 + 0.35 * Math.cos(a));
    return V(x * f, y, z * f + belly * Math.max(0, Math.cos(a)) ** 2);
  });
}
/** rows between those given, so folds turn smoothly down him */
function finer(rows: readonly Row[], by: number): Row[] {
  const out: Row[] = [];
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < by; i++) out.push(rows[k].map((v, q) => lerp(v, rows[k + 1][q], i / by)) as unknown as Row);
  out.push(rows[rows.length - 1]);
  return out;
}

const CHEST: readonly Row[] = [
  [-0.12, 0.212, 0.176, 0.02, 0.034], [-0.02, 0.232, 0.178, 0.014, 0.03], [0.07, 0.247, 0.172, 0.01, 0.022], [0.14, 0.252, 0.162, 0.008, 0.012],
  [0.19, 0.246, 0.146, 0.006, 0.002], [0.222, 0.222, 0.128, 0.004, 0], [0.246, 0.178, 0.108, 0.002, 0], [0.266, 0.126, 0.094, 0, 0], [0.284, 0.092, 0.082, 0, 0],
];
const WAIST: readonly Row[] = [
  [-0.12, 0.184, 0.146, 0.02, 0.02], [-0.05, 0.208, 0.176, 0.024, 0.045], [0.04, 0.212, 0.18, 0.02, 0.05], [0.12, 0.212, 0.178, 0.016, 0.042], [0.2, 0.21, 0.172, 0.01, 0.035],
];
type OnChest = (x: number, y: number, lift: number, back?: boolean) => Vec3;

/** The shirt: broad over the chest, the muscles of his neck sloping it to the collar, open at the throat, gathered into
 *  the belt. Returns the places on its front (or back). */
function torso(j: Joints, add: Add, M: SmithCloths): OnChest {
  const chest = finer(CHEST, 2).map((r) => ring(r, 1.1));
  // (his chest's two halves and his shoulder blades under the cloth)
  for (const row of chest) for (const p of row) {
    p.z += 0.011 * bump(p.y, 0.13, 0.06) * (bump(p.x, 0.1, 0.06) + bump(p.x, -0.1, 0.06)) * Math.sign(p.z);
    p.y += 0.016 * bump(p.y, 0.255, 0.028) * bump(Math.abs(p.x), 0.115, 0.045);
  }
  add(rowsSurface(chest, 1.6), M.shirt, j.chest, 'shirt');
  add(rowsSurface(finer(WAIST, 2).map((r) => ring(r, 2.4)), 1.6), M.shirt, j.spine, 'shirt waist');
  // the collar, folded back and open at his throat
  const collar = [[0.262, 0.118, 0.1], [0.284, 0.1, 0.093], [0.304, 0.092, 0.088], [0.3, 0.1, 0.097], [0.276, 0.117, 0.11], [0.262, 0.126, 0.117]].map(([y, w, d]) =>
    Array.from({ length: 33 }, (_, i) => {
      const a = lerp(0.42, Math.PI * 2 - 0.42, i / 32), open = bump(Math.cos(a), 1, 0.5);
      return V(Math.sin(a) * w * (1 + 0.012 * Math.sin(a * 9)), y - 0.035 * open - 0.006 * Math.sin(a * 5), Math.cos(a) * d - 0.004 + 0.012 * open);
    }));
  add(rowsSurface(collar, 2), M.shirt, j.chest, 'collar');
  return (x, y, lift, back = false) => {
    const k = Math.max(1, CHEST.findIndex((r) => r[0] >= y)), lo = CHEST[k - 1], hi = CHEST[k], t = clamp((y - lo[0]) / (hi[0] - lo[0]), 0, 1);
    const w = lerp(lo[1], hi[1], t), d = lerp(lo[2], hi[2], t), a = Math.asin(clamp(Math.abs(x) / w, 0, 1) ** 1.2), [, z] = oval(a, w, d);
    const muscle = 0.011 * bump(y, 0.13, 0.06) * (bump(x, 0.1, 0.06) + bump(x, -0.1, 0.06));
    return V(x, y, back ? -z - lift - muscle : z + lerp(lo[4], hi[4], t) * Math.cos(a) ** 2 + lift + muscle);
  };
}

/** the apron's picture laid on a piece of it: across by `x`, up by `v` (0 its hem, 1 the bib's top) */
function apronUv(g: Geometry, half: (k: number) => number, cols: number, v: (k: number) => number): Geometry {
  const uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const k = Math.floor(i / cols);
    uv.setXY(i, 0.5 + p.getX(i) / (2 * half(k)), v(k));
  }
  return g;
}

/** The apron: a bib from collarbone to belt on buckled straps crossed at his back, its foot on his waist, and the skirt
 *  from the belt to his shins, the legs under it pushing it (legCloth.ts). */
function wearApron(j: Joints, add: Add, M: SmithCloths, onChest: OnChest): { lap: Mesh; cols: number; sewn: Mesh[] } {
  const across = 21, halfAt = (k: number): number => lerp(0.194, 0.128, smooth(k / 12)), topAt = 0.178;
  const bib = Array.from({ length: 13 }, (_, k) => {
    const y = lerp(-0.13, topAt, k / 12);
    return Array.from({ length: across }, (_, i) => onChest(halfAt(k) * ((2 * i) / (across - 1) - 1), y, 0.017 + 0.0025 * Math.cos(i * 1.3 + k * 0.8)));
  });
  add(apronUv(rowsSurface(bib), halfAt, across, (k) => lerp(0.76, 1, k / 12)), M.apron, j.chest, 'apron bib');
  // (its foot on his waist, down behind the belt, so nothing of the shirt shows between the bib and the skirt)
  const low = Array.from({ length: 7 }, (_, k) => {
    const y = lerp(-0.06, 0.17, k / 6);
    return Array.from({ length: across }, (_, i) => {
      const x = 0.194 * ((2 * i) / (across - 1) - 1), a = Math.asin(clamp(Math.abs(x) / 0.214, 0, 1) ** 1.2), [, z] = oval(a, 0.214, 0.181);
      return V(x, y, z + 0.046 * Math.cos(a) ** 2 + 0.015);
    });
  });
  add(apronUv(rowsSurface(low), () => 0.2, across, (k) => lerp(0.62, 0.79, k / 6)), M.apron, j.spine, 'apron waist');
  // the edges rolled over, the top's a finger thick
  add(mergeGeometries([cord(bib[12].map((p) => p.clone().add(V(0, 0.002, 0))), 0.0072, false, 40),
    ...[0, across - 1].map((i) => cord(bib.map((row) => row[i].clone()), 0.0052, false, 28))]), M.strap, j.chest, 'apron edge');
  // --- a pocket on the bib, a chisel and a stub of chalk in it ---
  const pocket = Array.from({ length: 6 }, (_, k) => Array.from({ length: 8 }, (_, i) => {
    const u = i / 7, t = k / 5, puff = 0.009 * Math.sin(Math.PI * u) * (0.35 + 0.65 * t);
    return onChest(lerp(-0.092, -0.004, u), lerp(0.02, 0.112, t) + (k === 0 ? 0.006 * (2 * u - 1) ** 4 : 0), 0.0215 + puff);
  }));
  add(rowsSurface(pocket, 3), M.strap, j.chest, 'bib pocket');
  const seam = (pts: Vec3[]): Vec3[] => pts.map((p) => p.clone().add(V(0, 0, 0.0016)));
  const inset = [...pocket.slice().reverse().map((r) => r[0].clone().lerp(r[1], 0.4)), ...pocket[0].slice(1, -1).map((p, i) => p.clone().lerp(pocket[1][i + 1], 0.35)), ...pocket.map((r) => r[7].clone().lerp(r[6], 0.4))];
  add(mergeGeometries([stitches(seam(inset)), stitches(seam(pocket[4]))]), M.thread, j.chest, 'bib stitching', false);
  const lip = onChest(-0.07, 0.112, 0.022);
  add(shapes.cylinder(0.0068, 0.0058, 0.05, 10).translate(-0.072, 0.128, lip.z), M.wood, j.chest, 'pocket chisel', false);
  add(shapes.cylinder(0.0082, 0.0082, 0.008, 10).translate(-0.072, 0.152, lip.z), M.brass, j.chest, 'chisel cap', false);
  add(shapes.box(0.009, 0.03, 0.009).rotateZ(0.2).translate(-0.036, 0.122, lip.z + 0.003), M.thread, j.chest, 'pocket chalk', false);
  // --- the straps ---
  const straps: Geometry[] = [], metal: Geometry[] = [], sewing: Geometry[] = [];
  for (const s of [-1, 1]) {
    const path = new CatmullRom3([
      onChest(s * 0.103, 0.118, 0.024), onChest(s * 0.108, 0.16, 0.029), onChest(s * 0.114, 0.2, 0.026), V(s * 0.12, 0.25, 0.108), V(s * 0.122, 0.288, 0.036), V(s * 0.118, 0.285, -0.05),
      V(s * 0.108, 0.236, -0.118), onChest(s * 0.07, 0.15, 0.01, true), onChest(0, 0.06, 0.011 + (s > 0 ? 0.006 : 0), true), onChest(-s * 0.09, -0.04, 0.01, true), onChest(-s * 0.15, -0.115, 0.01, true),
    ]);
    straps.push(strapOf(path, 44, 0.037, 0.0052, (p) => V(p.x * 0.25, Math.abs(p.z) < 0.1 ? 0.6 : 0.05, p.z)));
    const at = onChest(s * 0.109, 0.166, 0.038);
    metal.push(buckleOf(0.046, 0.034, 0.003).rotateX(-0.12).translate(at.x, at.y, at.z), shapes.sphere(1, 10, 6).scale(0.0075, 0.0075, 0.004).translate(s * 0.104, 0.127, onChest(s * 0.104, 0.127, 0.03).z));
    for (const u of [-1, 1]) sewing.push(stitches([0.045, 0.3, 0.62, 0.98].flatMap((t, i, all) => (i ? [lerp(all[i - 1], t, 0.5), t] : [t])).map((t) => {
      const p = path.getPointAt(t), along = path.getTangentAt(t), out = V(p.x * 0.25, Math.abs(p.z) < 0.1 ? 0.6 : 0.05, p.z).normalize();
      return p.addScaledVector(V(0, 0, 0).crossVectors(along, out).normalize(), u * 0.0135).addScaledVector(out, 0.0056);
    }), 0.016));
  }
  add(mergeGeometries(straps), M.strap, j.chest, 'apron straps');
  add(mergeGeometries(metal), M.brass, j.chest, 'apron buckles', false);
  add(mergeGeometries(sewing), M.thread, j.chest, 'strap stitching', false);
  // --- the skirt ---
  const rows = 22, cols = 23, half = (t: number): number => lerp(0.268, 0.207, t);
  const at = (t: number, i: number): Vec3 => {
    const u = (2 * i) / (cols - 1) - 1, corner = Math.max(0, Math.abs(u) - 0.8) / 0.2;
    const y = lerp(-0.69, 0.07, t) + 0.05 * corner ** 2 * (1 - t) ** 6, x = half(t) * u, w = lerp(0.282, 0.226, t), d = lerp(0.215, 0.19, t);
    const a = Math.asin(clamp(x / (w + 0.01), -1, 1)), [, z] = oval(a, w, d);
    return V(x, y + 0.006 * Math.sin(i * 1.1) * (1 - t), z + lerp(0.018, 0.042, t) * Math.cos(a) ** 2 + 0.02 + 0.011 * Math.sin(u * 8.5 + t * 3) * (1 - t) ** 1.3);
  };
  const lap = add(apronUv(rowsSurface(Array.from({ length: rows }, (_, k) => Array.from({ length: cols }, (_, i) => at(k / (rows - 1), i)))), (k) => half(k / (rows - 1)), cols, (k) => (APRON.skirt * k) / (rows - 1)), M.apron, j.hips, 'apron skirt');
  const sewn: Mesh[] = [];
  const last = cols - 1, edge = [...Array.from({ length: 14 }, (_, k) => at(1 - k / 14, 0)), ...Array.from({ length: last + 1 }, (_, i) => at(0, i)), ...Array.from({ length: 14 }, (_, k) => at((k + 1) / 14, last))];
  sewn.push(add(cord(edge, 0.0048, false, 110), M.strap, j.hips, 'apron hem'));
  // (a deep pocket on his right thigh, its flap down over it)
  const lift = (p: Vec3, by: number): Vec3 => p.add(V(0, 0, by));
  const bag = Array.from({ length: 7 }, (_, k) => Array.from({ length: 8 }, (_, i) => lift(at(lerp(0.44, 0.67, k / 6), lerp(4, 9.4, i / 7)), 0.004 + 0.012 * Math.sin((Math.PI * i) / 7) * Math.sin((Math.PI * (k + 0.6)) / 7.2))));
  const flap = Array.from({ length: 4 }, (_, k) => Array.from({ length: 8 }, (_, i) => lift(at(lerp(0.59, 0.69, k / 3) - (k === 0 ? 0.018 * Math.sin((Math.PI * i) / 7) : 0), lerp(3.8, 9.6, i / 7)), k === 3 ? 0.004 : 0.018)));
  sewn.push(add(mergeGeometries([rowsSurface(bag, 3), rowsSurface(flap, 3)]), M.strap, j.hips, 'apron pocket'));
  const line = [...bag.slice().reverse().map((r) => r[0].clone().lerp(r[1], 0.35)), ...bag[0].slice(1, -1).map((p, i) => p.clone().lerp(bag[1][i + 1], 0.35)), ...bag.map((r) => r[7].clone().lerp(r[6], 0.35))];
  sewn.push(add(mergeGeometries([stitches(line.map((p) => lift(p, 0.002))), stitches(flap[0].map((p, i) => lift(p.clone().lerp(flap[1][i], 0.2), 0.002)))]), M.thread, j.hips, 'pocket stitching', false));
  sewn.push(add(shapes.sphere(1, 10, 6).scale(0.008, 0.008, 0.0045).translate(...lift(at(0.592, 6.7), 0.021).toArray() as [number, number, number]), M.brass, j.hips, 'pocket stud', false));
  // (its points are written every frame the legs move: never merged into his body as it stood)
  for (const m of [lap, ...sewn]) {
    (m.geometry.attributes.position as { setUsage?: (u: number) => void }).setUsage?.(DynamicDrawUsage);
    (m.geometry.attributes.normal as { setUsage?: (u: number) => void }).setUsage?.(DynamicDrawUsage);
  }
  return { lap, cols, sewn };
}

/** The belt, wide and double sewn, a heavy buckle; a small hammer in a loop at his left hip, his tongs at the right. */
function wearBelt(j: Joints, add: Add, M: SmithCloths): void {
  const rows: Row[] = [[-0.056, 0.222, 0.194, 0, 0.05], [-0.053, 0.231, 0.203, 0, 0.053], [-0.02, 0.2335, 0.2055, 0, 0.056], [0.014, 0.231, 0.203, 0, 0.057], [0.018, 0.222, 0.194, 0, 0.057]];
  add(rowsSurface(rows.map((r) => ring(r, 0)), 3), M.strap, j.spine, 'belt');
  const thread = [-0.046, 0.007].map((y) => stitches(ring([y, 0.2335, 0.2055, 0, 0.055], 0), 0.014, 0.0012));
  add(mergeGeometries(thread), M.thread, j.spine, 'belt stitching', false);
  const front = 0.268;
  add(mergeGeometries([buckleOf(0.088, 0.078, 0.0056).translate(0, -0.019, front), ...[0.07, 0.09, 0.11].map((x) => shapes.sphere(1, 8, 6).scale(0.005, 0.005, 0.003).translate(-x, -0.019, front - 0.008 - x * 0.09))]), M.brass, j.spine, 'buckle', false);
  // the hammer
  const x = 0.243, z = 0.045;
  add(shapes.cylinder(0.0085, 0.0105, 0.24, 10).translate(x + 0.004, -0.1, z), M.wood, j.spine, 'belt hammer handle');
  add(mergeGeometries([shapes.cylinder(0.0165, 0.0165, 0.05, 12).rotateX(Math.PI / 2).translate(x + 0.004, 0.027, z + 0.026), shapes.cylinder(0.0195, 0.0195, 0.014, 12).rotateX(Math.PI / 2).translate(x + 0.004, 0.027, z + 0.055),
    shapes.cylinder(0.006, 0.0165, 0.04, 10).rotateX(-Math.PI / 2).translate(x + 0.004, 0.027, z - 0.018)]), M.steel, j.spine, 'belt hammer head');
  // the tongs, closed, hung by their jaws' rivet
  const tongs: Geometry[] = [shapes.cylinder(0.0085, 0.0085, 0.016, 10).rotateZ(Math.PI / 2).translate(-x - 0.012, -0.03, z)];
  for (const s of [-1, 1]) tongs.push(cord([V(-x - 0.012, 0.045, z + s * 0.004), V(-x - 0.012, 0.012, z + s * 0.012), V(-x - 0.012 + s * 0.002, -0.03, z), V(-x - 0.013 - s * 0.002, -0.08, z - s * 0.014), V(-x - 0.015, -0.2, z - s * 0.019), V(-x - 0.016, -0.33, z - s * 0.013)], 0.0058, false, 22));
  add(mergeGeometries(tongs), M.steel, j.spine, 'belt tongs');
  add(mergeGeometries([shapes.torus(0.029, 0.0065, 6, 14).scale(0.8, 1, 1).rotateY(Math.PI / 2).translate(x, -0.04, z), shapes.torus(0.031, 0.0065, 6, 14).scale(0.8, 1, 1).rotateY(Math.PI / 2).translate(-x - 0.008, -0.05, z)]), M.strap, j.spine, 'belt loops', false);
}

/** Trousers, full in the thigh and bloused over the boots' tops; the boots capped at the toe, strapped twice. */
function legs(j: Joints, add: Add, M: SmithCloths): void {
  add(rowsSurface([0, 1, 2, 3, 4].map((k) => ring([lerp(-0.12, 0.08, k / 4), lerp(0.226, 0.214, k / 4), 0.186, 0.014, 0.022], 5.1)), 1.4), M.trousers, j.hips, 'seat');
  const shin = j.P.shinL, thigh = j.P.thighL, foot = bootFoot().scale(1.12, 1.1, 1.07), cap = shell(foot, (_x, _y, z) => z > 0.105, 0.0028);
  for (const [t, k, a, s] of [[j.thighL, j.kneeL, j.ankleL, 1], [j.thighR, j.kneeR, j.ankleR, -1]] as const) {
    const crease = (y: number, ang: number): number => 1 + 0.03 * Math.sin(ang * 4 + s + y * 30) + 0.016 * Math.sin(ang * 9 - y * 44);
    add(limb(steps(-thigh - 0.03, 0.02, 12), 26, (y, ang) => {
      const r = lerp(0.105, 0.086, clamp(-y / thigh, 0, 1)) * (1 + (crease(y, ang) - 1) * 1.2);
      return [Math.sin(ang) * r, y, Math.cos(ang) * r];
    }, 0, 0.8), M.trousers, t, 'trouser thigh');
    add(limb(steps(-0.262, 0.05, 16), 28, (y, ang) => {
      const blouse = 0.013 * bump(y, -0.215, 0.032), knee = 0.004 * bump(y, 0, 0.05) * Math.max(0, Math.cos(ang)), foot2 = clamp((y + 0.262) / 0.03, 0, 1);
      const r = (lerp(0.078, 0.084, clamp((y + 0.26) / 0.3, 0, 1)) + blouse + knee) * crease(y * 1.5, ang) * lerp(0.85, 1, smooth(foot2));
      return [Math.sin(ang) * r, y, Math.cos(ang) * r];
    }, 0, 0.6), M.trousers, k, 'trouser shin');
    add(limb([...steps(-shin - 0.03, -0.235, 12), -0.228, -0.224, -0.23], 26, (y, ang) => {
      const r = profile([[-shin - 0.03, 0.054], [-shin + 0.02, 0.062], [-0.32, 0.068], [-0.26, 0.077], [-0.224, 0.08]], y) * (1 + 0.02 * Math.sin(ang * 3 + y * 60) * bump(y, -shin + 0.05, 0.05));
      return [Math.sin(ang) * r, y, Math.cos(ang) * r * 1.03];
    }, 0, 0.7), M.boot, k, 'boot shaft');
    const straps: Geometry[] = [], buckles: Geometry[] = [];
    for (const [y, r] of [[-0.262, 0.0785], [-0.345, 0.0685]] as const) {
      straps.push(rowsSurface([[-0.013, 0], [-0.0115, 0.0045], [0.0115, 0.0045], [0.013, 0]].map(([dy, lift]) => Array.from({ length: 25 }, (_, i) => V(Math.sin((i / 24) * Math.PI * 2) * (r + lift), y + dy, Math.cos((i / 24) * Math.PI * 2) * (r + lift) * 1.03))), 3));
      buckles.push(buckleOf(0.03, 0.032, 0.0028).translate(0, 0, r + 0.007).rotateY(s * 1.1).translate(0, y, 0));
    }
    add(mergeGeometries(straps), M.strap, k, 'boot straps', false);
    add(mergeGeometries(buckles), M.brass, k, 'boot buckles', false);
    add(foot.clone(), M.boot, a, 'boot foot');
    add(cap.clone(), M.strap, a, 'boot toe cap', false);
    add(bootSole(-0.008, 0, 1, 0.026).scale(1.12, 1, 1.07), M.sole, a, 'boot sole');
  }
}

/** One arm: the sleeve over the shoulder rolled up in a thick cuff, the arm bare below it; on his left the shoulder's
 *  guard and the gauntlet, on his right the bracer. */
function armOf(j: Joints, add: Add, M: SmithCloths, shoulder: Node, elbow: Node, s: number): void {
  const long = j.P.foreL, out = s > 0 ? Math.PI / 2 : -Math.PI / 2;
  add(limb([-0.15, -0.14, -0.128, ...steps(-0.114, 0.03, 13), 0.044, 0.056, 0.066, 0.072, 0.0745], 32, (y, a) => {
    // (the deltoid's cap under the cloth, its folds pulled down to the cuff from the shoulder's seam)
    const r = profile([[-0.15, 0.071], [-0.1, 0.08], [-0.04, 0.0855], [0.01, 0.083], [0.044, 0.064], [0.066, 0.034], [0.0745, 0.001]], y);
    const cap = 0.008 * bump(y, -0.03, 0.05) * bump(turnTo(a, out), 0, 0.9), low = clamp(-y / 0.1, 0, 1) * clamp((y + 0.16) / 0.02, 0, 1);
    const fold = 0.0052 * low * (Math.sin(a * 5 + y * 42 * s + s) + 0.6 * Math.sin(a * 11 - y * 55));
    return [Math.sin(a) * (r + cap + fold), y, Math.cos(a) * (r + cap + fold)];
  }), M.shirt, shoulder, 'sleeve');
  // the cuff: three turns of the sleeve, creased round it, not quite level
  const turns: readonly (readonly [number, number])[] = [[-0.138, 0.066], [-0.1475, 0.073], [-0.151, 0.079], [-0.148, 0.0835], [-0.139, 0.0852], [-0.1325, 0.0825], [-0.1295, 0.0865], [-0.121, 0.0885], [-0.113, 0.0865], [-0.1095, 0.0845], [-0.1055, 0.087], [-0.098, 0.0865], [-0.092, 0.08]];
  add(rowsSurface(turns.map(([y, r], k) => Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2, q = r + 0.0018 * Math.sin(a * 6 + k * 0.9 + s) + 0.0014 * Math.sin(a * 13 + k * 1.7);
    return V(Math.sin(a) * q, y + 0.007 * Math.sin(a + 0.6) + 0.0025 * Math.sin(a * 4 + k), Math.cos(a) * q);
  })), 4), M.shirt, shoulder, 'sleeve cuff');
  add(upperArm(s, j.P.upperL), M.arm, shoulder, 'upper arm');
  add(foreArm(s, long), M.arm, elbow, 'forearm');
  const wrist = -long;
  if (s < 0) {
    // --- the bracer: a stiff wrap, laced up its inside ---
    const at = (y: number, a: number, lift: number): Vec3 => {
      const t = clamp(-y / long, 0, 1), r = profile([[wrist, 0.0385], [wrist * 0.8, 0.0415], [wrist * 0.6, 0.0505], [wrist * 0.42, 0.0625]], y) + lift;
      return V(Math.sin(a) * r * lerp(1, 1.17, smooth(t)), y, Math.cos(a) * r * lerp(1, 0.84, smooth(t)));
    };
    const ys = steps(wrist + 0.018, wrist * 0.43, 10), gap = 0.2, from = -out;
    const wrap = [...ys.map((y) => [y, 0.0035] as const)].map(([y, lift]) => Array.from({ length: 27 }, (_, i) => at(y, from + gap + ((Math.PI * 2 - 2 * gap) * i) / 26, lift)));
    add(rowsSurface(wrap, 3), M.strap, elbow, 'bracer');
    const rim = (y: number): Geometry => cord(Array.from({ length: 20 }, (_, i) => at(y, from + gap + ((Math.PI * 2 - 2 * gap) * i) / 19, 0.004)), 0.0036, false, 40);
    add(mergeGeometries([rim(ys[0]), rim(ys[10]), ...[wrist * 0.86, wrist * 0.55].map((y) => rowsSurface([[-0.01, 0.0035], [-0.008, 0.0075], [0.008, 0.0075], [0.01, 0.0035]].map(([dy, lift]) => Array.from({ length: 27 }, (_, i) => at(y + dy, from + gap + ((Math.PI * 2 - 2 * gap) * i) / 26, lift))), 3))]), M.glove, elbow, 'bracer binding', false);
    const lace: Geometry[] = [], studs: Geometry[] = [];
    for (let k = 0; k < 6; k++) {
      const y0 = lerp(ys[0], ys[10], (k + 0.4) / 6.4), y1 = lerp(ys[0], ys[10], (k + 1.3) / 6.4);
      for (const q of [-1, 1]) lace.push(cord([at(y0, from + q * (gap + 0.08), 0.006), at((y0 + y1) / 2, from, 0.009), at(y1, from - q * (gap + 0.08), 0.006)], 0.0017, false, 6));
    }
    for (const y of [wrist * 0.86, wrist * 0.55]) for (const q of [-0.9, 0, 0.9]) studs.push(shapes.sphere(0.0048, 8, 6).translate(...at(y, from + Math.PI + q, 0.0085).toArray() as [number, number, number]));
    add(mergeGeometries(lace), M.thread, elbow, 'bracer lacing', false);
    add(mergeGeometries(studs), M.steel, elbow, 'bracer studs', false);
    return;
  }
  // --- the gauntlet's cuff: thick hide, flared nearly to his elbow, bound at its rim and strapped at the wrist ---
  const wide = (y: number): number => profile([[wrist + 0.006, 0.047], [wrist * 0.86, 0.049], [wrist * 0.6, 0.066], [wrist * 0.34, 0.086]], y);
  const cuffAt = (y: number, a: number, lift = 0): Vec3 => {
    const r = wide(y) * (1 + 0.03 * Math.sin(a * 3 + 1 + y * 20)) + lift;
    return V(Math.sin(a) * r * 1.05, y + 0.012 * clamp((y - wrist) / 0.16, 0, 1) * Math.cos(a - out), Math.cos(a) * r * 0.96);
  };
  const turn = (y: number, lift: number): Vec3[] => Array.from({ length: 31 }, (_, i) => cuffAt(y, (i / 30) * Math.PI * 2, lift));
  add(rowsSurface([...steps(wrist + 0.006, wrist * 0.34, 9).map((y) => turn(y, 0)), turn(wrist * 0.335, -0.0045), turn(wrist * 0.4, -0.007), turn(wrist * 0.5, -0.009)], 3), M.glove, elbow, 'gauntlet cuff');
  add(mergeGeometries([cord(turn(wrist * 0.345, -0.001), 0.0062, true, 48), rowsSurface([[-0.012, 0], [-0.01, 0.006], [0.01, 0.006], [0.012, 0]].map(([dy, lift]) => turn(wrist * 0.86 + dy, lift)), 3),
    cord(steps(wrist * 0.84, wrist * 0.35, 6).map((y) => cuffAt(y, out, 0.001)), 0.0036, false, 14)]), M.strap, elbow, 'gauntlet binding');
  add(mergeGeometries([stitches(turn(wrist * 0.42, 0.0012), 0.014, 0.0015), ...[-0.12, 0.12].map((q) => stitches(steps(wrist * 0.8, wrist * 0.42, 5).map((y) => cuffAt(y, out + q, 0.0012)), 0.014, 0.0015))]), M.thread, elbow, 'gauntlet stitching', false);
  add(buckleOf(0.028, 0.03, 0.003).rotateY(Math.PI - out * 0.6).translate(...cuffAt(wrist * 0.86, Math.PI - out * 0.6, 0.008).toArray() as [number, number, number]), M.brass, elbow, 'gauntlet buckle', false);
  // --- the shoulder's guard: three lames of thick hide over the arm's cap, riveted, each under the one above ---
  const lames: Geometry[] = [], rims: Geometry[] = [], rivets: Geometry[] = [];
  const over = (phi: number, psi: number, r: number): Vec3 => V(s * Math.sin(phi) * Math.cos(psi) * r * 1.04, Math.cos(phi) * r * 0.84, Math.sin(phi) * Math.sin(psi) * r * 1.02);
  for (let k = 0; k < 3; k++) {
    const p0 = 0.2 + k * 0.44, p1 = p0 + 0.58, r = 0.0985 - k * 0.0008, w = 1.18 - k * 0.1;
    const row = (phi: number, lift: number): Vec3[] => Array.from({ length: 21 }, (_, i) => over(phi - 0.12 * Math.abs(i / 10 - 1) ** 3 * (k + 1) * 0.6, w * (i / 10 - 1) * -s, r + lift));
    lames.push(rowsSurface([row(p1, 0.0065), ...steps(p1, p0, 6).map((phi) => row(phi, 0.0065 * ((phi - p0) / (p1 - p0)) + 0.004 * Math.sin(((phi - p0) / (p1 - p0)) * Math.PI)))], 3));
    rims.push(cord(row(p1, 0.006), 0.0042, false, 36));
    for (const u of [-0.86, 0, 0.86]) rivets.push(shapes.sphere(0.0055, 8, 6).translate(...over(p0 + 0.2, w * u, r + 0.0075).toArray() as [number, number, number]));
  }
  add(mergeGeometries(lames), M.strap, shoulder, 'shoulder guard');
  add(mergeGeometries(rims), M.glove, shoulder, 'shoulder guard rims');
  add(mergeGeometries(rivets), M.brass, shoulder, 'shoulder guard rivets', false);
}
