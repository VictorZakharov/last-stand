// The tavern chess table's pieces (world/chessTable.ts), a Staunton set made for its 4.6 cm squares. Each kind has its
// own outline, so it can be read at a glance from the seat and from straight above (Kenneth, of the first set, the
// Carved Chess Set's curio pieces scaled up: "we need better models for the chess pieces"; Victor, of the second:
// "Chess pieces are lame, especially knights, too big. Too sparkling"). From above: the pawn a ball, the rook a ring of
// battlements round a hollow top, the knight a horse's head, the bishop a mitre with its slit, the queen a coronet of
// beads, the king a cross. From the side the heights step up, pawn to king, the king about 1.7 squares tall as a
// tournament set's is, and each base fills a little over half its square, so neighbours stand well apart. Their woods
// are their own, boxwood and ebony with a waxed and not a polished finish: in the room's candle and firelight the
// curios' ivory went white and bloomed.
import { LitMaterial, Node, Outline, Vec2, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { part } from './decorKit';
import type { Kind } from '../chess/rules';

/** sides a turned piece is made of round */
const ROUND = 24;
/** the whole set's size against the profiles below, drawn for a square 4.6 cm across: at 1 the king stood two squares
 *  tall and the bases filled two thirds of theirs, "too big" (Victor's review) */
export const PIECE_SIZE = 0.82;

/** the set's two woods: a pale boxwood and an ebony, both waxed (rough enough that no candle's glint on them blooms) */
let woods: { light: LitMaterial; dark: LitMaterial } | null = null;
const chessWoods = () => (woods ??= {
  light: new LitMaterial({ color: 0xcdb48a, roughness: 0.62, envMapIntensity: 0.45 }),
  dark: new LitMaterial({ color: 0x2a1c14, roughness: 0.55, envMapIntensity: 0.5 }),
});

/** The turned body of each kind: (radius, height) from the middle of its foot up (m). */
const BODY: Record<Kind, readonly (readonly [number, number])[]> = {
  // (a short stem, a collar, and the head a ball set on it: `HEAD`)
  p: [[0, 0], [0.0125, 0], [0.0125, 0.0035], [0.0112, 0.005], [0.0118, 0.0065], [0.0092, 0.0095], [0.0062, 0.016],
    [0.0048, 0.024], [0.0086, 0.0258], [0.0086, 0.0276], [0.0045, 0.029], [0.0045, 0.031], [0, 0.031]],
  // (a stout tower widening to its top; the top a cup, its floor sunk below the rim the battlements stand on)
  r: [[0, 0], [0.0145, 0], [0.0145, 0.004], [0.013, 0.0055], [0.0136, 0.0072], [0.0108, 0.011], [0.0092, 0.03],
    [0.0122, 0.0335], [0.0122, 0.036], [0.0112, 0.037], [0.0116, 0.045], [0.0078, 0.045], [0.0078, 0.041], [0, 0.041]],
  // (the base alone: the horse's head stands on it, `knightHead`)
  n: [[0, 0], [0.0145, 0], [0.0145, 0.004], [0.013, 0.0055], [0.0136, 0.0072], [0.0112, 0.0098], [0.0112, 0.0115],
    [0, 0.0115]],
  // (a tall stem, a collar; the mitre a stretched ball over it, `MITRE`)
  b: [[0, 0], [0.0135, 0], [0.0135, 0.004], [0.012, 0.0055], [0.0126, 0.0072], [0.0095, 0.011], [0.0062, 0.026],
    [0.0052, 0.036], [0.0094, 0.038], [0.0094, 0.0402], [0.0056, 0.0418], [0.0056, 0.043], [0, 0.043]],
  // (a tall stem, a collar, a cup flaring to the coronet's rim, a low dome inside it)
  q: [[0, 0], [0.015, 0], [0.015, 0.0042], [0.0134, 0.006], [0.014, 0.0078], [0.0105, 0.012], [0.0066, 0.03],
    [0.0056, 0.044], [0.0102, 0.0465], [0.0102, 0.0488], [0.0062, 0.0505], [0.0082, 0.06], [0.0108, 0.0655],
    [0.0098, 0.067], [0.0072, 0.0672], [0.0052, 0.0692], [0, 0.0696]],
  // (the queen's, taller, its cup closed by a round cap the cross stands on)
  k: [[0, 0], [0.0155, 0], [0.0155, 0.0042], [0.0138, 0.006], [0.0145, 0.008], [0.011, 0.0125], [0.0069, 0.033],
    [0.0059, 0.049], [0.0108, 0.0515], [0.0108, 0.054], [0.0065, 0.0558], [0.0085, 0.066], [0.0108, 0.0715],
    [0.0098, 0.073], [0.0084, 0.0742], [0.0064, 0.0768], [0.0032, 0.0782], [0, 0.0784]],
};

/** the pawn's head: its radius and its middle's height */
const HEAD = { r: 0.0078, y: 0.0365 } as const;
/** the bishop's mitre (a ball stretched upright), its slit and the bead on its tip */
const MITRE = { r: 0.0078, tall: 1.5, y: 0.0525, bead: 0.0027 } as const;
/** the rook's battlements: how many, on what radius, their size round, across the rim and up */
const MERLON = { n: 5, r: 0.0097, round: 0.0072, across: 0.0038, high: 0.0056 } as const;
/** the queen's coronet: how many beads, on what radius and how high, and the ball on her dome */
const CORONET = { n: 8, r: 0.0099, y: 0.0682, bead: 0.0024, top: 0.0042 } as const;
/** the king's cross: its upright's height, its arm's span, how thick, and where it stands */
const CROSS = { high: 0.0165, span: 0.0118, thick: 0.0036, y: 0.0778 } as const;

/** The knight's head and neck in profile, (forward, up) from its base's top, as it faces +z (m): the crest of the
 *  neck arching up to the poll, an ear pricked, the brow and the long face down to the muzzle, the mouth, the jaw's
 *  round and the throat back down to the chest. */
const HORSE: readonly (readonly [number, number])[] = [
  [-0.011, 0], [-0.0118, 0.008], [-0.0112, 0.018], [-0.0095, 0.028], [-0.0068, 0.037], [-0.0042, 0.0435],
  // (the ear, then the forelock and the brow)
  [-0.004, 0.0478], [-0.0022, 0.053], [-0.0004, 0.0468], [0.0016, 0.0452], [0.0052, 0.0418],
  // (the face's line down to the nose, the muzzle's end, the chin and the mouth)
  [0.0098, 0.0362], [0.0138, 0.0302], [0.016, 0.0262], [0.0166, 0.0232], [0.0156, 0.0206], [0.0128, 0.0204],
  [0.0118, 0.0192],
  // (under the jaw, its round back up to the throat, and the throat and the chest down to the base)
  [0.009, 0.019], [0.006, 0.0205], [0.0042, 0.0232], [0.0034, 0.02], [0.0062, 0.012], [0.0088, 0.005], [0.01, 0],
];
/** the neck's thickness across at its foot (before its bevel) and the bevel; how much thinner it grows toward the
 *  muzzle and up into the ear (as fractions of the foot's): cut out flat, as thick everywhere, the head read from the
 *  seat as a board on edge */
const HORSE_THICK = 0.0118, HORSE_BEVEL = 0.0018, HORSE_MUZZLE = 0.36, HORSE_EAR = 0.4;
/** the eye: where on the profile (forward, up) and its size */
const HORSE_EYE = { u: 0.0062, v: 0.0372, r: 0.0011 } as const;

/** A piece of kind `k`, `white` or black, standing on its node's origin, a knight looking along +z. */
export function chessPiece(k: Kind, white: boolean): Node {
  const W = chessWoods();
  const mat = white ? W.light : W.dark;
  // (what's cut into it, the bishop's slit and the knight's eye: the other wood, read as the shadow of a cut)
  const cut = white ? W.dark : W.light;
  const at = new Node();
  at.scale.setScalar(PIECE_SIZE);
  part(at, shapes.lathe(BODY[k].map(([r, y]) => new Vec2(r, y)), ROUND), mat);
  if (k === 'p') part(at, shapes.sphere(HEAD.r, 16, 12), mat, [0, HEAD.y, 0]);
  else if (k === 'r') {
    for (let i = 0; i < MERLON.n; i++) {
      const a = (i / MERLON.n) * Math.PI * 2;
      const top = BODY.r[BODY.r.length - 4][1];
      part(at, shapes.box(MERLON.round, MERLON.high, MERLON.across), mat,
        [Math.sin(a) * MERLON.r, top + MERLON.high / 2, Math.cos(a) * MERLON.r], [0, a, 0]);
    }
  } else if (k === 'n') knightHead(at, mat, cut);
  else if (k === 'b') {
    part(at, shapes.sphere(MITRE.r, 16, 12).scale(1, MITRE.tall, 1), mat, [0, MITRE.y, 0]);
    // (the slit, across the mitre's front and down to its right, as a Staunton bishop's)
    part(at, shapes.box(0.0018, 0.0012, MITRE.r * 1.25), cut, [0.0022, MITRE.y + 0.003, MITRE.r * 0.55],
      [0.5, 0, -0.75]);
    part(at, shapes.sphere(MITRE.bead, 10, 8), mat, [0, MITRE.y + MITRE.r * MITRE.tall + MITRE.bead * 0.6, 0]);
  } else if (k === 'q') {
    for (let i = 0; i < CORONET.n; i++) {
      const a = (i / CORONET.n) * Math.PI * 2;
      part(at, shapes.sphere(CORONET.bead, 8, 6), mat, [Math.sin(a) * CORONET.r, CORONET.y, Math.cos(a) * CORONET.r]);
    }
    part(at, shapes.sphere(CORONET.top, 12, 8), mat, [0, BODY.q[BODY.q.length - 1][1] + CORONET.top * 0.7, 0]);
  } else if (k === 'k') {
    // (the cross square to the board, so from above it reads as a cross and not as an X)
    part(at, shapes.box(CROSS.thick, CROSS.high, CROSS.thick), mat, [0, CROSS.y + CROSS.high / 2, 0]);
    part(at, shapes.box(CROSS.span, CROSS.thick, CROSS.thick), mat, [0, CROSS.y + CROSS.high * 0.62, 0]);
  }
  return at;
}

/** How thick across the knight's head is at (forward `u`, up `v`) on its profile, as a fraction of its neck's foot. */
const horseThickness = (u: number, v: number): number => {
  const clamp = (t: number) => Math.min(1, Math.max(0, t));
  return 1 - HORSE_MUZZLE * clamp((u + 0.002) / 0.016) - HORSE_EAR * clamp((v - 0.043) / 0.009);
};

/** The knight's head on its base: its profile cut out, bevelled round and thinned toward the muzzle and the ear, an
 *  eye each side. */
function knightHead(at: Node, mat: Material, eye: Material): void {
  const outline = new Outline();
  HORSE.forEach(([u, v], i) => (i === 0 ? outline.moveTo(u, v) : outline.lineTo(u, v)));
  outline.closePath();
  const geo = shapes.extrude(outline, {
    depth: HORSE_THICK, bevelEnabled: true, bevelThickness: HORSE_BEVEL, bevelSize: HORSE_BEVEL * 0.8, bevelSegments: 3,
  });
  geo.translate(0, 0, -HORSE_THICK / 2);
  // (each point drawn in toward the middle as the head thins there; (x, y) is still the profile's (forward, up))
  const pos = geo.getAttribute('position');
  const xyz = pos.array as Float32Array;
  for (let i = 0; i < xyz.length; i += 3) xyz[i + 2] *= horseThickness(xyz[i], xyz[i + 1]);
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  // (its profile's forward along +z, its thickness across x)
  geo.rotateY(-Math.PI / 2);
  const base = BODY.n[BODY.n.length - 1][1];
  part(at, geo, mat, [0, base - 0.0005, 0]);
  const side = (HORSE_THICK / 2) * horseThickness(HORSE_EYE.u, HORSE_EYE.v) + HORSE_BEVEL * 0.85;
  for (const s of [-1, 1]) {
    part(at, shapes.sphere(HORSE_EYE.r, 8, 6), eye, [s * side, base + HORSE_EYE.v, HORSE_EYE.u]);
  }
}
