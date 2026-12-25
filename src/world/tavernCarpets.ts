// The Ember & Oak's carpets, knotted: each design drawn knot by knot in its dyes, a knot 6 mm across (from Kenneth's list
// of 24 Dec 2026: "carpets need high quality textures": the runner's was 256 px over its 8.4 m), a border of rosettes and
// leaves between its guards, a field of small flowers round a medallion, its corners cut. The corridor's runner is one
// length of its design laid again and again between two ends. A carpet has a thickness, and its warps end in a fringe.
import { Attribute, type LitMaterial, Mesh, Node, RepeatWrapping } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, readCtx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import type { Mats } from './rooms';

/** a knot's width (m) and the pixels it's drawn with: its two loops, the lit one and the one in its shade */
const KNOT = 0.006, PIXELS = 2;
/** a carpet's dyes: its field, its border's ground, its gold, its dark line, its pale wool and its second flower */
export interface Dyes { field: string; border: string; gold: string; line: string; pale: string; bloom: string }
type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)) as unknown as Rgb;

/** Where in a rosette of `petals` petals, `r` m across its middle to a petal's tip, a point (dx, dy) lies: 0 out of it, 1
 *  its outline, 2 a petal, 3 a petal's heart, 4 its eye. */
function rosette(dx: number, dy: number, r: number, petals: number): number {
  const d = Math.hypot(dx, dy) / r;
  if (d > 1.12) return 0;
  const lobe = Math.abs(Math.cos((Math.atan2(dy, dx) * petals) / 2)), edge = 0.66 + 0.34 * lobe;
  if (d > edge + 0.12) return 0;
  if (d > edge) return 1;
  if (d < 0.2) return 4;
  return d < edge * 0.68 && lobe > 0.55 ? 3 : 2;
}

/** A leaf from the origin along +x, `long` by `wide` m, bent up at its end: 0 out of it, 1 its edge, 2 inside it. */
function leaf(x: number, y: number, long: number, wide: number): number {
  const u = x / long;
  if (u < 0 || u > 1) return 0;
  const half = wide * Math.sin(Math.PI * Math.pow(u, 0.7)) * 0.5, off = Math.abs(y - wide * u * u * 0.8);
  return off > half + KNOT * 0.7 ? 0 : off > half - KNOT * 0.5 ? 1 : 2;
}

/** The border's dye `along` it and `across` it (0 its middle), its flowers one every `step` m: a rosette and, between two,
 *  a pair of leaves on the vine that joins them. */
function borderAt(along: number, across: number, wide: number, step: number, d: Dyes): string {
  const cell = Math.floor(along / step), x = along - (cell + 0.5) * step, odd = ((cell % 2) + 2) % 2;
  const flower = rosette(x, across, wide * (odd ? 0.36 : 0.42), odd ? 6 : 8);
  if (flower) return [d.line, odd ? d.bloom : d.gold, odd ? d.pale : d.bloom, d.line][flower - 1];
  const gap = Math.abs(x) - step / 2, up = Math.sin((along / step) * Math.PI) * wide * 0.13;
  if (Math.abs(across - up) < KNOT * 0.75) return d.gold;
  for (const s of [-1, 1]) {
    const blade = leaf(-gap * 0.9 + 0.002, s * (across - up) - 0.004, step * 0.32, wide * 0.3);
    if (blade) return blade === 1 ? d.line : s > 0 ? d.gold : d.pale;
  }
  return d.border;
}

/** The field's dye at (x, y) from its middle, its half sizes `hx` and `hy` (Infinity along a runner): small flowers in a
 *  lattice of lozenges, none cut by its edge. */
function fieldAt(x: number, y: number, hx: number, hy: number, d: Dyes): string {
  const cell = 0.1, row = Math.round(y / cell), shift = row % 2 ? cell / 2 : 0;
  const fx = x - (Math.round((x - shift) / cell) * cell + shift), fy = y - row * cell, k = Math.round((x - shift) / cell) + row;
  const whole = Math.abs(x - fx) + cell * 0.32 < hx && Math.abs(row * cell) + cell * 0.32 < hy;
  const flower = whole ? rosette(fx, fy, cell * 0.29, 4 + (Math.abs(k) % 2) * 2) : 0;
  if (flower) return [d.line, Math.abs(k) % 3 ? d.gold : d.pale, d.bloom, d.line][flower - 1];
  const lozenge = Math.abs(Math.abs(fx) + Math.abs(fy) - cell * 0.5);
  if (lozenge < KNOT * 0.6 && Math.abs(fx) > cell * 0.09 && Math.abs(fy) > cell * 0.09) return d.border;
  return d.field;
}

/** The medallion's dye at (x, y) from its middle, `rx` by `ry` m: a lozenge in rings, a rosette at its heart, a
 *  pendant at each end; null past it. */
