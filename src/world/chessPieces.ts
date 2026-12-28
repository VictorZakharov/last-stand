// The tavern chess table's pieces (world/chessTable.ts), a Staunton set made for its 4.6 cm squares. Each kind has its
// own outline, so it can be read at a glance from the seat and from straight above (Kenneth, of the first set, the
// Carved Chess Set's curio pieces scaled up: "we need better models for the chess pieces"; Victor, of the second:
// "Chess pieces are lame, especially knights, too big. Too sparkling"). From above: the pawn a ball, the rook a ring of
// battlements round a hollow top, the knight a horse's head with its mane down its back, the bishop a mitre with its
// tip, the queen a crown of points round a ball, the king a cross. From the side the heights step up, pawn to king,
// the king about two squares tall as a tournament set's is, and each base fills a little over half its square, so
// neighbours stand well apart.
// Turned as a real set is (Kenneth, of the third: "Chess pieces need more detail as well please"; of its woods, "too
// shiny right now"): each foot a plinth, a step and a cushion, each stem a sweep up to a collar of two discs, every
// moulding cut with its own normals and its hollows dark (chessTurning.ts); the knight's head carved whole
// (chessKnight.ts); the bishop's mitre sawn (chessMitre.ts); the rook's battlements blocks bent round its wall; the
// queen's crown scalloped. Their woods are boxwood and ebony, waxed to a satin, in a cabinet maker's close grain
// (`turnery`, core/pbr.ts) running up each piece as a turner's blank does. Boxwood is a warm tan: in the pale ivories
// before it, the room's candle and firelight took it to white and it bloomed. The table's board is cut from the same
// grain (`chessWood`). The king's cross, the queen's ball and the bishop's tip are the other side's wood.
import { floats, Geometry, LitMaterial, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { turnery, pbrMaterialMaps } from '../core/textures';
import { part } from './decorKit';
import { woodTint } from './woodTint';
import { chessSkin } from './chessSkins';
import { horseHead } from './chessKnight';
import { glassPiece } from './chessGlass';
import { Turning, turnedWood, waxed, type GrainAt, type Mm, type Patina } from './chessTurning';
import { cutMitre } from './chessMitre';
import type { Kind } from '../chess/rules';

/** How many sides each kind is turned with: eight pawns stand in the front rank, the taller pieces' rims are wider. */
const ROUND: Record<Kind, number> = { p: 24, n: 32, b: 28, r: 32, q: 32, k: 32 };
/** The king's 31 mm foot fills two thirds of a 46 mm square. */
export const PIECE_SIZE = 1;

/** how rough each is waxed, a share of the grain's own (`turnery`, 0.44): the pieces a hand-rubbed satin, the board
 *  duller under them; how much of the room they mirror, and how deep the grain stands */
const WAX = { piece: 1.15, board: 1.9, env: 0.05, relief: 0.12 } as const;

/** the grain every wood of the table's is tinted from (`turnery` in core/pbr.ts) */
let grained: LitMaterial | null = null;

/** The table's grained wood in `tone` (the grain's own colour is a pale grey, 0.8 or so: a tone is near
 *  the colour wanted over 0.8), waxed to `rough` (`WAX`). One material a tone and roughness, made once. */
export function chessWood(tone: number, rough: number = WAX.board): LitMaterial {
  grained ??= new LitMaterial({ ...pbrMaterialMaps(turnery(), 1, WAX.relief), envMapIntensity: WAX.env });
  return woodTint(grained, tone, rough);
}

/** the set's own woods, waxed and hand-rubbed, their hollows and arrises in their colours (`Patina`) */
let woods: { light: LitMaterial; dark: LitMaterial; brass: LitMaterial } | null = null;
function chessWoods(): NonNullable<typeof woods> {
  const waxedWood = (tone: number): LitMaterial => {
    const wood = chessWood(tone, WAX.piece).clone();
    wood.vertexColors = true;
    wood.clearcoat = 0.35;
    wood.clearcoatRoughness = 0.34;
    return wood;
  };
  return (woods ??= { light: waxedWood(0xe4c391), dark: waxedWood(0x38231a),
    brass: new LitMaterial({ color: 0xb98c4a, metalness: 0.75, roughness: 0.5, envMapIntensity: 0.4, vertexColors: true }) });
}
/** What gathers in each wood's hollows, as shares of its colour, and how much paler its arrises are rubbed. */
const PATINA: Record<'light' | 'dark', Patina> = {
  light: { hollow: [0.3, 0.17, 0.09], edge: 0.1 },
  dark: { hollow: [0.2, 0.17, 0.16], edge: 0.5 },
};

/** A Staunton foot `R` across its plinth: a chamfered plinth, a step in from it, the cushion, and a fillet the stem
 *  sweeps up from, 6.65 mm up. */
const foot = (R: number): Turning => new Turning(0, 0).to(R - 0.7, 0).to(R, 0.7).to(R, 2.5).to(R - 0.55, 3.05)
  .to(R - 1.45, 3.05).bead(R - 2.4, 5.95, 1.25, 4).to(R - 3.2, 5.95).to(R - 3.2, 6.65);

/** A collar on a stem `stem` out, from `y` up 5.1 mm: a cove out to a round-edged disc `r` out, and a ring `r2` out
 *  standing on it, up to a neck `neck` out. */
const collar = (t: Turning, stem: number, r: number, r2: number, y: number, neck: number): Turning =>
  t.sweep([stem, y + 0.75], [r - 2.6, y + 0.5], r - 0.85, y + 1.1, 3).bead(r - 0.85, y + 2.6, 0.85, 4)
    .to(r2 + 0.15, y + 3.2).to(r2, y + 3.45).bead(r2, y + 4.75, 0.6, 3).to(neck, y + 5.1);

/** The turned body of each kind (mm). The heights and the feet are the first set's: the board's glides and catches go
 *  by them. */
const BODY: Record<Kind, Turning> = {
  // a short stem, a collar and a ball
  p: collar(foot(12.5).sweep([6.3, 7.7], [5.1, 12.6], 4.5, 21.2, 6), 4.5, 8.7, 5.9, 21.2, 4.5)
    .sweep([4.2, 27.4], [4.2, 28.9], 4.75, 29.9, 3).ball(36.4, 8, 90, 8),
  // a stout tower, a ring under its turret, a line cut round the turret; the wall the battlements stand on, the floor
  // sunk inside it
  r: foot(14.5).sweep([8.6, 9.4], [7.5, 23], 9.7, 31.7, 8).bead(9.9, 33.7, 0.95, 4).to(9.6, 34)
    .sweep([9.6, 36.4], [11.7, 36.6], 12, 38.6, 5).to(12.2, 39.1).to(12.2, 40.2).to(11.75, 40.5).to(11.75, 40.9)
    .to(12.2, 41.2).to(12.2, 45.2).to(11.9, 45.5).to(8.4, 45.5).to(8.1, 45.2).to(8.1, 42.4)
    .sweep([7.6, 41.2], [3, 40.8], 0, 40.8, 4),
  // the horse's base alone, a ring round its top (`horseHead`)
  n: foot(14.5).sweep([10.3, 7.5], [10.4, 8.4], 11, 8.8, 4).bead(11, 10.5, 0.75, 4).to(10.2, 11).to(0, 11.1),
  // a tall stem and a collar (the mitre is cut apart: `MITRE`)
  b: collar(foot(13.5).sweep([7, 7.9], [5.8, 15.5], 4.9, 33.2, 7), 4.9, 9.8, 7, 33.2, 4.9)
    .sweep([4.6, 39.1], [4.7, 40.2], 5.4, 41, 3),
  // a tall stem, a collar, a cup flaring to its rim, a bowl sunk in it and a ball standing out of that (its points:
  // `coronet`)
  q: collar(foot(15).sweep([8.3, 8.3], [6.9, 18.5], 5.7, 42.3, 8), 5.7, 10.7, 7.9, 42.3, 5.9)
    .sweep([5.8, 53], [7.3, 60.6], 10.2, 64.3, 7).bead(10.4, 66.1, 0.75, 4).to(9.2, 66.3)
    .sweep([8.4, 65], [6.8, 65], 5.2, 66.6, 4).sweep([4.2, 67.6], [2.8, 68.3], 2.3, 69.4, 3).to(0, 69.5),
  // the queen's, taller, closed by a domed cap with a ring on it the cross stands in
  k: collar(foot(15.5).sweep([8.8, 8.5], [7.4, 19.5], 6.1, 46.7, 8), 6.1, 11.2, 8.3, 46.7, 6.3)
    .sweep([6.2, 58], [7.9, 66.6], 10.8, 70.1, 7).bead(10.9, 71.9, 0.8, 4).to(9.9, 72.2).to(9.9, 72.8)
    .sweep([9.5, 75], [6.4, 76.3], 4, 76.9, 5).bead(3.7, 78.5, 0.7, 4).to(2.4, 78.8).to(0, 78.9),
};
/** the bishop's mitre and the bead on its tip, turned on over its neck and its cut sawn (world/chessMitre.ts) */
const MITRE = new Turning(5.4, 41).sweep([10.7, 45.6], [8.3, 55], 1.9, 63.4, 11);
const TIP = new Turning(1.9, 63.4).to(1.65, 63.9).ball(65.8, 2.5, 90, 7);
/** the ball in the queen's crown */
const ORB = new Turning(2.3, 69.4).ball(72.2, 3.6, 90, 8);

/** the rook's battlements: how many, their middles' radius, and each one's width round, height and thickness, their
 *  foot on the wall and their edges' round (mm) */
const MERLON = { n: 6, r: 10.15, wide: 7, high: 5.6, deep: 4, foot: 45.1, round: 0.6 } as const;
/** the queen's coronet: how many points, its wall's radii at its foot and its points' tips, how high its valleys and
 *  its points stand, and how thick it is (mm) */
const CORONET = { n: 8, foot: [10.3, 65.7], tip: 11.7, valley: 67.6, point: 71.2, thick: 2.3, steps: 8 } as const;
/** the king's cross, a cross pattée: its middle's height, how far its arms reach up, down, to each side and before
 *  and behind, how wide
 *  they are at the middle and at their ends, how far their ends bow out, how thick it is and its edges' round (mm) */
const CROSS = { y: 86.4, up: 7.5, down: 8.6, side: 7, back: 5.6, waist: 1.45, end: 3.05, bow: 0.55, thick: 3.5, ease: 0.55 } as const;

// The cut, ambient shading and wear are identical for every piece of a
// kind and finish. Keep the unplaced geometry and vary the grain per copy.
const turnings = new Map<Patina, Map<Kind, [Geometry, Geometry]>>();
function blanks(k: Kind, patina: Patina, grain: GrainAt): [Geometry, Geometry] {
  let kinds = turnings.get(patina);
  if (!kinds) turnings.set(patina, kinds = new Map());
  let pair = kinds.get(k);
  if (!pair) {
    const R = BODY[k].cuts[2][0][0], sides = ROUND[k], origin = { u: 0, v: 0 };
    pair = [
      turnedWood(BODY[k], sides, origin, patina, k === 'b' ? MITRE.cuts : k === 'n' ? HORSE_STANDS : []),
      turnedWood(new Turning(R - 1.7, 3).bead(R - 1.7, 3.75, 0.62, 3), sides, origin, patina),
    ];
    kinds.set(k, pair);
  }
  const copy = (template: Geometry): Geometry => {
    const geo = template.clone(), uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + grain.u, uv.getY(i) + grain.v);
    return geo;
  };
  return [copy(pair[0]), copy(pair[1])];
}

