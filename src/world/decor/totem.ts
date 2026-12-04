// The Thornwood Totem (data/decor.ts; an artifact): a post carved by the forest's folk from black thornwood, its faces
// cut deep into the trunk itself as a carver with an adze and a gouge would: a squat tusked face at its foot (a heavy
// brow over hollow eyes, a broad snout, a wide mouth, tusks of bone curling up from it), a long gaping face over it
// (slanting brows, slit eyes, a long nose, its mouth a deep O ringed by its lips) and an owl at the top (great ringed
// eyes of amber, a hooked beak, its breast cut in scallops, its wings down the post's sides, ear tufts over its head);
// a notched ring between each, spirals cut round its back, its grain running up it, split here and there. Hooked thorns
// grow out of its sides, two twisted vines climb it with leaves on them, and it rises from a knot of its own roots in a
// mound of mossy earth.
// (a stack of cylinders with boxes and dots for faces read as no carving at all, from Kenneth's review of #1076: "carved
// faces with deep relief, wood grain, real thorns and twisted vines, on a root base")
import { LitMaterial, type Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { blend, fbm, painted, ramp, shaped, type Rgb } from '../decorCarve';
import { fineMats, part, swept } from '../decorKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the post: its radius, where its carving starts and ends, its top (m); the mound's radius and height */
const POST = { r: 0.032, from: 0.03, to: 0.262, top: 0.275 };
const MOUND = { r: 0.068, high: 0.018 };
/** sides round the post and rows up its carving (each some 2 mm: fine enough for a gouge's cut) */
const SIDES = 72;
const ROWS = 100;
/** the faces' middles up the post, the rings between them */
const FACE = { tusked: 0.072, gaping: 0.15, owl: 0.228 };
const RINGS = [0.112, 0.19] as const;

const WOOD: Rgb = [0.05, 0.028, 0.018];
const WOOD_LIGHT: Rgb = [0.11, 0.065, 0.04];
const WOOD_DEEP: Rgb = [0.016, 0.009, 0.006];
const MOSS: Rgb = [0.06, 0.09, 0.025];

/** a soft bump `su` wide and `sv` tall at (du, dv) from its middle */
const bump = (du: number, dv: number, su: number, sv: number): number => Math.exp(-((du / su) ** 2 + (dv / sv) ** 2));

/** How far the carving stands out (+) or is cut in (-) at angle `a` round the post (0 its front) and height `y` (m). */
function relief(a: number, y: number): number {
  if (y < POST.from || y > POST.to) return 0;
  const u = a * POST.r;
  const front = Math.abs(a) < 1.4 ? 1 : 0;
  let h = 0;
  if (front) {
    // (the tusked face)
    const t = y - FACE.tusked;
    h += 0.005 * bump(u, t - 0.016, 0.02, 0.0042);
    for (const s of [-1, 1]) {
      h -= 0.0062 * bump(u - s * 0.011, t - 0.008, 0.0056, 0.0046);
      h += 0.0032 * bump(u - s * 0.018, t - 0.004, 0.006, 0.008);
      h -= 0.004 * bump(u - s * 0.0046, t + 0.006, 0.0022, 0.002);
    }
    h += 0.0082 * bump(u, t + 0.002, 0.0115, 0.0082);
    h -= 0.0075 * bump(u, t + 0.02, 0.0165, 0.0036);
    // (the gaping face)
    const m = y - FACE.gaping;
    for (const s of [-1, 1]) {
      h += 0.0042 * bump(u - s * 0.011, m - 0.018 - 0.28 * (Math.abs(u) - 0.011), 0.0085, 0.0028);
      h -= 0.0062 * bump(u - s * 0.011, m - 0.01, 0.0062, 0.0021);
    }
    h += 0.0072 * bump(u, m + 0.003, 0.0046, 0.012);
    const o = Math.hypot(u / 0.0066, (m + 0.024) / 0.0078);
    h -= 0.012 * Math.exp(-(o ** 2));
    h += 0.0034 * Math.exp(-(((o - 1.3) / 0.28) ** 2));
    // (the owl: ringed eyes, its beak, scallops on its breast)
    const w = y - FACE.owl;
    for (const s of [-1, 1]) {
      const d = Math.hypot(u - s * 0.0135, w - 0.006);
      h += 0.0042 * Math.exp(-(((d - 0.0108) / 0.0026) ** 2));
      h -= 0.0052 * Math.exp(-((d / 0.0072) ** 2));
    }
    h += 0.0072 * bump(u, w + 0.004, 0.0036, 0.0072);
    if (w < -0.012 && w > -0.03) {
      const scallop = Math.sin((y + Math.abs(u) * 0.55) * 900) * Math.sin(u * 420);
      h += 0.0009 * ramp(0, 1, scallop) * bump(u, w + 0.021, 0.02, 0.012);
    }
  }
  // (the owl's wings down the post's sides, each feathered)
  const side = (Math.abs(a) - Math.PI / 2) * POST.r;
  const wing = bump(side, y - FACE.owl + 0.012, 0.012, 0.022);
  h += wing * (0.004 + 0.0012 * Math.sin((y - FACE.owl) * 700 + side * 300));
  // (the notched rings between the faces)
  for (const ring of RINGS) {
    const notch = 0.65 + 0.35 * Math.sign(Math.sin(a * 9 + (y - ring) * 1200));
    h += 0.0036 * Math.exp(-(((y - ring) / (0.0026 * notch)) ** 2));
  }
  // (spirals cut round its back)
  if (Math.cos(a) < -0.2) {
    const back = ramp(-0.2, -0.6, Math.cos(a));
    h -= 0.0016 * back * Math.max(0, Math.sin(y * 260 + a * 3)) ** 6;
  }
  // (its grain running up it, and splits where it dried)
  h -= 0.00035 * fbm(a * 9, y * 22, 0.5);
  for (const [at, y0, y1] of [[2.3, 0.04, 0.11], [-2.6, 0.12, 0.2], [1.25, 0.2, 0.25]] as const) {
    if (y > y0 && y < y1) h -= 0.0022 * Math.exp(-((((a - at) * POST.r) / 0.0007) ** 2)) * Math.sin(((y - y0) / (y1 - y0)) * Math.PI);
  }
  return h;
}

/** The post's colour at angle `a`, height `y`: its grain, darker in every cut, worn lighter on what stands out, moss in
 *  the low hollows. */
function woodAt(a: number, y: number): Rgb {
  const h = relief(a, y);
  const grain = fbm(a * 14, y * 40, 2.1) * 0.6 + fbm(a * 60, y * 6, 7.3) * 0.4;
  let c = blend(WOOD, WOOD_LIGHT, ramp(0.35, 0.75, grain) * 0.6);
  c = blend(c, WOOD_LIGHT, ramp(0.002, 0.006, h) * 0.55);
  c = blend(c, WOOD_DEEP, ramp(-0.0008, -0.006, h));
  if (y < 0.1 && h < -0.002) c = blend(c, MOSS, ramp(0.45, 0.7, fbm(a * 5, y * 60, 9)) * 0.8);
  return c;
}

/** The post: turned plain, flared into its roots at its foot and rounded over at its top, then carved. */
function post(): ReturnType<typeof painted> {
  const r = POST.r;
  const rows: [number, number][] = [[0, 0.006], [r * 1.4, 0.006], [r * 1.24, 0.014], [r * 1.08, 0.022]];
  for (let k = 0; k <= ROWS; k++) rows.push([r, POST.from + ((POST.to - POST.from) * k) / ROWS]);
  rows.push([r * 0.97, 0.266], [r * 0.84, 0.271], [r * 0.5, 0.2745], [0, POST.top]);
  const geo = shaped(shapes.lathe(rows.map(([x, y]) => new Vec2(x, y)), SIDES), (at) => {
    const d = Math.hypot(at.x, at.z);
    if (d < 1e-6) return;
    const k = (d + relief(Math.atan2(at.x, at.z), at.y)) / d;
    at.x *= k;
    at.z *= k;
  });
  return painted(geo, (at) => woodAt(Math.atan2(at.x, at.z), at.y));
}

/** A thorn: a cone curving to a hook, dark at its foot and pale at its point, in its own frame along +y. */
function thornGeometry(long: number): ReturnType<typeof painted> {
  const geo = shaped(shapes.cone(long * 0.17, long, 8, 4).translate(0, long / 2, 0), (at) => {
    at.z += (at.y / long) ** 2 * long * 0.28;
  });
  return painted(geo, (at) => blend([0.06, 0.025, 0.015], [0.46, 0.38, 0.26], ramp(0.2, 1, at.y / long)));
}

/** A rod of the thornwood (a root): swept through `points`, painted as the post's grain. */
function woodRod(g: Node, points: readonly P3[], radii: readonly number[], mat: LitMaterial): void {
  const rod = new Node();
  swept(rod, points, radii, mat, 8);
  for (const child of [...rod.children]) {
    const mesh = child as Mesh;
    mesh.geometry = painted(mesh.geometry, (at) =>
      blend(WOOD, WOOD_LIGHT, ramp(0.3, 0.8, fbm(at.x * 400, at.y * 90, at.z * 400)) * 0.5));
    g.add(mesh);
  }
}

/** The mound: a low lump of dark earth, moss over much of it, the roots going into it. */
function mound(): ReturnType<typeof painted> {
  const geo = shaped(shapes.icosahedron(1, 6), (at) => {
    const lump = 0.85 + 0.3 * fbm(at.x * 3 + 4, at.y * 3, at.z * 3);
    at.set(at.x * MOUND.r * lump, Math.max(0, at.y) * MOUND.high * lump, at.z * MOUND.r * lump);
  });
  return painted(geo, (at) => {
    const moss = ramp(0.42, 0.6, fbm(at.x * 60, at.y * 60, at.z * 60)) * ramp(0.002, 0.008, at.y);
    return blend([0.035, 0.024, 0.015], MOSS, moss);
  });
}

/** A vine climbing the post: two strands twisted round each other along a path winding up its side `s` (-1 or 1). */
function vine(g: Node, s: number, vineMat: LitMaterial, leafMat: LitMaterial, rng: () => number): void {
  const n = 40;
  const centre = (t: number): Vec3 => {
    const a = s * (1.75 + 0.62 * Math.sin(t * 5.2 + s));
    const y = 0.022 + t * 0.215;
    const r = POST.r + 0.0045 + Math.max(0, relief(a, y));
    return new Vec3(Math.sin(a) * r, y, Math.cos(a) * r);
  };
  for (const phase of [0, Math.PI]) {
    const points: Vec3[] = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, c = centre(t);
      const out = new Vec3(c.x, 0, c.z).normalize();
      const turn = t * 34 + phase;
      points.push(c.addScaledVector(out, Math.cos(turn) * 0.0017).add(new Vec3(0, Math.sin(turn) * 0.0017, 0)));
    }
    part(g, shapes.tube(new shapes.CatmullRom3(points), 90, 0.0012, 5), vineMat);
  }
  // (leaves along it, each on its own side of the vine, tipped out from the post)
  for (let k = 0; k < 9; k++) {
    const t = 0.08 + k * 0.105, c = centre(t);
    const out = new Vec3(c.x, 0, c.z).normalize();
    const leaf = new Node();
    leaf.position.copy(c).addScaledVector(out, 0.004);
    leaf.lookAt(leaf.position.clone().add(out).add(new Vec3(0, 0.6 + rng() * 0.4, 0)));
    leaf.rotateZ(rng() * Math.PI);
    g.add(leaf);
    part(leaf, shapes.sphere(1, 8, 5).scale(0.0042, 0.0072, 0.0009), leafMat, [0, 0.004, 0]);
  }
}

