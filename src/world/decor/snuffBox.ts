// The Silver Snuff Box (data/decor.ts): an oblong silver snuff box with rounded corners, as a silversmith raises one: a
// moulded foot, sides chased with a band of flutes and leaf scrolls between two lines, a raised beaded rim, the lid on
// a five-knuckle hinge at its back swung up past upright, its top engine-turned in waves round a plain cartouche cut with
// a rosette and its edge a chased band, a thumbpiece at its front; inside, gilt, a heap of snuff, and the lid's gilt
// underside engraved with a border, a rosette and lines of script. A little silver spoon lies by it on a green velvet
// pad in a moulded walnut tray.
// (a round drum with a disc of rings for a lid on a round tray read as "a disc on a plate", from Kenneth's review of
// #1076: "a real hinged box with an engraved lid, raised rim and chased pattern, the lid open showing the inside")
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { boxLathe, fbm, painted, ramp, shaped, type Rgb } from '../decorCarve';
import { fineMats, part, swept } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

type P = [number, number];

/** the box: its half sizes across (a) and along (b), how square its corners (n), its body's height, how far the lid is
 *  swung open (rad: a little past upright, its gilt underside toward the room) */
const BOX = { a: 0.046, b: 0.031, n: 5, high: 0.026, open: 1.66 };
/** the tray's half sizes and how square, the velvet pad's top (m) */
const TRAY = { a: 0.075, b: 0.055, n: 6, top: 0.0155 };
/** sides round every oblong lathe */
const SIDES = 112;
/** the chased band's foot and head on the body (m) */
const BAND = { from: 0.0072, to: 0.0228 };
/** the hinge's pin over the body's top and out behind its back (m), and where the lid lies from it, shut */
const HINGE = { up: 0.0012, back: 0.0011 };
const LID_AT: [number, number, number] = [0, -HINGE.up, BOX.b + HINGE.back];

const SILVER: Rgb = [0.74, 0.76, 0.8];
const SILVER_CUT: Rgb = [0.2, 0.21, 0.23];
const GILT: Rgb = [0.62, 0.4, 0.13];
const GILT_CUT: Rgb = [0.3, 0.17, 0.05];

const mixed = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** a line `w` wide at `d` from where it runs: 1 on it, 0 off it */
const cutLine = (d: number, w: number): number => 1 - ramp(w * 0.5, w, Math.abs(d));
/** where a point of the box's own oblong lies: its angle round, and how far out (1 at the edge) */
const placeOf = (x: number, z: number): { phi: number; out: number; u: number; v: number } => {
  const u = x / BOX.a, v = z / BOX.b;
  return { phi: Math.atan2(u, v), out: (Math.abs(u) ** BOX.n + Math.abs(v) ** BOX.n) ** (1 / BOX.n), u, v };
};

/** The body's outside: foot moulding, the wall in rows fine enough to chase, the beaded rim, across its top. */
function bodyProfile(): P[] {
  const p: P[] = [[0, 0], [0.96, 0], [0.99, 0.0008], [1.0, 0.002], [0.99, 0.0035], [0.965, 0.0045], [0.955, 0.006]];
  for (let k = 0; k <= 16; k++) p.push([0.955, 0.0066 + (k * (0.0226 - 0.0066)) / 16]);
  p.push([0.972, 0.0234], [0.986, 0.0244], [0.986, 0.0254], [0.97, 0.026], [0.92, 0.026]);
  return p;
}

/** The chased band round the body: flutes, a leaf scroll running through them, a line at its foot and head. */
function chased(x: number, y: number, z: number): number {
  const { phi } = placeOf(x, z);
  const lines = Math.max(cutLine(y - BAND.from, 0.0009), cutLine(y - BAND.to, 0.0009));
  if (y < BAND.from || y > BAND.to) return lines;
  const t = (y - BAND.from) / (BAND.to - BAND.from);
  const scroll = Math.sin(phi * 18 + Math.sin(t * Math.PI * 2) * 2.2);
  const flute = Math.abs(Math.sin(phi * 54));
  return Math.max(lines, ramp(0.82, 0.95, scroll) * 0.9, ramp(0.9, 0.98, flute) * 0.6 * (1 - ramp(0.6, 0.8, scroll)));
}