/** how many pieces have been made: each turned from its own place in the grain, so no two of a kind match */
let made = 0;

/** A piece of kind `k`, `white` or black, standing on its node's origin, a knight looking along +z. */
export function chessPiece(k: Kind, white: boolean, enamel?: { body: LitMaterial; trim: LitMaterial }): Node {
  const skin = enamel ? undefined : chessSkin();
  const own = skin || enamel ? null : chessWoods();
  const mat = enamel?.body ?? (skin ? (white ? skin.white : skin.black) : white ? own!.light : own!.dark);
  const at = new Node();
  at.scale.setScalar(PIECE_SIZE);
  if (skin?.clear) {
    glassPiece(at, k, skin.clear, mat);
    return at;
  }
  // (the king's cross, the ball in the queen's crown and the bishop's tip are of the other side's wood, as the old
  // Russian sets have them: straight from above, a boxwood king and bishop were two pale discs)
  const two = own ? { white: own.light, black: own.dark } : skin?.owner === 'home' ? skin : null;
  const finial = two ? (white ? two.black : two.white) : mat;
  const trim = enamel?.trim ?? skin?.trim ?? own!.brass;
  const stone = skin?.jewels?.[white ? 0 : 1];
  const patina = PATINA[white || enamel ? 'light' : 'dark'];
  const grain: GrainAt = { u: (made * 0.618034) % 1, v: (made * 0.414214) % 1 };
  made++;
  const R = BODY[k].cuts[2][0][0], sides = ROUND[k];
  const [base, bead] = blanks(k, patina, grain);
  part(at, base, mat);
  // A hairline of brass let into the step over the plinth.
  part(at, bead, trim);
  if (stone && k !== 'p') for (const side of [-1, 1]) {
    part(at, shapes.sphere(0.0025, 8, 5).scale(1, 1, 0.65), stone, [0, 0.0042, side * (R - 1.2) / 1000]);
  }
  if (k === 'r') battlements(at, mat, grain, patina);
  else if (k === 'n') {
    part(at, horseHead(grain, patina), mat);
    for (const s of [-1, 1]) {
      const eye = part(at, shapes.sphere(0.00092, 8, 6).scale(0.5, 1, 1.2), stone ?? (white ? own?.dark : trim) ?? trim,
        [s * 0.00558, 0.048, 0.0082]);
      eye.rotation.y = -s * 0.42;
    }
  } else if (k === 'b') {
    part(at, cutMitre(MITRE, sides, grain, patina), mat);
    part(at, turnedWood(TIP, 16, grain, patina, MITRE.cuts), stone ?? finial);
  } else if (k === 'q') {
    part(at, coronet(grain, patina), mat);
    part(at, turnedWood(ORB, 20, grain, patina, BODY.q.cuts.slice(-3)), finial);
    if (stone) for (let i = 0; i < CORONET.n; i++) {
      const a = (i / CORONET.n) * Math.PI * 2, r = (CORONET.tip - 0.4) / 1000;
      part(at, shapes.sphere(0.0013, 8, 6), stone, [Math.sin(a) * r, (CORONET.point + 0.5) / 1000, Math.cos(a) * r]);
    }
  } else if (k === 'k') {
    // (two crosses through one another: from straight above it reads as a cross too, where one read as a bar)
    for (const turn of [0, 1]) part(at, kingCross(grain, patina, turn), finial);
    if (stone) for (const s of [-1, 1]) {
      part(at, asIndexed(shapes.octahedron(0.00225)), stone, [0, CROSS.y / 1000, s * 0.0017]);
    }
  }
  return at;
}
/** what the horse shades its base's top with: its chest and the back of its neck (mm) */
const HORSE_STANDS: readonly (readonly Mm[])[] = [[[10.2, 11], [9.4, 17], [8, 23]]];

