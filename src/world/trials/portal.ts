// The portal at the tunnel's mouth: where the tunnel comes out into the chamber, the old builders framed it in dressed
// stone (Kenneth's round 15, his screenshot 328 of the mouth's flared rock, "fix the arch/canopy round the tunnel
// mouth"): an arch of voussoirs on two jambs, a keystone standing proud, the courses beside and over it up to a cornice
// of long blocks; a rune carved in each quoin of its jambs and each stone of its ring, a thread of the chamber's cold
// light along each cut (`runes.ts`); big boulders of the cavern's rock heaped against either side, so it reads as built
// into the cliff.
// Round 19 (Kenneth's picture 372, "Fix blocks here"): laid out as masonry first (`masonry.ts`): every stone a cell of
// the face's layout, the cells meeting edge to edge (the ring's voussoirs between two circles on radial joints, the
// keystone's head level with a course, each course level across and cut to the ring's back exactly), each stone its
// cell drawn in by half a joint and worn a little, mortar behind every joint. Its voussoirs had leaned off their ring,
// the courses beside it ran crooked where their ends were cut to a guess of the keystone, and worn 7 cm back at their
// edges the joints read as dark wedges, the blocks as floating; the cornice's broken stone read as one fallen out.
// Every stone is `dressed.ts`'s or `boulders.ts`'s, merged into one mesh in the chamber's `stones`; the glyphs one
// mesh of their own, additive. In the chamber's frame (+z toward the tunnel), its face toward the chamber.
import {
  AdditiveBlending, Color, Geometry, Mesh, Node, UnlitMaterial, type LitMaterial,
} from '../../engine/api/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { CHAMBER } from '../../data/sunkenTrials';
import { nearGlow } from '../../core/effectGlow';
import { mulberry } from '../../util';
import { rockPiece } from './boulders';
import {
  boxSides, coverShape, laidStone, MASONRY_CANARY, mortarSheet, outlineOf, type FacePoint, type LaidBlock,
  type LaidWall, type Sides,
} from './masonry';
import { carvedRune } from './runes';
import { PORTAL_FACE as FACE } from './shape';
import { ghostMaterial } from './wallGhost';

/** the jambs: their plinth's height and how far it stands out past the face, where the arch springs, its impost (its
 *  height and how far proud), and how far out either side the masonry runs */
const JAMB = { plinth: 0.45, proud: FACE.proud, spring: 2.6, impost: 0.2, impostProud: 0.06, out: FACE.out } as const;
/** the jambs' courses' tops over the plinth, up to the springing (m) */
const JAMB_ROWS = [JAMB.plinth, 1.0, 1.55, 2.1, JAMB.spring] as const;
/** the arch's ring: its voussoirs (the keystone the middle one), their depth radially, how far the keystone stands
 *  proud, and its head's height (m: a course's top, so the course over it runs level across) */
const RING = { stones: 13, deep: 0.75, keyProud: 0.1, keyTop: 5.6 } as const;
/** the courses beside and over the ring: their tops (m), the last the keystone's head */
const COURSES = [3.35, 3.9, 4.45, 5.0, RING.keyTop] as const;
/** the cornice: its height, how far it stands out, its half span, where its stones meet (m) */
const CORNICE = { high: 0.36, proud: 0.22, half: 3.6, joints: [-1.2, 1.2] } as const;
/** a mortar joint (m), how far back from the face the mortar in it stands, its grey */
const JOINT = 0.02;
const MORTAR = { joint: JOINT, back: 0.04, grey: 0.17 } as const;
/** the stones' wear (a dressed face, a little worn: at 0.5 to 0.75 their edges went 7 cm back) and their edge's rounding */
const LOOK = { wear: 0.2, keyWear: 0.15, plinthWear: 0.3, round: 0.018 } as const;
/** a rune's height on a quoin and on a voussoir, the keystone's (m), and how far proud of the face its cut stands
 *  (m: over the stone's grain, 4 mm at the most). A quoin's is held clear of its worn edges (`lab runes`, round 17). */