/** The lid's top: engine-turned waves round a plain cartouche with a rosette cut in it, two border lines, beads. */
function lidTop(x: number, z: number): number {
  const { phi, out, u, v } = placeOf(x, z);
  const border = Math.max(cutLine(out - 0.9, 0.022), cutLine(out - 0.8, 0.018));
  if (out > 0.8 && out < 0.9) return Math.max(border, ramp(0.55, 0.85, Math.sin(phi * 90)) * 0.8);
  const c = Math.hypot(u / 0.38, v / 0.56);
  if (c < 1.08) {
    const theta = Math.atan2(v / 0.56, u / 0.38);
    const petal = 0.62 * (0.55 + 0.45 * Math.abs(Math.cos(theta * 4)));
    return Math.max(border, cutLine(c - 1, 0.1), cutLine(c - petal, 0.09), 1 - ramp(0.1, 0.15, c), cutLine(c - 0.3, 0.06));
  }
  const wave = Math.abs(Math.sin(u * 38 + Math.sin(v * 12) * 1.7));
  return Math.max(border, (1 - ramp(0.12, 0.3, wave)) * 0.85);
}

/** The lid's gilt underside: a border, a rosette, three lines of script (a wavering stroke broken into words). */
function lidUnder(x: number, z: number): number {
  const { out, u, v } = placeOf(x, z);
  let cut = cutLine(out - 0.84, 0.03);
  const r = Math.hypot(u / 0.2, (v - 0.42) / 0.26);
  cut = Math.max(cut, cutLine(r - 0.8 * (0.6 + 0.4 * Math.abs(Math.cos(Math.atan2(v - 0.42, u) * 3))), 0.14));
  for (const [row, half] of [[-0.05, 0.5], [-0.28, 0.42], [-0.5, 0.3]] as const) {
    const word = Math.sin(u * 23 + row * 7) > -0.55;
    const stroke = row + Math.sin(u * 140) * 0.035 + Math.sin(u * 37) * 0.02;
    if (Math.abs(u) < half && word) cut = Math.max(cut, cutLine(v - stroke, 0.06));
  }
  return cut;
}

/** The lid's outside: its edge band in rows fine enough to chase, then the dome in rings to its middle. */
function lidProfile(): P[] {
  const p: P[] = [[0.985, 0], [1.0, 0.0008]];
  for (let k = 0; k <= 6; k++) p.push([1.004, 0.0012 + k * 0.0007]);
  p.push([1.0, 0.0062], [0.982, 0.0071], [0.95, 0.0077]);
  for (let k = 0; k <= 22; k++) {
    const f = 0.93 * (1 - k / 22);
    p.push([f, 0.0079 + 0.003 * (1 - (f / 0.93) ** 2)]);
  }
  return p;
}

/** The lid's underside, from its middle out: a sunk gilt field in rings fine enough to engrave, the flange at its rim. */
function lidUnderProfile(): P[] {
  const p: P[] = [];
  for (let k = 0; k <= 12; k++) p.push([(0.92 * k) / 12, 0.0015]);
  p.push([0.93, 0.0015], [0.93, 0], [0.985, 0]);
  return p;
}

/** The walnut tray and its velvet pad. */
function tray(g: Node, M: Mats): void {
  const F = fineMats();
  part(g, boxLathe([[0, 0], [0.97, 0], [1, 0.003], [1, 0.008], [0.975, 0.0108], [0.94, 0.0118], [0.91, 0.0125],
    [0, 0.0125]], 64, TRAY.a, TRAY.b, TRAY.n), M.panel);
  part(g, boxLathe([[0, 0.0125], [0.86, 0.0125], [0.872, 0.0136], [0.865, 0.0148], [0.82, TRAY.top], [0, TRAY.top]], 64,
    TRAY.a, TRAY.b, TRAY.n), F.velvetGreen);
}