let own: { amber: LitMaterial; vine: LitMaterial } | null = null;
/** its own: the owl's eyes a polished dark amber (the gems' amber glowed as lamps), the vines' green-brown bark */
const ownMats = (): { amber: LitMaterial; vine: LitMaterial } => (own ??= {
  amber: new LitMaterial({ color: 0xa85c12, roughness: 0.14, metalness: 0.1, envMapIntensity: 1.4, emissive: 0x2a0e02 }),
  vine: new LitMaterial({ color: 0x2c3416, roughness: 0.85 }),
});

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const rng = mulberry(71);
  part(g, mound(), F.paintedMatte);
  part(g, post(), F.paintedMatte);
  // (the roots: knotted out of the post's foot down into the earth)
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3 + rng() * 0.3;
    const reach = 0.05 + rng() * 0.014;
    const at = (d: number, y: number): P3 => [Math.sin(a) * d, y, Math.cos(a) * d];
    woodRod(g, [at(POST.r * 0.9, 0.03), at(POST.r * 1.25, 0.022), at(reach * 0.75, 0.016), at(reach, 0.007),
      at(reach * 1.08, 0.002)], [0.0085, 0.0075, 0.0055, 0.0035, 0.002], F.paintedMatte);
  }
  // (the owl's amber eyes in its sockets; ear tufts over its head; the tusks from the lowest face's mouth)
  const { amber, vine: vineMat } = ownMats();
  for (const s of [-1, 1]) {
    const a = (s * 0.0135) / POST.r;
    const d = POST.r - 0.0036;
    part(g, shapes.sphere(0.0056, 14, 10), amber, [Math.sin(a) * d, FACE.owl + 0.006, Math.cos(a) * d]);
    // (curved outward by moving its points, not by a mirror, which would turn its faces inside out)
    const tuft = shaped(shapes.cone(0.0062, 0.022, 10, 3).translate(0, 0.011, 0), (p) => { p.x += s * (p.y / 0.022) ** 2 * 0.003; });
    part(g, painted(tuft, (p) => woodAt(1.2, POST.to - 0.02 + p.y * 0.3)), F.paintedMatte,
      [s * 0.017, 0.27, 0.006], [0, 0, -s * 0.32]);
    const t = (s * 0.013) / POST.r;
    const mouth = POST.r + 0.001;
    swept(g, [[Math.sin(t) * mouth, FACE.tusked - 0.02, Math.cos(t) * mouth], [s * 0.017, FACE.tusked - 0.019, POST.r + 0.006],
      [s * 0.021, FACE.tusked - 0.01, POST.r + 0.009], [s * 0.022, FACE.tusked - 0.002, POST.r + 0.008]],
      [0.0029, 0.0024, 0.0015, 0.0005], F.bone, 8);
  }
  // (the thorns: hooked, out of its sides and back between the faces, each its own length and lean)
  const thorns = [[0.06, 1.7], [0.098, -1.9], [0.13, 2.4], [0.168, -2.25], [0.205, 1.55], [0.045, -2.6], [0.085, 2.9],
    [0.14, -1.45], [0.178, 2.95], [0.235, -2.7], [0.122, 1.35], [0.25, 2.2], [0.035, 1.1], [0.2, -1.2]] as const;
  for (const [y, a] of thorns) {
    const d = POST.r + relief(a, y) - 0.001;
    const thorn = new Node();
    thorn.position.set(Math.sin(a) * d, y, Math.cos(a) * d);
    thorn.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), new Vec3(Math.sin(a), 0.25 + rng() * 0.3, Math.cos(a)).normalize());
    thorn.rotateY(rng() * Math.PI * 2);
    g.add(thorn);
    part(thorn, thornGeometry(0.015 + rng() * 0.012), F.paintedMatte);
  }
  for (const s of [-1, 1]) vine(g, s, vineMat, F.moss, rng);
}