/** `geo` (m) given its colours, each point as open as `open` says by its height (mm), its uvs the grain's (in tiles
 *  of 70 mm), and an index a corner where it has none (`drawSet` batches a piece's parts by their kind of geometry). */
function painted(geo: Geometry, grain: GrainAt, patina: Patina, open: (y: number, x: number, z: number) => number): Geometry {
  const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv'), colours: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 1000, y = pos.getY(i) * 1000, z = pos.getZ(i) * 1000;
    colours.push(...waxed(open(y, x, z), 0.35, patina));
    uv.setXY(i, (x + z * 0.6) / 70 + grain.u, y / 70 + grain.v);
  }
  geo.setAttribute('color', floats(colours, 3));
  return geo.index ? geo : asIndexed(geo);
}

/** The rook's battlements: blocks bent round its wall, their edges eased. */
function battlements(at: Node, mat: LitMaterial, grain: GrainAt, patina: Patina): void {
  const M = MERLON;
  for (let i = 0; i < M.n; i++) {
    const block = shapes.roundedBox(M.wide / 1000, M.high / 1000, M.deep / 1000, 1, M.round / 1000);
    const pos = block.getAttribute('position'), normal = block.getAttribute('normal');
    const turn = (i / M.n) * Math.PI * 2, middle = M.r / 1000;
    for (let j = 0; j < pos.count; j++) {
      const a = turn + pos.getX(j) / middle, r = middle + pos.getZ(j), nx = normal.getX(j), nz = normal.getZ(j);
      pos.setXYZ(j, r * Math.sin(a), pos.getY(j) + (M.foot + M.high / 2) / 1000, r * Math.cos(a));
      normal.setXYZ(j, nx * Math.cos(a) + nz * Math.sin(a), normal.getY(j), nz * Math.cos(a) - nx * Math.sin(a));
    }
    part(at, painted(block, grain, patina, (y, x, z) =>
      Math.min(1, 0.45 + (y - M.foot) / 5) - (Math.hypot(x, z) < M.r ? 0.12 : 0)), mat);
  }
}

