// The Homeward Horn: the ox horn the village was called home by, and called out by one night (Odo's quest,
// game/atticQuest.ts). One model wherever it's seen: under the attic's cloth, in the boy's hands, in the old man's, and
// over the gate. Its frame: the mouthpiece at the origin, blown into along +x, the horn curving up (+y) to its bell.
import { Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { driedHide, pbrMaterialMaps } from '../../core/textures';
import { clamp, lerp, TAU } from '../../util';

/** the curve's radius (m), how far round it goes (rad) and how much it's flattened */
const CURVE = { r: 0.27, turn: 1.75, flat: 0.85 };
/** the brass on it: from and to along it (0 the mouth, 1 the bell), and how far it stands off the horn (m) */
const BANDS = [
  { from: 0, to: 0.055, stands: 0.0035 }, { from: 0.31, to: 0.355, stands: 0.0028 },
  { from: 0.63, to: 0.675, stands: 0.003 }, { from: 0.925, to: 1, stands: 0.0034 },
] as const;
/** the engraved length, between the two middle bands: the village's roofs, all the way round */
const FRIEZE = { from: 0.37, to: 0.615, roofs: 7 };

const smooth = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

/** How thick it is at a share of its length (m, its radius). */
const thickAt = (u: number): number => 0.0105 + 0.05 * u ** 1.5 + 0.02 * Math.max(0, u - 0.87) / 0.13;

const middle = (u: number, into: Vec3): Vec3 => {
  const a = u * CURVE.turn;
  return into.set(CURVE.r * Math.sin(a), CURVE.r * (1 - Math.cos(a)) * CURVE.flat, 0);
};

/** Where a point of the horn is: `u` along it, `round` it (rad, 0 the outside of its curve), `off` it (m). */
export function onHorn(u: number, round: number, off = 0, into = new Vec3()): Vec3 {
  const a = u * CURVE.turn, r = thickAt(u) + off;
  let ax = Math.cos(a), ay = Math.sin(a) * CURVE.flat;
  const long = Math.hypot(ax, ay);
  ax /= long; ay /= long;
  middle(u, into);
  into.x += ay * r * Math.cos(round);
  into.y -= ax * r * Math.cos(round);
  into.z += r * Math.sin(round);
  return into;
}

/** How deep the frieze is cut at a point of it (0 the horn's own face, 1 the bottom of a line): a row of gabled houses,
 *  a window lit in each, under a rayed sun, between two ruled lines. */
function cutAt(along: number, round: number): number {
  const rule = Math.max(line(along - 0.05, 0.02), line(along - 0.95, 0.02));
  const at = ((round / TAU + 1) % 1) * FRIEZE.roofs, x = at - Math.floor(at) - 0.5, y = along;
  const tall = 0.36 + 0.09 * Math.sin(Math.floor(at) * 2.4);
  const roof = Math.abs(x) < 0.4 ? line(y - (tall + 0.52 * (0.4 - Math.abs(x))), 0.026) : 0;
  const walls = y < tall && y > 0.12 ? line(Math.abs(x) - 0.33, 0.035) : 0;
  const ground = line(y - 0.13, 0.018);
  const pane = Math.abs(x) < 0.09 && y > 0.22 && y < 0.36 ? 1 : 0;
  // (between two roofs, a ray of the sun behind them)
  const ray = Math.abs(x) > 0.3 && y > tall + 0.13 && y < 0.88 ? line(((Math.abs(x) * 9 + y * 3) % 1) - 0.5, 0.2) : 0;
  return Math.max(rule, roof, walls, ground, pane, ray * 0.8);
}
const line = (off: number, half: number): number => 1 - smooth(half * 0.5, half, Math.abs(off));

/** A skin over the horn from one share of it to another, `off` it and coloured by point. */
function skin(from: number, to: number, along: number, round: number,
  shape: (u: number, a: number, k: number) => { off: number; tone: Color }): Geometry {
  const at: number[] = [], tones: number[] = [], uvs: number[] = [], faces: number[] = [];
  const p = new Vec3();
  for (let i = 0; i <= along; i++) {
    const k = i / along, u = lerp(from, to, k);
    for (let n = 0; n <= round; n++) {
      const a = TAU * n / round;
      const { off, tone } = shape(u, a, k);
      onHorn(u, a, off, p);
      at.push(p.x, p.y, p.z);
      tones.push(tone.r, tone.g, tone.b);
      uvs.push(n / round * 2, u * 5);
      if (!i || !n) continue;
      const c = i * (round + 1) + n, b = c - round - 1;
      faces.push(b - 1, c - 1, c, b - 1, c, b);
    }
  }
  const made = new Geometry();
  made.setAttribute('position', floats(at, 3));
  made.setAttribute('color', floats(tones, 3));
  made.setAttribute('uv', floats(uvs, 2));
  made.setIndex(faces);
  made.computeVertexNormals();
  // (the seam's two edges lit as one)
  const { normal } = made.attributes, one = new Vec3(), other = new Vec3();
  for (let i = 0; i <= along; i++) {
    const a = i * (round + 1), b = a + round;
    one.fromBufferAttribute(normal, a).add(other.fromBufferAttribute(normal, b)).normalize();
    for (const v of [a, b]) normal.setXYZ(v, one.x, one.y, one.z);
  }
  return made;
}

const TIP = new Color(0x2a1c14), HONEY = new Color(0xb98a52), CREAM = new Color(0xe2cfa4), INK = new Color(0x3a2415);

/** The horn's own colour: near black at its tip, honey, then cream to the bell, streaked along its grain. */
function grain(u: number, a: number, into: Color): Color {
  const streak = 0.5 + 0.5 * Math.sin(a * 9 + 2.2 * Math.sin(u * 7 + a * 2)) * Math.sin(a * 23 + u * 4);
  into.copy(TIP).lerp(HONEY, smooth(0.06, 0.34, u + 0.05 * streak)).lerp(CREAM, smooth(0.34, 0.8, u + 0.12 * (streak - 0.5)));
  return into.multiplyScalar(0.86 + 0.16 * streak);
}

export interface HornMats { bone: LitMaterial; brass: LitMaterial; leather: LitMaterial }
let mats: HornMats | null = null;
export function hornMats(): HornMats {
  if (mats) return mats;
  const hide = pbrMaterialMaps(driedHide(), 1, 1);
  return (mats = {
    bone: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.38, normalMap: hide.normalMap, side: DoubleSide }),
    brass: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.3, metalness: 0.85 }),
    leather: new LitMaterial({ color: 0x4a2c1a, roughness: 0.75 }),
  });
}

