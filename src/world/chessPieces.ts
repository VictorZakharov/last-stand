// The tavern chess table's pieces (world/chessTable.ts), a Staunton set made for its 4.6 cm squares. Each kind has its
// own outline, so it can be read at a glance from the seat and from straight above (Kenneth, of the first set, the
// Carved Chess Set's curio pieces scaled up: "we need better models for the chess pieces"; Victor, of the second:
// "Chess pieces are lame, especially knights, too big. Too sparkling"). From above: the pawn a ball, the rook a ring of
// battlements round a hollow top, the knight a horse's head with its mane down its back, the bishop a mitre with its
// slit, the queen a coronet of points round a ball, the king a cross. From the side the heights step up, pawn to king,
// the king about two squares tall as a tournament set's is, and each base fills a little over half its square, so
// neighbours stand well apart.
// Turned as a real set is (Kenneth, of the third: "Chess pieces need more detail as well please"; of its woods, "too
// shiny right now": they read as smooth plastic): each foot a plinth, a cushion and a bead, each stem a ring part way
// up and a collar of two discs under its head; the knight carved and not cut out flat, its mane swept locks down
// its neck and its ears pricked; the rook's battlements with real gaps between them; the bishop's slit a fine cut
// across its mitre. Their woods are boxwood and ebony with a waxed and not a polished finish, and grained: the bow's
// fine straight grain (`bowWood`, core/pbr.ts) up each piece as a turner's blank runs, tinted (in the curios' ivory,
// and in the plain colours after it, the room's candle and firelight went white and bloomed, and nothing told them
// for wood). The table's board is cut from the same grain (`chessWood`).
import { floats, Geometry, LitMaterial, Node, Outline, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { bowWood, pbrMaterialMaps } from '../core/textures';
import { part } from './decorKit';
import { woodTint } from './woodTint';
import { chessSkin } from './chessSkins';
import { knightHead } from './chessKnight';
import { glassPiece } from './chessGlass';
import type { Kind } from '../chess/rules';

/** More sides for the wider turned pieces. */
const ROUND = { pawn: 22, piece: 24 } as const;
/** The king's 31 mm foot fills two thirds of a 46 mm square. */
export const PIECE_SIZE = 1;
/** how long a tile of the grain is up a piece (m, before `PIECE_SIZE`): round it, a tile is a turn, its 48 fine lines
 *  a millimetre or so apart on a foot (core/pbr.ts `bowWood`), as boxwood's and ebony's close grain is */
const GRAIN = 0.07;

// The grain map runs from 0.38 to 0.52. Bring its smoothest fibres up to
// a satin finish on the pieces and nearly matte on the playing surface.
const WAX = { piece: 1.91, board: 2.4, env: 0.075, relief: 0.16 } as const;

/** the grain the table's woods are tinted from: the bow's maps at the repeat the ranger's bow and every room's door
 *  take them (world/doorLook.ts), so neither the set nor the board makes a texture (or a kind of material) of its
 *  own. (Not the rooms' oak, `Mats.oak`: a weathered grey-brown, its pale under a white tint a mid brown, so no
 *  boxwood or maple could be tinted from it.) */
let grained: LitMaterial | null = null;

/** The table's grained wood in `tone` (the grain's own colour a neutral grey, 0.8 and its latewood 0.56: a tone is
 *  near the colour wanted over 0.8), waxed to `rough` (`WAX`). One material a tone and roughness, made once. */
export function chessWood(tone: number, rough: number = WAX.board): LitMaterial {
  grained ??= new LitMaterial({ ...pbrMaterialMaps(bowWood(), 1, WAX.relief), envMapIntensity: WAX.env });
  return woodTint(grained, tone, rough);
}

/** the set's two woods: a pale boxwood and an ebony, a little grain showing in each */
function chessWoods() {
  // The candle already lights the pale end grain. A matte wax keeps the rounded
  // pawn heads and collars from catching a bright rim in the seated view.
  return { light: chessWood(0xeadfc7, WAX.board), dark: chessWood(0x241719, WAX.piece) };
}

/** A point of a profile: (radius, height) from the middle of the foot up, or (forward, up) of a cut outline (m). */
type Pt = readonly [number, number];
/** where in the grain a piece is turned from: its uvs moved by these */
interface GrainAt { u: number; v: number }

/** `n` points round an arc about (`cx`, `cy`) `r` out, from angle `a0` to `a1` (degrees, from outward toward up). */
function arc(cx: number, cy: number, r: number, a0: number, a1: number, n: number): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
  });
}