/** The spoon on the pad: a slender handle with a knop at its end, a little oval bowl. */
function spoon(g: Node): void {
  const silver = satinMetals().silver;
  const y = TRAY.top + 0.0011;
  swept(g, [[-0.066, y, 0.03], [-0.05, y + 0.0004, 0.036], [-0.034, y + 0.0006, 0.041], [-0.022, y + 0.001, 0.0445]],
    [0.0012, 0.001, 0.0009, 0.0009], silver, 8);
  part(g, shapes.sphere(0.0019, 10, 6), silver, [-0.067, y + 0.0004, 0.0297]);
  part(g, shapes.sphere(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.0058, 0.0028, 0.0042), silver,
    [-0.0155, TRAY.top + 0.0028, 0.0465], [0, -0.3, 0]);
}

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  const metals = satinMetals();
  tray(g, M);
  spoon(g);
  const box = new Node();
  box.position.set(0.012, TRAY.top, -0.004);
  box.rotation.y = -0.28;
  g.add(box);
  // (the body chased, its inside gilt, the snuff heaped in it)
  const silver = (cut: (at: { x: number; y: number; z: number }) => number) => (at: { x: number; y: number; z: number }): Rgb =>
    mixed(SILVER, SILVER_CUT, cut(at));
  // (the chasing sunk into the wall as a chaser's punch sinks it, so the light shades it and not its colour alone:
  // painted flat on the satin, the band read as plain silver from a pace off)
  const body = shaped(boxLathe(bodyProfile(), SIDES, BOX.a, BOX.b, BOX.n), (at) => {
    if (at.y < BAND.from - 0.001 || at.y > BAND.to + 0.001) return;
    const sunk = 1 - 0.012 * chased(at.x, at.y, at.z);
    at.x *= sunk;
    at.z *= sunk;
  });
  part(box, painted(body, silver((p) => chased(p.x, p.y, p.z))), F.paintedSilver);
  // (its gilt inside a soft old gilding, darker than the satin gold: as bright, the open box glowed as a lamp)
  // (a closed shell of its own inside the body's wall: open, its inside read as a part turned inside out)
  part(box, painted(boxLathe([[0, 0.006], [0.93, 0.006], [0.93, 0.0245], [0.92, 0.026], [0.92, 0.0065], [0.6, 0.0065],
    [0, 0.0065]], SIDES / 2, BOX.a, BOX.b,
    BOX.n), () => [0.5, 0.31, 0.1]), F.paintedGold);
  part(box, painted(boxLathe([[0, 0.0069], [0.9, 0.0069], [0.9, 0.0072], [0.78, 0.0085], [0.6, 0.0097], [0.3, 0.0106], [0, 0.0108]], 48, BOX.a, BOX.b,
    BOX.n), (p) => mixed([0.09, 0.045, 0.02], [0.2, 0.11, 0.05], fbm(p.x * 900, p.y * 900, p.z * 900))), F.paintedMatte);
  // (the hinge: five knuckles along the back edge, a hair apart, the body's outer three and the lid's two)
  const hinge = new Node();
  hinge.position.set(0, BOX.high + HINGE.up, -BOX.b - HINGE.back);
  box.add(hinge);
  const lid = new Node();
  lid.rotation.x = -BOX.open;
  hinge.add(lid);
  for (const [k, x] of [-0.02, -0.01, 0, 0.01, 0.02].entries()) {
    part(k % 2 ? lid : hinge, shapes.cylinder(0.0021, 0.0021, 0.0096, 12).rotateZ(Math.PI / 2), metals.silver,
      [x, 0, 0]);
  }
  // (the lid: its outside engraved and chased, its underside gilt and engraved, a thumbpiece at its front)
  part(lid, painted(boxLathe(lidProfile(), SIDES, BOX.a, BOX.b, BOX.n), (p) => {
    const edge = p.y < 0.0068 ? chasedEdge(p.x, p.z, p.y) : lidTop(p.x, p.z);
    return mixed(SILVER, SILVER_CUT, edge);
  }), F.paintedSilver, LID_AT);
  part(lid, painted(boxLathe(lidUnderProfile(), SIDES, BOX.a, BOX.b, BOX.n), (p) =>
    mixed(GILT, GILT_CUT, p.y > 0.001 ? lidUnder(p.x, p.z) : 0)), F.paintedGold, LID_AT);
  part(lid, shapes.sphere(1, 14, 8).scale(0.0075, 0.0022, 0.0042), metals.silver, [0, 0.0036 - HINGE.up, 2 * BOX.b + HINGE.back + 0.0016]);
}

/** The lid's edge band: a running egg-and-dart, an egg every few degrees between two fine lines. */
function chasedEdge(x: number, z: number, y: number): number {
  const { phi } = placeOf(x, z);
  const t = (y - 0.0012) / 0.0045;
  const egg = Math.abs(Math.sin(phi * 70)) * Math.sin(Math.min(Math.max(t, 0), 1) * Math.PI);
  return Math.max(cutLine(t - 0.05, 0.12), cutLine(t - 0.95, 0.12), ramp(0.75, 0.9, egg) * 0.8);
}