const RUNE = { quoin: 0.22, voussoir: 0.2, key: 0.34, proud: 0.005 } as const;
/** points along a curved edge of a stone */
const ALONG = 10;

const RISE = JAMB.spring + JAMB.impost, INNER = FACE.open, OUTER = FACE.open + RING.deep;
const STEP = Math.PI / RING.stones, HALF = JOINT / 2;

/** The portal's built parts, in the room's group: its stones' mesh and its glyphs'. */
/** its stones, their runes' glow, and the stones as a ghost (`ghost`: drawn in their place from above) */
export interface Portal { stones: Mesh; glyphs: Mesh; ghost: Mesh }

/** How far out from the middle the ring's cells reach at height `y` (m, 0 above it): the outer circle, and the
 *  keystone's radial sides up to its head. */
function ringReach(y: number): number {
  const dy = y - RISE;
  if (dy < 0) return 0;
  const circle = dy < OUTER ? Math.sqrt(OUTER * OUTER - dy * dy) : 0;
  const key = y <= RING.keyTop ? dy * Math.tan(STEP / 2) : 0;
  return Math.max(circle, key);
}

/** The heights a course's end along the ring is laid at: evenly, and where the circle meets the keystone's side. */
function heightsAlong(y0: number, y1: number): number[] {
  const ys = Array.from({ length: ALONG }, (_, i) => y0 + ((y1 - y0) * i) / (ALONG - 1));
  const kink = RISE + OUTER * Math.cos(STEP / 2);
  if (kink > y0 && kink < y1) ys.push(kink);
  return ys.sort((a, b) => a - b);
}

/** A voussoir's sides: its intrados (on the opening, no joint) and its extrados, from angle `a0` round to `a1`; the
 *  keystone's extrados is its level head. */
function voussoirSides(a0: number, a1: number, key: boolean): Sides {
  const inner: FacePoint[] = [], outer: FacePoint[] = [];
  for (let i = 0; i < ALONG; i++) {
    const t = i / (ALONG - 1);
    const at = (r: number): number => a0 + HALF / r + (a1 - a0 - (2 * HALF) / r) * t;
    const ai = at(INNER);
    inner.push([Math.cos(ai) * INNER, RISE + Math.sin(ai) * INNER]);
    // (the extrados: the outer circle drawn in by half a joint; the keystone's head a level line half a joint under
    // its course's top, met along its radial sides)
    const ro = key ? (RING.keyTop - HALF - RISE) / Math.sin(at(OUTER)) : OUTER - HALF;
    const ao = at(ro);
    outer.push([Math.cos(ao) * ro, RISE + Math.sin(ao) * ro]);
  }
  return { a: inner, b: outer };
}

/** A course's stone beside the ring from its back to `x1` (one side's, `side` -1 or 1), y0 to y1: its inner end cut
 *  along the ring's cells half a joint off, its outer end straight. */
function courseSides(side: number, y0: number, y1: number, x1: number): Sides {
  const ys = heightsAlong(y0 + HALF, y1 - HALF);
  const inner: FacePoint[] = ys.map((y) => [side * (ringReach(y) + HALF), y]);
  const outer: FacePoint[] = ys.map((y) => [side * (x1 - HALF), y]);
  return side > 0 ? { a: inner, b: outer } : { a: outer, b: inner };
}

/** A cell's stone drawn in by half a joint (straight-sided): (x0, y0) to (x1, y1). */
const cellSides = (x0: number, y0: number, x1: number, y1: number): Sides =>
  boxSides(Math.min(x0, x1), y0, Math.max(x0, x1), y1, HALF);