/** A Staunton foot `R` across its plinth (its heights a rook's, 1.45 cm across, scaled with it): the plinth's eased
 *  edge, a groove, the cushion swelling over it, a fillet and a bead, ending 0.68 cm up at the cove into the stem. */
function foot(R: number): Pt[] {
  const k = R / 0.0145;
  return [
    [0, 0], [R - 0.0005 * k, 0], [R, 0.0005 * k], [R, 0.0017 * k],
    ...arc(R - 0.0021 * k, 0.0034 * k, 0.0015 * k, -40, 110, 4),
    [R - 0.003 * k, 0.005 * k], [R - 0.003 * k, 0.0055 * k],
    ...arc(R - 0.0036 * k, 0.0061 * k, 0.0007 * k, -60, 80, 3),
  ];
}

/** A ring turned round a stem `stem` out, `r` out at its middle, `y` up. */
const ring = (stem: number, r: number, y: number): Pt[] =>
  [[stem, y - 0.0009], [r - 0.0002, y - 0.0005], [r, y], [r - 0.0002, y + 0.0005], [stem - 0.0001, y + 0.0009]];

/** A collar of two discs from `y` up: a broad one `r` out, its edge rounded, and a narrow one `r2` over it, the stem
 *  `stem` out under it and the neck `neck` out over it. */
const collar = (stem: number, r: number, r2: number, neck: number, y: number): Pt[] => [
  [stem, y], [r - 0.0004, y + 0.0011], [r, y + 0.0018], [r - 0.0003, y + 0.0026], [r2 - 0.0008, y + 0.0032],
  [r2, y + 0.0037], [r2, y + 0.0043], [neck, y + 0.0049],
];

/** the bishop's mitre (`mitre`): its radius, how much taller than round, its middle's height and how much it's drawn
 *  in toward its point; its slit, a cut `wide` across, down across its front (`slope` down a unit across) and back
 *  into it (rising `rise` a unit back) through a point `up` over the mitre's middle and `out` in front of it, as deep
 *  as `deep` past that point (a Staunton bishop's: about half way through), its edge `proud` of the surface */
const MITRE = {
  r: 0.0078, tall: 1.5, y: 0.0525, point: 0.22,
  slit: { wide: 0.0016, slope: 0.85, rise: 0.25, up: 0.0022, out: 0.0016, deep: 0.0016, proud: 0.00022 },
} as const;

/** The bishop's mitre: an egg 0.78 cm round and half again as tall about 5.25 cm up, drawn in to a point at its top
 *  (`MITRE.point`), from its neck over the collar to under the bead. */
function mitre(): Pt[] {
  return [-62, -40, -18, 4, 26, 46, 64].map((deg) => {
    const a = (deg * Math.PI) / 180, s = Math.sin(a);
    return [MITRE.r * Math.cos(a) * (1 - MITRE.point * Math.max(0, s)), MITRE.y + MITRE.r * MITRE.tall * s] as const;
  });
}

/** The turned body of each kind: (radius, height) from the middle of its foot up (m). The heights and the feet are
 *  the last set's (the board's glides and catches go by them), its stems and heads turned finer. */