/** The horn. `near`: finely enough to be looked at from a hand's breadth; else as it's seen in a hand or over a gate.
 *  `worn` false: new, as the boy's father wore it; true, forty years under a cloth: its brass gone brown in the hollows. */
export function buildHorn(near: boolean, worn = true): Node {
  const M = hornMats(), horn = new Node();
  horn.name = 'homeward horn';
  const round = near ? 72 : 20, tone = new Color(), brass = new Color();
  const add = (g: Geometry, m: LitMaterial): Mesh => {
    const mesh = new Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    horn.add(mesh);
    return mesh;
  };
  const body = (from: number, to: number, along: number): void => {
    add(skin(from, to, along, round, (u, a) => {
      // (the rings a horn grows by, and the flutes down it)
      const ring = Math.sin(u * 95 + Math.sin(a * 2) * 0.6), flute = Math.sin(a * 7 + u * 3);
      return { off: 0.00035 * ring * smooth(0.2, 0.5, u) + 0.0003 * flute, tone: grain(u, a, tone).multiplyScalar(0.96 + 0.05 * ring) };
    }), M.bone);
  };
  body(0.03, FRIEZE.from, near ? 40 : 8);
  body(FRIEZE.to, 0.96, near ? 56 : 9);
  add(skin(FRIEZE.from, FRIEZE.to, near ? 96 : 10, near ? 280 : round, (u, a, k) => {
    const cut = near ? cutAt(k, a) : 0;
    return { off: -0.0009 * cut, tone: grain(u, a, tone).lerp(INK, 0.82 * cut + (near ? 0 : 0.16)) };
  }), M.bone);
  for (const [n, { from, to, stands }] of BANDS.entries()) {
    add(skin(from, to, near ? 22 : 5, round, (_u, a, k) => {
      const edge = Math.max(1 - smooth(0, 0.16, k), smooth(0.84, 1, k));
      // (a rolled edge each side, and a plait beaten between them)
      const plait = near ? 0.5 + 0.5 * Math.sin(a * 16 + (k - 0.5) * 7) * Math.sin(a * 16 - (k - 0.5) * 7) : 0.5;
      brass.setHex(0xd9a44c).multiplyScalar(worn ? 0.52 + 0.5 * Math.max(edge, plait) : 0.8 + 0.25 * plait);
      if (worn) brass.lerp(tone.setHex(0x5a6a4c), 0.22 * (1 - plait) * (1 - edge));
      const lip = n === 3 && k > 0.96 ? -0.002 : 0;
      return { off: stands * (0.55 + 0.45 * edge) + 0.0008 * plait * (1 - edge) + lip, tone: brass };
    }), M.brass);
  }
  // the mouthpiece's cup, and the dark down the bell
  const cup = shapes.torus(0.0125, 0.0042, near ? 12 : 6, near ? 40 : 14).rotateY(Math.PI / 2);
  add(tinted(cup, 0xe2b25c), M.brass);
  add(skin(0.8, 0.998, 8, round, (u) => ({ off: -0.0035, tone: tone.setHex(0x1a100a).lerp(HONEY, 0.35 * smooth(0.93, 1, u)) })), M.bone);
  // the strap: from the band by the mouth to the band by the bell, slack under it
  const from = onHorn(0.33, Math.PI, 0.004), to = onHorn(0.65, Math.PI, 0.004);
  const slack = new Vec3((from.x + to.x) / 2 - 0.045, (from.y + to.y) / 2 + 0.05, 0.02);
  const strap = shapes.tube(new shapes.CatmullRom3([from, slack.clone().lerp(from, 0.45), slack, slack.clone().lerp(to, 0.45), to]),
    near ? 40 : 10, 0.0042, near ? 8 : 4);
  add(strap, M.leather);
  for (const at of [from, to]) add(tinted(shapes.torus(0.0085, 0.0021, 6, near ? 20 : 8).translate(at.x, at.y, at.z), 0xd9a44c), M.brass);
  return horn;
}

function tinted(g: Geometry, hex: number): Geometry {
  const c = new Color(hex), n = g.attributes.position.count;
  g.setAttribute('color', floats(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
}
