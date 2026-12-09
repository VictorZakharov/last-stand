// The portal at the tunnel's mouth: where the tunnel comes out into the chamber, the old builders framed it in dressed
// stone (Kenneth's round 15, his screenshot 328 of the mouth's flared rock, "fix the arch/canopy round the tunnel
// mouth"): an arch of voussoirs on two jambs, a keystone standing proud, the courses beside and over it up to a cornice
// of long blocks, one broken and fallen at its foot; a rune carved in each quoin of its jambs and each stone of its
// ring, a thread of the chamber's cold light along each cut (`runes.ts`); big boulders of the cavern's rock heaped against either side, so it reads as built into the cliff.
// Every stone is `dressed.ts`'s or `boulders.ts`'s, merged into one mesh in the chamber's `stones`; the glyphs one
// mesh of their own, additive. In the chamber's frame (+z toward the tunnel), its face toward the chamber.
import { AdditiveBlending, Color, Mesh, Node, UnlitMaterial, type Geometry, type LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { CHAMBER } from '../../data/trials';
import { nearGlow } from '../../core/materials';
import { mulberry } from '../../util';
import { rockPiece } from './boulders';
import { dressedBlock } from './dressed';
import { carvedRune } from './runes';

/** its face (z, m) and depth back into the tunnel; the opening's half width (the tunnel keeps a body to 1.4) */
const FACE = { z: 15.85, deep: 1.0, open: 1.75 } as const;
/** the jambs: their plinth's height and how far it stands out past the face, where the arch springs, its impost */
const JAMB = { plinth: 0.45, proud: 0.08, spring: 2.6, impost: 0.2, out: 3.3 } as const;
/** the arch's ring: its voussoirs (the keystone the middle one), their depth radially, the keystone's more and proud */
const RING = { stones: 13, deep: 0.75, key: 1.05, keyProud: 0.12, keyWide: 1.35 } as const;
/** the courses over it: their tops (m), the cornice's height and how far it stands out */
const COURSES = [3.15, 3.7, 4.25, 4.8, 5.35, 5.8] as const;
const CORNICE = { high: 0.36, proud: 0.22, half: 3.6 } as const;
/** a mortar joint (m) */
const JOINT = 0.02;
/** a rune's height on a quoin and on a voussoir, the keystone's (m), and how far proud of the face its cut stands
 *  (m: over the stone's grain, 4 mm at the most). A quoin's is held clear of its worn edges (`dressed.ts`' wear
 *  reaches 0.14 m in): at 0.3 its strokes' ends came within 0.1 m of the joints and stood up to 22 mm off the stone
 *  worn back there (`lab runes`, Kenneth's round 17). */
const RUNE = { quoin: 0.22, voussoir: 0.2, key: 0.34, proud: 0.005 } as const;

const RISE = JAMB.spring + JAMB.impost, INNER = FACE.open, OUTER = FACE.open + RING.deep;
const MID_Z = FACE.z + FACE.deep / 2;

/** The portal's built parts, in the room's group: its stones' mesh and its glyphs'. */
export interface Portal { stones: Mesh; glyphs: Mesh }

/** The portal's stones and glyphs, built into `room`, its stones in `stone`. */
export function buildPortal(room: Node, stone: LitMaterial): Portal {
  const rng = mulberry(4417), parts: Geometry[] = [], marks: Geometry[] = [];
  let seed = 5300, runes = 0;
  // (a rune cut into a stone's face at (x, y), `z` its face, its glow's thread laid along its floor)
  const rune = (size: number, x: number, y: number, z: number, turn = 0): void => {
    const { cut, glow } = carvedRune(runes++ * 7 + 3, size, x, y, z - RUNE.proud, turn);
    parts.push(cut);
    marks.push(glow);
  };
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, wear = 0.5, tint = 1): void => {
    parts.push(dressedBlock(seed++, w - JOINT, h - JOINT, d, wear, tint * (0.86 + rng() * 0.24)).translate(x, y, z));
  };
  // --- the jambs: a plinth each, courses up to the impost, quoins long and short in turn, the rest filled out ---
  for (const side of [-1, 1]) {
    block(JAMB.out - INNER + 0.25, JAMB.plinth, FACE.deep + JAMB.proud * 2,
      side * (INNER - 0.1 + (JAMB.out - INNER + 0.25) / 2), JAMB.plinth / 2, MID_Z - JAMB.proud, 0.75, 0.9);
    const rows = [JAMB.plinth, 1.0, 1.55, 2.1, JAMB.spring];
    for (let k = 0; k + 1 < rows.length; k++) {
      const y0 = rows[k], y1 = rows[k + 1], quoin = k % 2 ? 0.95 : 1.3;
      block(quoin, y1 - y0, FACE.deep, side * (INNER + quoin / 2), (y0 + y1) / 2, MID_Z, 0.55);
      // (a rune in the middle of each quoin's face, the jamb's stones read as one carved column)
      rune(RUNE.quoin, side * (INNER + quoin / 2), (y0 + y1) / 2, FACE.z);
      block(JAMB.out - INNER - quoin, y1 - y0, FACE.deep * 0.9, side * (INNER + quoin + (JAMB.out - INNER - quoin) / 2),
        (y0 + y1) / 2, MID_Z + 0.05, 0.6, 0.94);
    }
    // (the impost the arch springs from, standing out a little on the face and into the opening)
    block(JAMB.out - INNER + 0.12, JAMB.impost, FACE.deep + 0.12, side * (INNER - 0.06 + (JAMB.out - INNER + 0.12) / 2),
      JAMB.spring + JAMB.impost / 2, MID_Z - 0.06, 0.45, 1.06);
  }
  // --- the ring: voussoirs tapered to the arch's middle, the keystone deeper, wider at its head and standing proud ---
  const step = Math.PI / RING.stones;
  for (let k = 0; k < RING.stones; k++) {
    const key = k === (RING.stones - 1) / 2, a = Math.PI - (k + 0.5) * step, deep = key ? RING.key : RING.deep;
    const rMid = INNER + deep / 2, along = rMid * step - JOINT;
    parts.push(dressedBlock(seed++, along, deep, FACE.deep + (key ? RING.keyProud : 0), key ? 0.25 : 0.5, key ? 1.1 : 1,
      (v) => {
        // (its points as cut, across the ring and out along its radius, laid round the arch: wider out as a wedge)
        const r = rMid + v.y, flare = key ? 1 + (RING.keyWide - 1) * Math.max(0, v.y / deep + 0.5) : 1;
        const t = a - (v.x * flare) / rMid;
        v.set(Math.cos(t) * r, RISE + Math.sin(t) * r, MID_Z + v.z - (key ? RING.keyProud / 2 : 0));
      }));
    // (a rune on each voussoir's face, upright along its radius, a ring of them; the keystone's larger)
    const r = INNER + deep * 0.5;
    rune(key ? RUNE.key : RUNE.voussoir, Math.cos(a) * r, RISE + Math.sin(a) * r,
      FACE.z - (key ? RING.keyProud : 0), a - Math.PI / 2);
  }
  // --- the courses beside and over the ring, each stone's inner face cut to the ring's back, up to the cornice ---
  const keyHalf = (y: number): number =>
    (INNER + RING.key) * step * RING.keyWide * 0.5 * Math.min(1, Math.max(0, y - RISE) / 2.5);
  const ringBack = (y: number): number => {
    const dy = y - RISE;
    return Math.max(keyHalf(y), dy < OUTER ? Math.sqrt(OUTER * OUTER - dy * dy) : 0) + JOINT;
  };
  let y0 = RISE;
  for (const [k, y1] of COURSES.entries()) {
    const h = y1 - y0, mid = (y0 + y1) / 2;
    for (const side of [-1, 1]) {
      // (split once where it's long, the split staggered course to course)
      const from = ringBack(y0), long = JAMB.out - from;
      const cut = long > 1.5 ? from + long * (k % 2 ? 0.42 : 0.6) : JAMB.out;
      const width = cut - from;
      parts.push(dressedBlock(seed++, width - JOINT, h - JOINT, FACE.deep * 0.95, 0.55, 0.96 + rng() * 0.08, (v) => {
        // (its inner end cut along the ring's back, its outer end straight)
        const t = (v.x + width / 2) / width, y = mid + v.y, inner = ringBack(y);
        v.set(side * (inner + (cut - inner) * t), y, MID_Z + 0.025 + v.z);
      }));
      if (cut < JAMB.out) {
        block(JAMB.out - cut, h, FACE.deep * 0.9, side * (cut + (JAMB.out - cut) / 2), mid, MID_Z + 0.05, 0.6);
      }
    }
    y0 = y1;
  }
  // --- the cornice: long blocks across, standing out, the third broken off and its piece fallen at the foot ---
  const top = COURSES[COURSES.length - 1], spans = [-CORNICE.half, -1.5, 0.2, 1.7, CORNICE.half];
  for (let k = 0; k + 1 < spans.length; k++) {
    const x0 = spans[k], x1 = k === 2 ? spans[k + 1] - 0.55 : spans[k + 1], w = x1 - x0;
    block(w, CORNICE.high, FACE.deep + CORNICE.proud, (x0 + x1) / 2, top + CORNICE.high / 2, MID_Z - CORNICE.proud / 2,
      0.7);
  }
  // (the broken piece, lying tipped on the floor at the portal's foot beside the east jamb, and its chips)
  parts.push(dressedBlock(seed++, 0.62, CORNICE.high, 0.9, 1, 0.95)
    .rotateZ(0.32).rotateY(0.5).translate(2.75, 0.2, FACE.z - 0.75));
  // --- rubble at its foot, and the cliff's own boulders heaped against either side, burying its outer edges ---
  for (let n = 0; n < 9; n++) {
    const side = n % 2 ? 1 : -1, x = side * (JAMB.out - 0.5 + rng() * 0.9), z = FACE.z - 0.25 - rng() * 0.7;
    parts.push(rockPiece(5400 + n, 0.12 + rng() * 0.3, rng() * 6, n % 3 ? 'block' : 'wedge', 0.5, undefined, 0.6)
      .translate(x, 0, z));
  }
  const heaped: [number, number, number, number, 'block' | 'slab' | 'boulder' | 'wedge'][] = [
    // (x, z, size, how far up it's lifted)
    [-4.3, 15.9, 3.0, 0, 'block'], [4.4, 16.0, 3.2, 0, 'boulder'], [-3.8, 15.4, 1.5, 0, 'wedge'],
    [3.9, 15.35, 1.3, 0, 'block'], [-5.2, 16.5, 2.6, 0, 'boulder'], [5.3, 16.6, 2.4, 0, 'wedge'],
  ];
  for (const [n, [x, z, size, lift, kind]] of heaped.entries()) {
    parts.push(rockPiece(5500 + n, size, rng() * 6, kind, 0.25).translate(x, lift, z));
  }
  const stones = new Mesh(mergeGeometries(parts), stone);
  stones.name = 'tunnel portal';
  stones.castShadow = stones.receiveShadow = true;
  room.add(stones);
  const glyphs = new Mesh(mergeGeometries(marks), portalGlyphs());
  glyphs.name = 'tunnel portal glyphs';
  // (kept a mesh of its own, for `lab runes` to read each against the stone under it)
  glyphs.userData.noBake = glyphs.userData.noMerge = glyphs.userData.runesOnStone = true;
  room.add(glyphs);
  return { stones, glyphs };
}

/** The runes' thread of light: cold as the chamber's stone, additive, along their cuts' floors. */
function portalGlyphs(): UnlitMaterial {
  return nearGlow(new UnlitMaterial({
    color: new Color(CHAMBER.vein), transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false,
  }));
}

export const PORTAL = { ...FACE, top: COURSES[COURSES.length - 1] + CORNICE.high, out: JAMB.out } as const;
