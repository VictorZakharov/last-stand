// The Skull Reliquary (data/decor.ts; an artifact): a skull from the crypt's ossuary kept in a gilt cage. The skull is
// a man's, as an anatomist would know it: a long braincase with its seams, the brow over two deep sockets, the nose's
// opening, cheekbones and their arches back to the ears, a row of teeth in the upper jaw and the lower jaw's horseshoe
// under it with its own, old bone yellowed and darker in its hollows. It rests on a round crimson cushion, tufted with
// gilt buttons and corded round, on a moulded gilt base set with garnets in collets; the cage's twelve slender ribs
// rise from a beaded ring round the base and curve over it to a crown, an orb and a cross, two rings binding them.
// (a ball with two dark eyes and a box of teeth read as "a cartoon", from Kenneth's review of #1076)
import { Geometry, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { blend, fbm, painted, ramp, shade, shaped, tinted, type Rgb } from '../decorCarve';
import { fineMats, part, ring, setStone, swept, turned } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the base: its radius and height; the cushion's top; the cage's radius, its ribs and how high they reach (m) */
const BASE = { r: 0.068, high: 0.026 };
const CUSHION = BASE.high + 0.016;
const CAGE = { r: 0.064, high: 0.172, ribs: 12 };
/** the skull: its length front to back (m; its other measures shares of it), where its eyes' level sits */
const SKULL = { long: 0.084, eyes: CUSHION + 0.05 };

/** the bone's ground, its yellowed patches, its hollows' dark (linear) */
const BONE: Rgb = [0.5, 0.43, 0.3];
const AGED: Rgb = [0.34, 0.26, 0.15];
const HOLLOW: Rgb = [0.025, 0.018, 0.012];

/** where the sockets and the nose's opening are on the skull's front (its frame: shares of its length, z forward) */
const SOCKET = { x: 0.155, y: 0.0, rx: 0.115, ry: 0.1, deep: 0.13 };
const NOSE = { y: -0.17, rx: 0.06, ry: 0.085, deep: 0.1 };

/** How much of a socket or the nose's opening is at (x, y) on the face (1 at its middle, 0 at its rim and past it). */
function hollowAt(x: number, y: number): number {
  const socket = Math.max(0, 1 - ((Math.abs(x) - SOCKET.x) / SOCKET.rx) ** 2 - ((y - SOCKET.y) / SOCKET.ry) ** 2);
  const narrow = 1 + (y - NOSE.y) / NOSE.ry * 0.5;
  const nose = Math.max(0, 1 - (x / (NOSE.rx * narrow)) ** 2 - ((y - NOSE.y) / NOSE.ry) ** 2);
  return Math.max(socket, nose);
}

/** The bone's colour at `at` (the skull's frame), `dark` darker; its seams across the crown dark lines. */
function bone(at: Vec3, dark = 0): Rgb {
  const patch = fbm(at.x * 9 + 4, at.y * 9, at.z * 9);
  let tone = blend(BONE, AGED, ramp(0.45, 0.75, patch));
  // (the seams: one across the crown from ear to ear, one down its middle to the back, wandering)
  const wander = (fbm(at.x * 30, at.y * 30, at.z * 30) - 0.5) * 0.03;
  const across = Math.abs(at.z - 0.04 + wander) < 0.006 && at.y > 0.12;
  const along = Math.abs(at.x + wander) < 0.005 && at.y > 0.3 && at.z < 0.04;
  if (across || along) tone = shade(tone, 0.45);
  return shade(tone, 1 - dark);
}

/** A part of the skull: `geo` (its frame) painted bone, `dark` darker, into the skull at `at`. */
function bonePart(skull: Node, geo: Geometry, dark = 0, at: P3 = [0, 0, 0]): void {
  part(skull, painted(geo.translate(...at), (p) => bone(p, dark)), fineMats().paintedMatte);
}

/** A bent bone through `points` (an arch, a jaw), its radius at each `radii`, painted bone, into the skull. */
function boneRod(skull: Node, points: readonly P3[], radii: readonly number[]): void {
  const rod = new Node();
  swept(rod, points, radii, fineMats().paintedMatte, 10);
  for (const piece of [...rod.children]) {
    const mesh = piece as Mesh;
    mesh.geometry = tinted(mesh.geometry, shade(BONE, 0.9));
    skull.add(mesh);
  }
}

/** The braincase with the face's upper half: an egg long front to back, flattened at its temples, its brow standing
 *  over the face, the sockets and the nose's opening pressed into its front and painted dark within. */
function cranium(): Geometry {
  return shaped(shapes.sphere(1, 40, 30), (p) => {
    const dir = p.clone();
    // (the braincase: wider behind, flat at the temples, the forehead rising steep)
    let x = dir.x * 0.37 * (1 - 0.12 * Math.max(0, dir.z)), y = dir.y * 0.42, z = dir.z * 0.5;
    x *= 1 - 0.1 * Math.max(0, 1 - Math.abs(dir.y) * 2) * Math.abs(dir.x);
    // (the face's upper part below the forehead: the lower front drawn forward into the brow, cheeks and nose)
    if (dir.z > 0 && dir.y < 0.35) {
      z += 0.06 * (1 - Math.abs(dir.x)) * ramp(-0.6, 0.0, dir.y);
      y -= 0.08 * ramp(0.2, -0.6, dir.y) * dir.z;
    }
    p.set(x, y + 0.12, z - 0.04);
    // (the brow's ridge: the front just over the sockets pushed out)
    if (p.z > 0.25) p.z += 0.02 * Math.exp(-(((p.y - 0.11) / 0.04) ** 2)) * (1 - Math.abs(p.x) / 0.36);
    // (the sockets and the nose's opening pressed back)
    if (p.z > 0.2) p.z -= hollowAt(p.x, p.y) * (p.y < -0.08 && Math.abs(p.x) < 0.1 ? NOSE.deep : SOCKET.deep);
  });
}

/** The skull: its braincase and face, cheekbones and their arches, the upper jaw and its teeth, the lower jaw and its
 *  teeth, built in shares of its length and scaled to it. */
function skullInto(g: Node): void {
  const F = fineMats();
  const skull = new Node();
  skull.position.set(0, SKULL.eyes, 0.004);
  skull.rotation.x = 0.06;
  skull.scale.setScalar(SKULL.long);
  g.add(skull);
  const head = cranium();
  part(skull, painted(head, (p) => {
    const hollow = p.z > 0.15 ? hollowAt(p.x, p.y) : 0;
    return blend(bone(p), HOLLOW, ramp(0.05, 0.4, hollow));
  }), F.paintedMatte);
  for (const side of [-1, 1]) {
    // (the cheekbone under the socket's outer corner, and its arch back to before the ear)
    bonePart(skull, shapes.sphere(1, 14, 10).scale(0.075, 0.06, 0.07), 0, [side * 0.235, -0.12, 0.27]);
    boneRod(skull, [[side * 0.25, -0.12, 0.25], [side * 0.33, -0.1, 0.12], [side * 0.34, -0.09, -0.02]], [0.032, 0.026, 0.024]);
  }
  // (the upper jaw: a rounded block under the nose, a row of teeth along its curve, the front ones narrow)
  bonePart(skull, shaped(shapes.sphere(1, 20, 12), (p) => p.set(p.x * 0.22, p.y * 0.08, p.z * 0.14 + 0.29)), 0.05,
    [0, -0.3, 0]);
  const tooth = (at: P3, wide: number, long: number, turn: number): void => {
    const geo = shapes.roundedBox(wide, long, 0.04, 1, wide * 0.3).rotateY(turn).translate(...at);
    part(skull, painted(geo, (p) => blend(shade(BONE, 1.1), AGED, ramp(at[1] + long * 0.3, at[1] - long * 0.5, p.y))),
      F.paintedMatte);
  };
  for (let k = 0; k < 10; k++) {
    const a = ((k - 4.5) / 4.5) * 1.15;
    const wide = 0.034 + Math.abs(k - 4.5) * 0.005;
    tooth([Math.sin(a) * 0.2, -0.385, 0.2 + Math.cos(a) * 0.19], wide, 0.075, a);
    tooth([Math.sin(a) * 0.19, -0.465, 0.19 + Math.cos(a) * 0.18], wide * 0.95, 0.065, a);
  }
  // (the lower jaw: its body a horseshoe from angle to angle by the chin, its branches rising to the ears)
  const jaw: P3[] = [];
  for (let k = 0; k <= 8; k++) {
    const a = ((k - 4) / 4) * 1.35;
    jaw.push([Math.sin(a) * 0.25, -0.56 + (1 - Math.cos(a)) * 0.05, 0.12 + Math.cos(a) * 0.2]);
  }
  boneRod(skull, jaw, jaw.map((_, k) => (k === 4 ? 0.06 : 0.048)));
  for (const side of [-1, 1]) {
    const end = side < 0 ? jaw[0] : jaw[8];
    boneRod(skull, [end, [side * 0.31, -0.36, -0.04], [side * 0.32, -0.18, -0.06]], [0.046, 0.04, 0.03]);
  }
}

/** The base, its garnets in collets, and the cushion: round, plump, tufted with gilt buttons, corded round. */
function baseAndCushion(g: Node): void {
  const F = fineMats();
  const gold = satinMetals().gold;
  part(g, turned([[0, 0], [BASE.r + 0.007, 0], [BASE.r + 0.009, 0.003], [BASE.r + 0.007, 0.006], [BASE.r + 0.002, 0.008],
    [BASE.r + 0.002, 0.012], [BASE.r, 0.014], [BASE.r, BASE.high - 0.006], [BASE.r + 0.003, BASE.high - 0.004],
    [BASE.r + 0.003, BASE.high - 0.002], [BASE.r - 0.002, BASE.high], [0, BASE.high]], 48), gold);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const out = new Vec3(Math.sin(a), 0, Math.cos(a));
    setStone(g, 0.0034, out.clone().multiplyScalar(BASE.r + 0.0008).setY(0.019), out, F.garnet, gold);
  }
  const plump = CUSHION - BASE.high;
  part(g, shaped(shapes.sphere(1, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2), (p) => {
    const dimple = (Math.cos(Math.atan2(p.x, p.z) * 8) * 0.5 + 0.5) * Math.max(0, 1 - Math.hypot(p.x, p.z));
    p.set(p.x * BASE.r * 0.86, p.y * plump * (1 - 0.18 * dimple), p.z * BASE.r * 0.86);
  }), F.velvetRed, [0, BASE.high, 0]);
  part(g, shapes.torus(BASE.r * 0.86, 0.0024, 6, 48).rotateX(Math.PI / 2), gold, [0, BASE.high + 0.0012, 0]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const out = BASE.r * 0.6;
    part(g, shapes.sphere(0.0026, 8, 6), gold,
      [Math.sin(a) * out, BASE.high + plump * Math.sqrt(1 - 0.6 * 0.6) * 0.84, Math.cos(a) * out]);
  }
}