/** The portal's face as laid: where it covers (the jambs and courses round the opening, under the cornice). */
function covered(x: number, y: number): boolean {
  if (Math.abs(x) > JAMB.out || y < 0 || y > RING.keyTop + CORNICE.high) return false;
  if (y <= RISE) return Math.abs(x) >= INNER;
  return x * x + (y - RISE) * (y - RISE) >= INNER * INNER;
}

/** the portal's face as a wall's covers (`covered`) */
const portalFace = coverShape('tunnel portal', (_at, x, y) => covered(x, y));

/** The portal's stones and glyphs, built into `room`, its stones in `stone`. */
export function buildPortal(room: Node, stone: LitMaterial, bounds: Node): Portal {
  const rng = mulberry(4417), parts: Geometry[] = [], marks: Geometry[] = [], blocks: LaidBlock[] = [];
  let seed = 5300, runes = 0;
  // (a rune cut into a stone's face at (x, y), `proud` its face's stand before the wall's, its glow's thread along
  // its floor)
  const rune = (size: number, x: number, y: number, proud: number, turn = 0): void => {
    const { cut, glow } = carvedRune(runes++ * 7 + 3, size, x, y, FACE.z - proud - RUNE.proud, turn);
    parts.push(cut);
    marks.push(glow);
  };
  // (a stone laid on its sides: drawn, its mortar behind it, and its outline kept for `lab masonry`)
  const lay = (name: string, sides: Sides, proud = 0, wear: number = LOOK.wear, tint = 1): void => {
    const slid = name === 'voussoir 4' && MASONRY_CANARY.slide ? slide(sides, MASONRY_CANARY.slide) : sides;
    // (the canary's stone left out is left out as drawn alone, its cell still laid: as a build that lost it)
    const look = { seed: seed++, deep: FACE.deep, proud, wear, tint: tint * (0.9 + rng() * 0.16), round: LOOK.round };
    if (!(MASONRY_CANARY.leaveOut && name === MASONRY_CANARY.leftOut)) parts.push(laidStone(slid, look, FACE.z, 1));
    blocks.push({ outline: outlineOf(slid), proud, name });
    parts.push(mortarSheet(sides, FACE.z, 1, MORTAR));
  };
  // --- the jambs: a plinth each, courses up to the impost, quoins long and short in turn, the rest filled out ---
  for (const side of [-1, 1]) {
    const which = side < 0 ? 'west' : 'east';
    lay(`${which} plinth`, cellSides(side * INNER, 0, side * JAMB.out, JAMB.plinth), JAMB.proud, LOOK.plinthWear, 0.9);
    for (let k = 0; k + 1 < JAMB_ROWS.length; k++) {
      const y0 = JAMB_ROWS[k], y1 = JAMB_ROWS[k + 1], quoin = k % 2 ? 0.95 : 1.3;
      lay(`${which} quoin ${k}`, cellSides(side * INNER, y0, side * (INNER + quoin), y1));
      // (a rune in the middle of each quoin's face, the jamb's stones read as one carved column)
      rune(RUNE.quoin, side * (INNER + quoin / 2), (y0 + y1) / 2, 0);
      lay(`${which} jamb ${k}`, cellSides(side * (INNER + quoin), y0, side * JAMB.out, y1), 0, LOOK.wear, 0.94);
    }
    // (the impost the arch springs from, standing out a little on the face)
    lay(`${which} impost`, cellSides(side * INNER, JAMB.spring, side * JAMB.out, RISE), JAMB.impostProud,
      LOOK.wear, 1.06);
  }
  // --- the ring: voussoirs on radial joints between two circles, the keystone up to its course's top, proud ---
  for (let k = 0; k < RING.stones; k++) {
    const key = k === (RING.stones - 1) / 2, a0 = k * STEP, a1 = (k + 1) * STEP, a = (a0 + a1) / 2;
    lay(key ? 'keystone' : `voussoir ${k}`, voussoirSides(a0, a1, key), key ? RING.keyProud : 0,
      key ? LOOK.keyWear : LOOK.wear, key ? 1.1 : 1);
    // (a rune on each voussoir's face, upright along its radius, a ring of them; the keystone's larger, on its face's
    // middle between the opening and its head)
    const r = key ? (INNER + RING.keyTop - RISE) / 2 : INNER + RING.deep * 0.5;
    rune(key ? RUNE.key : RUNE.voussoir, Math.cos(a) * r, RISE + Math.sin(a) * r, key ? RING.keyProud : 0,
      a - Math.PI / 2);
  }
  // --- the courses beside and over the ring, level, each stone's end cut to the ring's cells, split where long ---
  let y0 = RISE;
  for (const [k, y1] of COURSES.entries()) {
    for (const side of [-1, 1]) {
      const which = side < 0 ? 'west' : 'east', from = ringReach(y0), long = JAMB.out - from;
      const cut = long > 1.5 ? from + long * (k % 2 ? 0.42 : 0.6) : JAMB.out;
      lay(`${which} spandrel ${k}`, courseSides(side, y0, y1, cut), 0, LOOK.wear, 0.96);
      if (cut < JAMB.out) lay(`${which} course ${k}`, cellSides(side * cut, y0, side * JAMB.out, y1), 0, LOOK.wear, 0.94);
    }
    y0 = y1;
  }
  // --- the cornice: long blocks across, standing out ---
  const spans = [-CORNICE.half, ...CORNICE.joints, CORNICE.half], top = RING.keyTop;
  for (let k = 0; k + 1 < spans.length; k++) {
    lay(`cornice ${k}`, cellSides(spans[k], top, spans[k + 1], top + CORNICE.high), CORNICE.proud, 0.3);
  }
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
    const rock = rockPiece(5500 + n, size, rng() * 6, kind, 0.25).translate(x, lift, z);
    parts.push(rock);
    // Keep each rock separate for the wall's body-height hulls, before merging for drawing.
    bounds.add(new Mesh(rock, stone));
  }
  const stones = new Mesh(mergeGeometries(parts), stone);
  stones.name = 'tunnel portal';
  stones.castShadow = stones.receiveShadow = true;
  const wall: LaidWall = {
    name: 'tunnel portal', origin: [0, 0, FACE.z], across: [1, 0, 0], up: [0, 1, 0], out: [0, 0, -1],
    joint: JOINT, mortarBack: MORTAR.back, blocks, covers: portalFace(),
  };
  stones.userData.masonry = [wall];
  room.add(stones);
  const glyphs = new Mesh(mergeGeometries(marks), portalGlyphs());
  glyphs.name = 'tunnel portal glyphs';
  // (kept a mesh of its own, for `lab runes` to read each against the stone under it)
  glyphs.userData.noBake = glyphs.userData.noMerge = glyphs.userData.runesOnStone = true;
  room.add(glyphs);
  // (shown as built, so the room's warm-up makes its pipeline: a hidden mesh compiles nothing)
  // (at full: the room's cut fades it to `ARCH_GHOST`'s share and on out, `cutFade.ts`)
  const ghost = new Mesh(stones.geometry, ghostMaterial(stone, 1, false));
  ghost.name = 'tunnel portal ghost';
  ghost.userData.noBake = ghost.userData.noMerge = true;
  room.add(ghost);
  return { stones, glyphs, ghost };
}

/** A stone's sides slid across the face by `by` m (the canary's). */
const slide = (sides: Sides, by: number): Sides => ({
  a: sides.a.map(([x, y]) => [x + by, y] as FacePoint), b: sides.b.map(([x, y]) => [x + by, y] as FacePoint),
});

/** The runes' thread of light: cold as the chamber's stone, additive, along their cuts' floors. */
function portalGlyphs(): UnlitMaterial {
  return nearGlow(new UnlitMaterial({
    color: new Color(CHAMBER.vein), transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false,
  }));
}

export const PORTAL = { ...FACE, top: RING.keyTop + CORNICE.high, out: JAMB.out } as const;