function medallion(x: number, y: number, rx: number, ry: number, d: Dyes): string | null {
  const a = Math.abs(x) / rx, b = Math.abs(y) / ry, r = a + b + Math.abs(Math.sin((a - b) * Math.PI * 3)) * 0.07;
  const drop = rosette(Math.abs(x) - rx * 1.13, y, Math.min(rx, ry) * 0.2, 6);
  if (r > 1) return drop ? [d.line, d.gold, d.bloom, d.line][drop - 1] : null;
  if (r > 0.955) return d.line;
  if (r > 0.88) return d.gold;
  if (r > 0.86) return d.line;
  const heart = rosette(x, y, Math.min(rx, ry) * 0.44, 8);
  if (heart) return [d.line, d.pale, d.gold, d.bloom][heart - 1];
  if (r > 0.6) {
    const along = (((a - b + 1) * 4) % 1 + 1) % 1 - 0.5, bud = rosette(along * rx * 0.36, (r - 0.735) * rx * 0.72, 0.024, 4);
    return bud ? [d.line, d.gold, d.pale, d.line][bud - 1] : d.border;
  }
  if (r > 0.57) return d.gold;
  return d.bloom;
}

/** A carpet's design: its size (m), its dyes, whether its ends are bordered (a runner's middle length has none) and a
 *  medallion at its middle. */
interface Design { w: number; d: number; dyes: Dyes; ends: boolean; medallion: boolean; seed: number }

/** The dye of the knot at (x, y) from the design's corner. */
function dyeAt(x: number, y: number, { w, d, dyes, ends, medallion: middle }: Design): string {
  const wide = Math.min(0.13, Math.min(w, d) * 0.15), guard = wide * 0.3, inX = Math.min(x, w - x), inY = Math.min(y, d - y);
  const long = !ends || inY < inX, inset = long ? inY : inX, along = (long ? x : y) - (long ? w : d) / 2;
  const guards = (from: number): string | null => {
    const at = (inset - from) / guard;
    if (at < 0 || at > 1) return null;
    if (at < 0.17 || at > 0.83) return dyes.line;
    return (((along + (at - 0.5) * guard) / (guard * 0.9)) % 1 + 1) % 1 < 0.5 ? dyes.gold : dyes.bloom;
  };
  if (inset < 0.012) return dyes.line;
  const outer = guards(0.012), inner = guards(0.012 + guard + wide);
  if (outer ?? inner) return (outer ?? inner)!;
  const past = 0.012 + guard;
  if (inset < past + wide) {
    const run = (long ? w : d) - (ends ? past * 2 + wide : 0), step = run / Math.max(2, Math.round(run / (wide * 1.25)) & ~1);
    return borderAt(along + (ends ? step / 2 : 0), inset - past - wide / 2, wide, step, dyes);
  }
  const x0 = x - w / 2, y0 = y - d / 2, edge = past + wide + guard, hx = w / 2 - edge, hy = d / 2 - edge;
  if (middle) {
    const medal = medallion(x0, y0, Math.min(hx * 0.6, hy * 1.25), Math.min(hy * 0.74, hx * 1.1), dyes);
    if (medal) return medal;
    const corner = (hx - Math.abs(x0)) / (hx * 0.34) + Math.floor(((hy - Math.abs(y0)) / (hy * 0.42)) * 7) / 7;
    if (corner < 1) return corner > 0.86 ? dyes.gold : rosette(hx - Math.abs(x0) - 0.03, hy - Math.abs(y0) - 0.03, 0.026, 6) > 1 ? dyes.gold : dyes.border;
  }
  return fieldAt(x0, y0, ends ? hx : Infinity, hy, dyes);
}

/** The design knotted: each knot's two loops, its wool a shade of its own, a dye lot's band here and there. */
function knotted(design: Design): HTMLCanvasElement {
  const columns = Math.round(design.w / KNOT), rows = Math.round(design.d / KNOT), c = canvasOf(columns * PIXELS, rows * PIXELS);
  const cx = readCtx2d(c), image = cx.createImageData(c.width, c.height), rng = mulberry(design.seed), known = new Map<string, Rgb>();
  let lot = 0;
  for (let j = 0; j < rows; j++) {
    if (rng() < 0.03) lot = (rng() - 0.5) * 0.12;
    for (let i = 0; i < columns; i++) {
      const dye = dyeAt((i + 0.5) * KNOT, (j + 0.5) * KNOT, design);
      let tone = known.get(dye);
      if (!tone) known.set(dye, tone = rgb(dye));
      const shade = 1 + lot + (rng() - 0.5) * 0.2;
      for (let p = 0; p < PIXELS * PIXELS; p++) {
        const px = p % PIXELS, py = Math.floor(p / PIXELS), loop = shade * (px === 0 ? 1.07 : 0.93) * (py === 0 ? 1.06 : 0.82);
        const at = ((j * PIXELS + py) * c.width + i * PIXELS + px) * 4;
        for (let k = 0; k < 3; k++) image.data[at + k] = Math.min(255, tone[k] * loop);
        image.data[at + 3] = 255;
      }
    }
  }
  cx.putImageData(image, 0, 0);
  return c;
}

/** how thick a carpet lies (m), how long its fringe is, and a runner's repeated length */
export const THICK = 0.009;
const FRINGE = 0.055, LENGTH = 1.2;