const BODY: Record<Kind, readonly Pt[]> = {
  // (a short stem, a collar, and the head a ball on a neck: 0.78 cm round about 3.65 cm up, as before)
  p: [...foot(0.0125), [0.008, 0.0072], [0.0066, 0.01], [0.0056, 0.015], [0.0049, 0.0212],
    ...collar(0.0049, 0.0086, 0.0062, 0.0046, 0.0228), [0.0044, 0.029], ...arc(0, 0.0365, 0.0078, -58, 90, 7)],
  // (a stout tower, a ring under its turret, the turret flaring to its wall; the wall's rim the battlements stand on,
  // `MERLON`, the floor inside it sunk below)
  r: [...foot(0.0145), [0.01, 0.0078], [0.0094, 0.0098], [0.0091, 0.014], [0.009, 0.023], [0.0093, 0.0285],
    ...ring(0.0093, 0.0104, 0.0303), [0.0098, 0.0335], [0.011, 0.0362], [0.0119, 0.0378], [0.0121, 0.0388],
    [0.0121, 0.0451], [0.0118, 0.0455], [0.0083, 0.0455], [0.0081, 0.0451], [0.0081, 0.042], [0, 0.0418]],
  // (the base alone, a ring round its top: the horse's head stands on it, `knightHead`)
  n: [...foot(0.0145), [0.0112, 0.008], [0.0114, 0.0097], [0.011, 0.0111], [0.0098, 0.0117], [0, 0.0117]],
  // (a tall stem, a ring part way up, a collar; the mitre over it rising to a point, a bead on its tip)
  b: [...foot(0.0135), [0.009, 0.0075], [0.0075, 0.01], [0.0064, 0.015], [0.0058, 0.0205],
    ...ring(0.0058, 0.0063, 0.0222), [0.0053, 0.03], [0.0051, 0.0352],
    ...collar(0.0051, 0.0096, 0.0074, 0.0052, 0.0358), ...mitre(), [0.0009, 0.0639],
    ...arc(0, 0.0661, 0.0024, -50, 90, 5)],
  // (a tall stem, a ring, a collar, a cup flaring to the coronet's rim, a low dome inside it and a ball on the dome)
  q: [...foot(0.015), [0.0104, 0.0082], [0.0088, 0.0108], [0.0074, 0.016], [0.0066, 0.0238],
    ...ring(0.0066, 0.0073, 0.0258), [0.0062, 0.035], [0.0057, 0.0428],
    ...collar(0.0057, 0.0104, 0.0078, 0.006, 0.0434),
    [0.0064, 0.054], [0.0074, 0.0585], [0.009, 0.0625], [0.0104, 0.065], [0.011, 0.0658], [0.0108, 0.0668],
    [0.0098, 0.067], [0.0086, 0.0668], [0.007, 0.0676], [0.0046, 0.0689], [0.0024, 0.0697],
    ...arc(0, 0.0731, 0.0036, -68, 90, 6)],
  // (the queen's, taller, its cup closed by a domed cap, a little collar on the cap the cross stands in)
  k: [...foot(0.0155), [0.0108, 0.0086], [0.0092, 0.0112], [0.0077, 0.017], [0.0069, 0.0262],
    ...ring(0.0069, 0.0076, 0.0279), [0.0065, 0.039], [0.006, 0.0476], ...collar(0.006, 0.011, 0.0082, 0.0063, 0.0482),
    [0.0067, 0.06], [0.0078, 0.0645], [0.0094, 0.0685], [0.0108, 0.0708], [0.0113, 0.0716], [0.0111, 0.0726],
    [0.01, 0.073], [0.009, 0.0738], [0.0074, 0.0752], [0.0052, 0.0766], [0.0036, 0.0771], [0.0036, 0.0779],
    [0.0026, 0.0784], [0, 0.0786]],
};

/** the rook's battlements: how many, from what radius to what on the rim, from its top (`BODY.r`) up how high, and
 *  how much of each pitch round is a merlon (the rest a gap down to the rim: the old five boxes stood on a solid rim,
 *  no gap between them seen from the seat) */
