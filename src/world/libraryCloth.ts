// The library's cloths: the velvet drawn back from its front windows, and the pennants over the gallery's rail. Each is
// cut as one sheet with its gold woven in along its edges (#1797: a pennant's hem was a second, larger cloth 6 mm behind
// the first and waving out of step with it, which stood through it like a tear), its folds darker the deeper they lie,
// and all of them are of one material, their dyes in their corners.
import { Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { RAIL } from './homeLoft';
import { box, type Mats } from './rooms';
import { turned } from './tavernThings';

type Point = [number, number, number];
type Dye = readonly [number, number, number];
const TAU = Math.PI * 2;

/** A dye by its colour. */
export const dyeOf = (colour: string): Dye => {
  const { r, g, b } = new Color(colour);
  return [r, g, b];
};
const GOLD = dyeOf('#c8963e'), GOLD_DEEP = dyeOf('#8a5e20');
const ease = (t: number): number => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** `count` equal steps from `from` to `to`, both ends said. */
const steps = (from: number, to: number, count: number): number[] => Array.from({ length: count + 1 }, (_, k) => mix(from, to, k / count));

/** A cloth's sheet: its lines `across` and `down` it, where each of its points hangs, the dye of a cell of it, and how
 *  much of the light reaches a point of it. */
interface Sheet {
  across: readonly number[];
  down: readonly number[];
  at: (a: number, d: number) => Point;
  dye: (column: number, row: number) => Dye;
  lit: (a: number, d: number) => number;
  /** whether its lines run the other way across, its face still to be turned to +z */
  mirrored?: boolean;
}

/** A sheet's geometry: smooth over all of it, each cell with corners of its own so a dye ends on its line. */
function woven({ across, down, at, dye, lit, mirrored = false }: Sheet): Geometry {
  const wide = across.length, whole = new Geometry(), index: number[] = [];
  const facing = ([a, b, c, d]: readonly number[]): number[] => (mirrored ? [a, c, b, c, d, b] : [a, b, c, c, b, d]);
  for (let r = 0; r + 1 < down.length; r++) for (let c = 0; c + 1 < wide; c++) {
    const k = r * wide + c;
    index.push(...facing([k, k + wide, k + 1, k + wide + 1]));
  }
  whole.setAttribute('position', floats(down.flatMap((d) => across.flatMap((a) => at(a, d))), 3));
  whole.setIndex(index);
  whole.computeVertexNormals();
  const { position, normal } = whole.attributes, points: number[] = [], normals: number[] = [], uvs: number[] = [], colours: number[] = [], cells: number[] = [];
  for (let r = 0; r + 1 < down.length; r++) for (let c = 0; c + 1 < wide; c++) {
    const tone = dye(c, r), first = points.length / 3;
    for (const [dc, dr] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
      const k = (r + dr) * wide + c + dc, share = lit(across[c + dc], down[r + dr]);
      points.push(position.getX(k), position.getY(k), position.getZ(k));
      normals.push(normal.getX(k), normal.getY(k), normal.getZ(k));
      uvs.push(across[c + dc], down[r + dr]);
      colours.push(tone[0] * share, tone[1] * share, tone[2] * share);
    }
    cells.push(...facing([first, first + 1, first + 2, first + 3]));
  }
  const cloth = new Geometry();
  cloth.setAttribute('position', floats(points, 3));
  cloth.setAttribute('normal', floats(normals, 3));
  cloth.setAttribute('uv', floats(uvs, 2));
  cloth.setAttribute('color', floats(colours, 3));
  cloth.setIndex(cells);
  return cloth;
}

/** `geometry` dyed one colour all over. */
export function dyed(geometry: Geometry, [r, g, b]: Dye): Geometry {
  return geometry.setAttribute('color', floats(Array.from({ length: geometry.attributes.position.count }, () => [r, g, b]).flat(), 3));
}

/** The one material every cloth here is of. */
export function libraryCloth(M: Mats): LitMaterial {
  const cloth = M.rug.clone();
  cloth.name = 'library cloth';
  cloth.map = null;
  cloth.side = DoubleSide;
  cloth.vertexColors = true;
  return cloth;
}

function add(g: Node, geometry: Geometry, material: LitMaterial, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** A tassel hung at (x, y, z): its knot, its neck and its skirt. */
export function tassel(g: Node, cloth: LitMaterial, x: number, y: number, z: number, long: number): void {
  const r = long * 0.2, profile: [number, number][] = [[0, 0], [r * 0.7, -long * 0.08], [r * 0.75, -long * 0.2], [r * 0.4, -long * 0.28], [r * 0.8, -long * 0.42], [r, -long], [0, -long]];
  const mesh = turned(g, profile.reverse(), x, y, z, cloth, 8);
  dyed(mesh.geometry, GOLD);
}

/** The curtains' pole: how far off the wall it stands (m: clear of the sill's nose), over the window's point, and past
 *  its curtains at either end */
const POLE = { out: 0.24, over: 0.25, past: 0.03, r: 0.013 };
/** a curtain: how wide on its rings, gathered in its tie and at its hem, how far down its tie is (its share: its hook over the wainscot's rail), its folds
 *  and their depth on the rings, at the tie and at the hem (m), its hem's height off the floor, and its gold's width */
const DRAPE = { wide: 0.28, tied: 0.13, hem: 0.22, tie: 0.55, folds: 5, deep: [0.02, 0.027, 0.034], clear: 0.03, gold: 0.018 };
/** the stones round a window that a curtain hangs over at its rings (m) */
const OVER_STONES = 0.045;

/** Half the width of the curtains and their pole round a window `half` wide (m either way of its middle). */
export const curtainsReach = (half: number): number => half + OVER_STONES + DRAPE.wide + POLE.past + 0.045;

/** Velvet of `colour` drawn back either side of the pointed window at `x` of a wall's frame, its point at `high`: to the
 *  floor from rings on an iron pole over the stones, tied back with a gold cord. */
export function curtains(wall: Node, M: Mats, cloth: LitMaterial, colour: string, x: number, half: number, high: number): void {
  const y = high + POLE.over, dye = dyeOf(colour), long = y - 0.03 - DRAPE.clear, outer = half + OVER_STONES + DRAPE.wide, end = outer + POLE.past;
  add(wall, shapes.cylinder(POLE.r, POLE.r, end * 2, 10).rotateZ(Math.PI / 2), M.iron, x, y, POLE.out);
  const widthAt = (d: number): number => (d < DRAPE.tie
    ? mix(DRAPE.wide, DRAPE.tied, ease(d / DRAPE.tie) ** 1.3) : mix(DRAPE.tied, DRAPE.hem, 1 - (1 - (d - DRAPE.tie) / (1 - DRAPE.tie)) ** 2.4));
  const [onRings, atTie, atHem] = DRAPE.deep;
  const deepAt = (d: number): number => (d < DRAPE.tie ? mix(onRings, atTie, ease(d / DRAPE.tie)) : mix(atTie, atHem, ease((d - DRAPE.tie) / (1 - DRAPE.tie))));
  const across = [...steps(0, 1 - DRAPE.gold / DRAPE.wide, 24), 1], down = [...steps(0, 1 - DRAPE.gold * 1.6 / long, 20), 1];
  const wave = (a: number, d: number): number => Math.cos(a * TAU * DRAPE.folds + d * 0.9) + 0.25 * Math.sin(a * TAU * 2 + d * 3);
  for (const s of [-1, 1]) {
    const sheet = woven({
      across, down, mirrored: s > 0,
      at: (a, d) => [-s * a * widthAt(d), -d * long, wave(a, d) * deepAt(d)],
      dye: (c, r) => (c === across.length - 2 || r === down.length - 2 ? GOLD : dye),
      lit: (a, d) => 0.72 + 0.32 * wave(a, d),
    });
    add(wall, sheet, cloth, x + s * outer, y - 0.03, POLE.out);
    // (a ring at each fold that comes forward, the last ones in from the cloth's edges: on them, they hung beside it)
    for (let k = 0; k <= DRAPE.folds; k++) {
      add(wall, shapes.torus(0.021, 0.0035, 5, 12).rotateY(Math.PI / 2), M.brass, x + s * (outer - 0.012 - (k / DRAPE.folds) * (DRAPE.wide - 0.024)), y - 0.011, POLE.out).castShadow = false;
    }
    // (its cord round the gather, drawn to a hook on the wall, two tassels off it)
    const tieY = y - 0.03 - DRAPE.tie * long, middle = outer - DRAPE.tied / 2;
    const cord = dyed(shapes.torus(1, 0.13, 7, 22).rotateX(Math.PI / 2), GOLD).scale(DRAPE.tied / 2 + 0.012, 0.075, 0.046);
    add(wall, cord, cloth, x + s * middle, tieY, POLE.out);
    tassel(wall, cloth, x + s * (middle - 0.018), tieY - 0.006, POLE.out + 0.05, 0.13);
    tassel(wall, cloth, x + s * (middle + 0.02), tieY - 0.006, POLE.out + 0.048, 0.11);
    const hook = x + s * (outer + 0.004);
    box(wall, 0.012, 0.012, POLE.out - 0.004, hook, tieY - 0.006, POLE.out / 2 + 0.002, M.iron);
    add(wall, shapes.cylinder(0.024, 0.028, 0.01, 12).rotateX(Math.PI / 2), M.iron, hook, tieY, 0.0065);
    // (the pole's turned end and its bracket)
    const knob = turned(wall, [[0, 0], [0.018, 0.004], [0.011, 0.012], [0.022, 0.026], [0.017, 0.04], [0, 0.056]], x + s * end, y, POLE.out, M.iron, 10);
    knob.rotation.z = -s * Math.PI / 2;
    const arm = x + s * (outer + POLE.past * 0.5);
    box(wall, 0.016, 0.016, POLE.out - 0.004, arm, y - POLE.r - 0.016, POLE.out / 2 + 0.002, M.iron);
    box(wall, 0.045, 0.12, 0.01, arm, y - 0.085, 0.0065, M.iron);
  }
}

/** a pennant: its width, how far it hangs before the rail and behind it (m), its gold's width, how far its tail is cut
 *  up into it (its share), its waves' depth */
const PENNANT = { wide: 0.42, long: 0.8, behind: 0.08, gold: 0.022, cut: 0.24, deep: 0.013 };
/** its star: how far down its middle is, its long and short points and the notches between (m), how far off the cloth
 *  it's sewn (m: past what the cloth's own cells cut off its waves), how many rows each of its halves is cut in (at four,
 *  each piece a flat one as wide as half a wave, the cloth's folds stood through its arms) */
const STAR = { down: 0.31, long: 0.135, short: 0.082, notch: 0.036, off: 0.0045, rows: 7 };
/** the cloth's clearance of the rail it hangs over (m) */
const LAID = 0.006;

/** A pennant of `colour` hung over a rail, whose middle is at (0, 0, 0) of `g` and which runs along x, its star to +z. */
export function pennant(g: Node, cloth: LitMaterial, colour: string): void {
  const { wide, long, behind, gold, cut, deep } = PENNANT, dye = dyeOf(colour), [railDeep, railHigh] = RAIL.rail;
  const top = railHigh / 2 + LAID, out = railDeep / 2 + LAID, over = out * 2, half = wide / 2;
  const wave = (x: number): number => Math.sin((x / wide) * Math.PI * 7);
  /** where the point `x` across and `s` along it lies: up from its hem behind the rail (s from -over - behind), over the
   *  rail (to 0), and down before it */
  const lies = (x: number, s: number, off = 0): Point => {
    if (s <= -over) return [x, top + (s + over), -out];
    if (s <= 0) return [x, top + 0.004 * Math.sin((-s / over) * Math.PI), out + s];
    const share = s / long, hung = s * (1 - cut * share * (1 - Math.min(1, Math.abs(x) / half)));
    return [x, top - hung, out + off + wave(x) * deep * ease(Math.min(1, s / 0.3)) * (0.55 + 0.45 * share) + 0.012 * ease(share)];
  };
  const across = [-half, ...steps(-half + gold, half - gold, 22), half];
  const down = [-over - behind, -over - behind + gold, -over, -over / 2, 0, ...steps(0.04, long - gold, 13), long];
  const edge = (cells: number) => (k: number): boolean => k === 0 || k === cells - 1;
  const [side, hem] = [edge(across.length - 1), edge(down.length - 1)];
  add(g, woven({
    across, down, at: lies, dye: (c, r) => (r > 1 && (side(c) || hem(r)) ? GOLD : dye),
    // (behind the rail plain and in its shade: hemmed in gold there, its corner stood out beside it as a stray scrap)
    lit: (x, s) => (s <= -over ? 0.55 : s <= 0 ? 0.9 : 0.86 + 0.16 * wave(x) * ease(Math.min(1, s / 0.3))),
  }), cloth, 0, 0, 0);
  // (its star: eight points, each half of one light and half dark, as a compass rose is drawn, cut in rows out from its
  // middle so it lies on the cloth's waves)
  const points: number[] = [], colours: number[] = [], { rows } = STAR;
  for (let k = 0; k < 16; k++) {
    const [from, to] = k % 2 ? [k + 1, k] : [k, k + 1], reach = from % 4 ? STAR.short : STAR.long;
    const tip = [Math.sin((from / 16) * TAU) * reach, Math.cos((from / 16) * TAU) * reach], notch = [Math.sin((to / 16) * TAU) * STAR.notch, Math.cos((to / 16) * TAU) * STAR.notch];
    /** the point of this half `a` rows out along its point and `b` along its notch */
    const at = (a: number, b: number): Point => lies((tip[0] * a + notch[0] * b) / rows, STAR.down - (tip[1] * a + notch[1] * b) / rows, STAR.off);
    const tone = k % 2 ? GOLD_DEEP : GOLD;
    const piece = (a: Point, b: Point, c: Point): void => {
      points.push(...a, ...(k % 2 ? b : c), ...(k % 2 ? c : b));
      colours.push(...tone, ...tone, ...tone);
    };
    for (let a = 0; a < rows; a++) for (let b = 0; b < rows - a; b++) {
      piece(at(a, b), at(a + 1, b), at(a, b + 1));
      if (a + b < rows - 1) piece(at(a + 1, b), at(a + 1, b + 1), at(a, b + 1));
    }
  }
  const star = new Geometry();
  star.setAttribute('position', floats(points, 3));
  star.setAttribute('uv', floats(new Array<number>((points.length / 3) * 2).fill(0), 2));
  star.setAttribute('color', floats(colours, 3));
  star.computeVertexNormals();
  add(g, star, cloth, 0, 0, 0).castShadow = false;
  for (const s of [-1, 1]) {
    const [x, y, z] = lies(s * (half - gold * 0.6), long);
    tassel(g, cloth, x, y + 0.004, z, 0.07);
  }
}