/** The warps past a carpet's end along z, knotted in tassels, reaching out along `way` from x 0. */
function fringe(d: number, way: number, seed: number) {
  const rng = mulberry(seed), n = Math.round(d / 0.014), geometry = shapes.plane(FRINGE, d, 2, n * 2).rotateX(-Math.PI / 2);
  const kept: number[] = [];
  const step = d / n, at: number[] = [], uv: number[] = [];
  for (let k = 0; k < n; k++) {
    const z = -d / 2 + (k + 0.5) * step, sway = (rng() - 0.5) * 0.012, long = FRINGE * (0.8 + rng() * 0.3), first = at.length / 3;
    for (const [out, half, up] of [[0, 0.0045, THICK * 0.6], [0.3, 0.0028, 0.006], [1, 0.0052, 0.0025]]) {
      for (const s of [-1, 1]) {
        at.push(way * out * long, up, z + sway * out + s * half);
        uv.push(0.5, 0.5);
      }
    }
    for (const q of [0, 2]) {
      const [a, b, c, e] = [first + q, first + q + 1, first + q + 2, first + q + 3];
      kept.push(...(way > 0 ? [a, b, c, c, b, e] : [a, c, b, c, e, b]));
    }
  }
  geometry.setAttribute('position', new Attribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  geometry.setIndex(kept);
  geometry.computeVertexNormals();
  return geometry;
}

/** A carpet `w` along x by `d` along z laid at (x, z) of a floor at `g`'s y 0; `turned` lays it the other way about; `runner`
 *  repeats its design's length the length of it. */
export function carpet(g: Node, M: Mats, x: number, z: number, w: number, d: number, dyes: Dyes, seed: number, runner = false): void {
  const laid = new Node();
  laid.position.set(x, 0, z);
  // (longer in depth than across: its design turned with it)
  const long = Math.max(w, d), wide = Math.min(w, d);
  if (d > w) laid.rotation.y = Math.PI / 2;
  g.add(laid);
  const lengths = runner ? Math.round(long / LENGTH) : 1, design = { w: long / lengths, d: wide, dyes, ends: !runner, medallion: !runner, seed };
  const map = textureFromCanvas(knotted(design));
  map.anisotropy = 8;
  if (runner) map.wrapS = RepeatWrapping;
  const wool = M.rug.clone() as LitMaterial, plain = M.rug.clone() as LitMaterial;
  wool.map = map;
  wool.vertexColors = true;
  plain.color.set('#cdbb94');
  const face = shapes.plane(long, wide, Math.ceil(long * 9), Math.ceil(wide * 9)).rotateX(-Math.PI / 2), { uv } = face.attributes;
  if (runner) for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * lengths);
  const top = new Mesh(face, wool);
  top.position.y = THICK;
  top.userData.roomSurface = true;
  top.receiveShadow = true;
  laid.add(top);
  const edge = M.rug.clone() as LitMaterial;
  edge.color.set(dyes.line);
  // (its sides, a hair in under its face and lower)
  const side = new Mesh(shapes.box(long - 0.002, THICK - 0.001, wide - 0.002).translate(0, (THICK - 0.001) / 2, 0), edge);
  side.receiveShadow = true;
  laid.add(side);
  for (const way of [-1, 1]) {
    const warps = new Mesh(fringe(wide - 0.01, way, seed + way), plain);
    warps.position.x = way * (long / 2 - 0.001);
    warps.receiveShadow = true;
    laid.add(warps);
  }
}

/** The runner's ends and every carpet's dyes in the house. */
export const DYES: Record<'runner' | 'moss' | 'night' | 'plum' | 'rust' | 'teal' | 'hearth' | 'door', Dyes> = {
  runner: { field: '#6a1a16', border: '#2a1a24', gold: '#bd8a44', line: '#1c100e', pale: '#d8c49a', bloom: '#8e3a26' },
  moss: { field: '#4a2018', border: '#26382a', gold: '#b88c48', line: '#16140e', pale: '#d6c69c', bloom: '#93452a' },
  night: { field: '#22324e', border: '#6a2018', gold: '#c0975a', line: '#12141c', pale: '#dccba4', bloom: '#8a3a2a' },
  plum: { field: '#46263f', border: '#22303e', gold: '#bf9a58', line: '#170f16', pale: '#d9c8a6', bloom: '#8a4a5a' },
  rust: { field: '#7a3a1c', border: '#243a32', gold: '#caa060', line: '#1a100a', pale: '#ddcba2', bloom: '#4a6a58' },
  teal: { field: '#1c4244', border: '#5a2016', gold: '#c49c5a', line: '#0e1616', pale: '#d8caa4', bloom: '#9a5230' },
  hearth: { field: '#5a1c18', border: '#22304a', gold: '#c0904c', line: '#160e0e', pale: '#d8c69c', bloom: '#8a4428' },
  door: { field: '#4a2a16', border: '#4e1814', gold: '#b08040', line: '#170e08', pale: '#d2bf94', bloom: '#7a3a22' },
};