/** The queen's coronet: a wall round her rim cut into points by round scallops. */
function coronet(grain: GrainAt, patina: Patina): Geometry {
  const C = CORONET, columns = C.n * C.steps, pos: number[] = [], uv: number[] = [], index: number[] = [];
  const topAt = (i: number): number => {
    const t = Math.abs(((i / C.steps + 0.5) % 1) - 0.5) * 2, u = Math.max(0, (t - 0.1) / 0.9);
    return C.valley + (C.point - C.valley) * (1 - Math.sqrt(1 - (1 - u) ** 2 < 0 ? 0 : 1 - (1 - u) ** 2));
  };
  // (outside foot and top, inside top and foot; each face its own corners, so the lip is an edge)
  for (let i = 0; i <= columns; i++) {
    const a = (i / columns) * Math.PI * 2, top = topAt(i), t = (top - C.foot[1]) / (C.point - C.foot[1]);
    const r = C.foot[0] + (C.tip - C.foot[0]) * t, mid = C.foot[0] + (r - C.foot[0]) * 0.45, my = (C.foot[1] + top) / 2;
    const ring = [[C.foot[0], C.foot[1]], [mid, my], [r, top], [r, top], [r - C.thick * 0.7, top - 0.12],
      [r - C.thick * 0.7, top - 0.12], [C.foot[0] - C.thick, C.foot[1] - 0.4]];
    for (const [rr, y] of ring) {
      pos.push((rr * Math.sin(a)) / 1000, y / 1000, (rr * Math.cos(a)) / 1000);
      uv.push(0, 0);
    }
  }
  const n = 7;
  for (let i = 0; i < columns; i++) for (const j of [0, 1, 3, 5]) {
    const a = i * n + j, b = a + n;
    index.push(a, b, b + 1, a, b + 1, a + 1);
  }
  const geo = new Geometry();
  geo.setAttribute('position', floats(pos, 3));
  geo.setAttribute('uv', floats(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const normal = geo.getAttribute('normal');
  for (let j = 0; j < n; j++) {
    const last = columns * n + j;
    const [x, y, z] = [0, 1, 2].map((c) => normal.getComponent(j, c) + normal.getComponent(last, c)), l = Math.hypot(x, y, z);
    normal.setXYZ(j, x / l, y / l, z / l);
    normal.setXYZ(last, x / l, y / l, z / l);
  }
  return painted(geo, grain, patina, (y) => Math.min(1, 0.4 + (y - C.foot[1]) / 4.5));
}

/** An extruded geometry (unindexed, its lids and sides in groups) made one the merges take with the lathes: indexed,
 *  an index a corner, no groups. */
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

/** The king's cross, a cross pattée (`CROSS`), its arms swelling on a curve to ends that bow out, square to the board
 *  (so from above it reads as a cross and not as an X). */
function kingCross(grain: GrainAt, patina: Patina, turn: number): Geometry {
  const { up, down, waist: w, end: e, bow } = CROSS, points: Mm[] = [], side = turn ? CROSS.back : CROSS.side;
  // (an arm at a time round the cross: out along its flank from the crook, across its end, back to the next crook)
  ([[1, 0, side], [0, 1, up - turn * 0.5], [-1, 0, side], [0, -1, down]] as const).forEach(([ax, ay, long]) => {
    const add = (along: number, across: number): void => { points.push([ax * along - ay * across, ay * along + ax * across]); };
    for (let i = 0; i <= 4; i++) add(w + (long - w) * (i / 4), -(w + (e - w) * (i / 4) ** 2));
    add(long + bow, -e * 0.4);
    add(long + bow, e * 0.4);
    for (let i = 4; i > 0; i--) add(w + (long - w) * (i / 4), w + (e - w) * (i / 4) ** 2);
  });
  const outline = new Outline();
  points.forEach(([x, y], i) => (i ? outline.lineTo(x / 1000, y / 1000) : outline.moveTo(x / 1000, y / 1000)));
  outline.closePath();
  const ease = CROSS.ease / 1000, thick = CROSS.thick / 1000;
  const geo = shapes.extrude(outline, { depth: thick - 2 * ease, bevelEnabled: true, bevelThickness: ease,
    bevelSize: ease * 0.8, bevelSegments: 1 });
  geo.translate(0, CROSS.y / 1000, ease - thick / 2);
  geo.computeVertexNormals();
  if (turn) geo.rotateY(Math.PI / 2);
  return painted(geo, grain, patina, (y, x, z) =>
    Math.min(1, 0.62 + Math.hypot(x, z, y - CROSS.y) / 14) * Math.min(1, Math.max(0.2, (y - 75) / 6)));
}