const MERLON = { n: 6, inner: 0.0081, outer: 0.0121, base: 0.0455, high: 0.0051, fill: 0.6 } as const;
/** the queen's coronet: how many points, on what radius, their foot's height, each a cone `wide` round and `high`
 *  tall, a bead `bead` round on its tip (eight beads 2.4 mm round before, read as a ring of marbles) */
const CORONET = { n: 8, r: 0.0097, y: 0.066, wide: 0.00265, high: 0.0065, bead: 0.00145 } as const;
/** the king's cross, a cross pattée: its middle's height, how far its arms reach up, down and to each side, how wide
 *  they are at the middle and at their ends, how thick it is and its edges' round (two square bars 3.6 mm thick
 *  before) */
const CROSS = { y: 0.0866, up: 0.0077, down: 0.009, side: 0.0072, waist: 0.0016, end: 0.0028, thick: 0.0031,
  ease: 0.0003 } as const;

/** how many pieces have been made: each turned from its own place in the grain, so no two of a kind match */
let made = 0;

/** A piece of kind `k`, `white` or black, standing on its node's origin, a knight looking along +z. */
export function chessPiece(k: Kind, white: boolean, enamel?: { body: LitMaterial; trim: LitMaterial }): Node {
  const skin = enamel ? undefined : chessSkin();
  const W = skin ? { light: skin.white, dark: skin.black } : chessWoods();
  const mat = enamel?.body ?? (white ? W.light : W.dark);
  const cut = enamel?.trim ?? (white ? W.dark : W.light);
  const inset = enamel?.trim ?? skin?.jewels?.[white ? 0 : 1] ?? (white ? W.dark : skin?.trim ?? W.light);
  const band = enamel?.trim ?? skin?.trim ?? chessWood(white ? 0xa66b3e : 0xa17142);
  const at = new Node();
  at.scale.setScalar(PIECE_SIZE);
  if (skin?.clear) {
    glassPiece(at, k, skin.clear, mat);
    return at;
  }
  const grain: GrainAt = { u: (made * 0.618034) % 1, v: (made * 0.414214) % 1 };
  made++;
  part(at, turnedWood(BODY[k], k === 'p' ? ROUND.pawn : ROUND.piece, grain), mat);
  // A fine contrasting bead on the plinth separates each base from its
  // own colour square. Odo's settings carry a coloured stone on each face.
  const radius = BODY[k][2][0];
  part(at, turnedWood(ring(radius - 0.0003, radius + 0.00025, 0.00155), ROUND.piece, grain), skin?.trim ?? cut);
  if (skin?.jewels && k !== 'p') {
    for (const side of [-1, 1]) {
      part(at, shapes.sphere(0.0025, 8, 5).scale(1, 1, 0.65), skin.jewels[white ? 0 : 1],
        [0, 0.0042, side * (radius - 0.0012)]);
    }
  }
  // Cut a second line under the head, picking out the narrow neck in shadow.
  const [rim, height] = {
    p: [0.00876, 0.0246], r: [0.01226, 0.039], n: [0.01159, 0.0094],
    b: [0.00978, 0.0376], q: [0.01058, 0.0452], k: [0.0112, 0.05],
  }[k];
  part(at, turnedWood(ring(rim - 0.0008, rim, height), ROUND.piece, grain), band);
  if (k === 'r') {
    // Recessed parapet floor and tall narrow windows under each merlon.
    part(at, shapes.cylinder(0.0081, 0.0081, 0.00045, 24), enamel ? W.dark : band, [0, 0.042, 0]);
    if (enamel) part(at, turnedWood(ring(.0064, .0074, .043), ROUND.piece, grain), band);
    const pitch = (Math.PI * 2) / MERLON.n, half = (pitch * MERLON.fill) / 2;
    for (let i = 0; i < MERLON.n; i++) {
      const a = i * pitch;
      part(at, shapes.sphere(0.001, 8, 5).scale(1.05, 3.4, 0.56), band,
        [0.009 * Math.sin(a), 0.023, 0.009 * Math.cos(a)], [0, a, 0]);
      part(at, arcBlock(MERLON.inner, MERLON.outer, MERLON.base, MERLON.base + MERLON.high, a - half, a + half, 3,
        grain), mat);
    }
  } else if (k === 'n') {
    // The mane dominates the near rank. Keep Odo's gold and silver distinct
    // even when just the back of a knight is visible.
    const mane = enamel || skin?.jewels || skin?.owner === 'home' ? mat : chessWood(white ? 0xeace9d : 0x422828);
    knightHead(at, mat, mane, inset, skin?.jewels ? skin.frame : W.dark);
  } else if (k === 'b') {
    // Carry the diagonal around to the back so the player can read both mitres.
    part(at, mitreSlit(grain), inset);
    part(at, mitreSlit(grain).rotateY(Math.PI), inset);
  } else if (k === 'q') {
    for (let i = 0; i < CORONET.n; i++) {
      const a = ((i + 0.5) / CORONET.n) * Math.PI * 2, x = Math.sin(a) * CORONET.r, z = Math.cos(a) * CORONET.r;
      part(at, grainUV(shapes.cone(CORONET.wide, CORONET.high, 6), 1, grain), mat,
        [x, CORONET.y + CORONET.high / 2, z]);
      part(at, grainUV(shapes.sphere(CORONET.bead, 6, 4), 1, grain), inset, [x, CORONET.y + CORONET.high, z]);
    }
  } else if (k === 'k') {
    part(at, kingCross(grain), mat);
    for (const s of [-1, 1]) {
      part(at, asIndexed(shapes.octahedron(0.00225)), inset, [0, CROSS.y, s * 0.0017]);
    }
    part(at, turnedWood(ring(0.0104, 0.0115, 0.0719), ROUND.piece, grain), band);
  }
  return at;
}