/** The cage: a beaded ring at its foot, twelve slender ribs up and over, two binding rings, a crown, an orb, a cross. */
function cage(g: Node): void {
  // (the satin gold: polished, the cage bloomed whole in the hearth's light)
  const gold = satinMetals().gold;
  const foot = BASE.high + 0.002;
  ring(g, CAGE.r, 0.0026, gold, [0, foot], [0, 0], 64);
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    part(g, shapes.sphere(0.0017, 6, 4), gold, [Math.sin(a) * (CAGE.r + 0.0024), foot, Math.cos(a) * (CAGE.r + 0.0024)]);
  }
  const rise = CAGE.high - BASE.high;
  for (let k = 0; k < CAGE.ribs / 2; k++) {
    const turn = (k / CAGE.ribs) * Math.PI * 2;
    part(g, shapes.torus(1, 0.0015 / CAGE.r, 5, 40, Math.PI).scale(CAGE.r, rise, CAGE.r), gold, [0, foot, 0], [0, turn, 0]);
  }
  // (the binding rings where the ribs pass: at a third and at two thirds of their rise, each the cage's width there)
  for (const share of [0.38, 0.78]) {
    const y = rise * share;
    ring(g, CAGE.r * Math.sqrt(1 - share * share) + 0.0012, 0.0016, gold, [0, foot + y], [0, 0], 48);
  }
  const top = foot + rise;
  part(g, turned([[0, 0], [0.012, 0], [0.01, 0.003], [0.006, 0.006], [0.004, 0.009], [0, 0.009]], 18), gold, [0, top - 0.003, 0]);
  part(g, shapes.sphere(0.0058, 16, 12), gold, [0, top + 0.011, 0]);
  part(g, shapes.box(0.0026, 0.022, 0.0026), gold, [0, top + 0.026, 0]);
  part(g, shapes.box(0.013, 0.0026, 0.0026), gold, [0, top + 0.03, 0]);
}

export function model(g: Node, M: Mats): void {
  void M;
  baseAndCushion(g);
  skullInto(g);
  cage(g);
}