/** A lathe of `profile`, `sides` round, its grain up it: a tile round it, and up it a tile each `GRAIN` of its
 *  length, from `grain` (a lathe's own uvs stretch a tile up the profile by its points, not by their length). */
function turnedWood(profile: readonly Pt[], sides: number, grain: GrainAt): Geometry {
  const geo = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), sides);
  const along = [0];
  for (let j = 1; j < profile.length; j++) {
    along.push(along[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  }
  const uv = geo.getAttribute('uv');
  for (let i = 0; i <= sides; i++) {
    for (let j = 0; j < profile.length; j++) {
      uv.setXY(i * profile.length + j, i / sides + grain.u, along[j] / GRAIN + grain.v);
    }
  }
  return geo;
}

/** `geo`'s uvs scaled by `scale` (by 1 / `GRAIN` where they're in metres) and moved to `grain`. */
function grainUV(geo: Geometry, scale: number, grain: GrainAt): Geometry {
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * scale + grain.u, uv.getY(i) * scale + grain.v);
  return geo;
}

/** An extruded geometry (unindexed, its lids and sides in groups) made one the merges take with the lathes: indexed,
 *  an index a corner, no groups (`drawSet` merges a piece's parts by their kind of geometry too: one an index apart
 *  was a draw more a wood). */
function asIndexed(geo: Geometry): Geometry {
  geo.clearGroups();
  geo.setIndex(Array.from({ length: geo.getAttribute('position').count }, (_, i) => i));
  return geo;
}

type P3 = readonly [number, number, number];

/** A mesh built face by face, a face's corners its own (so its edges are sharp), each face wound to face its normal:
 *  the rook's merlons here, and the board's frame and letters (world/chessTable.ts). */
export class Facets {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly uvs: number[] = [];
  private readonly index: number[] = [];

  /** a corner at `p` facing `n`, at `uv` in the map: its index */
  corner(p: P3, n: P3, uv: readonly [number, number]): number {
    this.pos.push(...p);
    this.nor.push(...n);
    this.uvs.push(...uv);
    return this.pos.length / 3 - 1;
  }

  /** a triangle of corners `a`, `b`, `c`, wound so its front faces `facing` */
  triangle(a: number, b: number, c: number, facing: P3): void {
    const p = this.pos;
    const e = [0, 1, 2].map((i) => p[b * 3 + i] - p[a * 3 + i]), f = [0, 1, 2].map((i) => p[c * 3 + i] - p[a * 3 + i]);
    const along = (e[1] * f[2] - e[2] * f[1]) * facing[0] + (e[2] * f[0] - e[0] * f[2]) * facing[1]
      + (e[0] * f[1] - e[1] * f[0]) * facing[2];
    this.index.push(...(along >= 0 ? [a, b, c] : [a, c, b]));
  }

  /** a quad of corners `a`, `b`, `c`, `d` in order round it, wound so its front faces `facing` */
  quad(a: number, b: number, c: number, d: number, facing: P3): void {
    this.triangle(a, b, c, facing);
    this.triangle(a, c, d, facing);
  }

  /** what's been built, as one geometry (positions, normals, uvs; indexed) */
  geometry(): Geometry {
    const geo = new Geometry();
    geo.setAttribute('position', floats(this.pos, 3));
    geo.setAttribute('normal', floats(this.nor, 3));
    geo.setAttribute('uv', floats(this.uvs, 2));
    geo.setIndex(this.index);
    return geo;
  }
}

/** A block of a ring wall from radius `ri` to `ro` and height `y0` to `y1`, from angle `a0` round to `a1` (rad, from
 *  +z toward +x, as a lathe's) in `steps`: its outside, its inside, its top and its two ends (a rook's merlon). */
function arcBlock(ri: number, ro: number, y0: number, y1: number, a0: number, a1: number, steps: number,
  grain: GrainAt): Geometry {
  const F = new Facets(), turn = (a: number) => a / (Math.PI * 2) + grain.u, up = (y: number) => y / GRAIN + grain.v;
  for (let s = 0; s < steps; s++) {
    const a = a0 + ((a1 - a0) * s) / steps, b = a0 + ((a1 - a0) * (s + 1)) / steps, m = (a + b) / 2;
    for (const [r, side] of [[ro, 1], [ri, -1]] as const) {
      const n = (t: number): P3 => [Math.sin(t) * side, 0, Math.cos(t) * side];
      const at = (t: number, y: number): P3 => [Math.sin(t) * r, y, Math.cos(t) * r];
      F.quad(F.corner(at(a, y0), n(a), [turn(a), up(y0)]), F.corner(at(b, y0), n(b), [turn(b), up(y0)]),
        F.corner(at(b, y1), n(b), [turn(b), up(y1)]), F.corner(at(a, y1), n(a), [turn(a), up(y1)]), n(m));
    }
    const top = (t: number, r: number) => F.corner([Math.sin(t) * r, y1, Math.cos(t) * r], [0, 1, 0], [turn(t), up(r)]);
    F.quad(top(a, ri), top(a, ro), top(b, ro), top(b, ri), [0, 1, 0]);
  }
  for (const [t, side] of [[a0, -1], [a1, 1]] as const) {
    const n: P3 = [Math.cos(t) * side, 0, -Math.sin(t) * side];
    const at = (r: number, y: number) =>
      F.corner([Math.sin(t) * r, y, Math.cos(t) * r], n, [r / GRAIN + grain.u, up(y)]);
    F.quad(at(ri, y0), at(ro, y0), at(ro, y1), at(ri, y1), n);
  }
  return F.geometry();
}

/** The bishop's mitre's radius at height `y` (on its profile: the mitre and the bead over it). */
function mitreRadius(y: number): number {
  const profile = BODY.b.filter(([, h]) => h >= MITRE.y - MITRE.r * MITRE.tall * 0.95);
  if (y <= profile[0][1]) return profile[0][0];
  for (let j = 1; j < profile.length; j++) {
    const [r0, y0] = profile[j - 1], [r1, y1] = profile[j];
    if (y <= y1) return y1 > y0 ? r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) : Math.max(r0, r1);
  }
  return 0;
}

/**
 * The bishop's slit (`MITRE.slit`), the cut across its mitre's front: the mitre's own section in the cut's plane, as
 * deep as the cut goes, a hair proud of its surface and `wide` thick, so only its edge shows, a fine line where the cut
 * meets the surface round the front and the sides (the old slit, a little box set into the mitre, read as a bar stuck
 * on it).
 */
function mitreSlit(grain: GrainAt): Geometry {
  const S = MITRE.slit;
  const unit = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  // (along the cut across the front, back into the mitre square to that, and the cut's plane's normal)
  const d = unit([1, -S.slope, 0]);
  const back = [0, S.rise, -1], de = back[0] * d[0] + back[1] * d[1] + back[2] * d[2];
  const e = unit(back.map((x, i) => x - de * d[i]));
  const n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
  const o = [0, MITRE.y + S.up, S.out];
  const inside = (p: number[]) => Math.hypot(p[0], p[2]) < mitreRadius(p[1]);
  // (the section's edge, a ray from its middle each way round in the plane: where it leaves the mitre, a hair past)
  const edge: Pt[] = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const way = [0, 1, 2].map((j) => c * d[j] + s * e[j]);
    let lo = 0, hi = MITRE.r * MITRE.tall * 2;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (inside(o.map((x, j) => x + way[j] * mid))) lo = mid;
      else hi = mid;
    }
    edge.push([c * (lo + S.proud), s * (lo + S.proud)]);
  }
  // (only as deep as the cut goes: the section clipped where it reaches `deep` back from its middle)
  const cutBack: Pt[] = [];
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length], inP = p[1] <= S.deep, inQ = q[1] <= S.deep;
    if (inP) cutBack.push(p);
    if (inP !== inQ) cutBack.push([p[0] + ((q[0] - p[0]) * (S.deep - p[1])) / (q[1] - p[1]), S.deep]);
  });
  const geo = shapes.extrude(outlineOf(cutBack), { depth: S.wide, bevelEnabled: false });
  // (laid into the cut's plane: x along it, y back into the mitre, z across the cut)
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i) - S.wide / 2;
    pos.setXYZ(i, o[0] + x * d[0] + y * e[0] + z * n[0], o[1] + x * d[1] + y * e[1] + z * n[1],
      o[2] + x * d[2] + y * e[2] + z * n[2]);
  }
  geo.computeVertexNormals();
  return asIndexed(grainUV(geo, 1 / GRAIN, grain));
}

/** The king's cross, a cross pattée (`CROSS`), its arms flaring to their ends, square to the board (so from above it
 *  reads as a cross and not as an X), its edges eased. */
function kingCross(grain: GrainAt): Geometry {
  const { up, down, side, waist: w, end: e } = CROSS;
  const geo = shapes.extrude(outlineOf([[-e, -down], [e, -down], [w, -w], [side, -e], [side, e], [w, w], [e, up],
    [-e, up], [-w, w], [-side, e], [-side, -e], [-w, -w]]), {
    depth: CROSS.thick, bevelEnabled: true, bevelThickness: CROSS.ease, bevelSize: CROSS.ease * 0.6, bevelSegments: 1,
  });
  geo.translate(0, CROSS.y, -CROSS.thick / 2);
  geo.computeVertexNormals();
  return asIndexed(grainUV(geo, 1 / GRAIN, grain));
}

/** An outline through `points`, closed. */
function outlineOf(points: readonly Pt[]): Outline {
  const outline = new Outline();
  points.forEach(([u, v], i) => (i === 0 ? outline.moveTo(u, v) : outline.lineTo(u, v)));
  outline.closePath();
  return outline;
}
