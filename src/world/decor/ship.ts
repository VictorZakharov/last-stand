// The Miniature Ship (data/decor.ts, a grand piece): a three-masted ship of the line under sail, made as a model
// maker makes one. Its hull is lofted from its sections: a fine bow, a full body, a square stern, its sheer rising to
// either end; planked in strakes of boxwood, sheathed in copper plates below the waterline, a black wale along it and an
// ochre band where its gun ports open, a gun's muzzle in each. Its deck is laid in planks, with hatches, a capstan, a
// ship's boat and the wheel on the quarterdeck, rails round it; its stern a gallery of lit windows under gilt and three
// lanterns, its bow a beakhead with a gilt figurehead and a bowsprit and jib-boom. Its masts stand in tops with their
// topmasts, yards across, bellied sails of canvas stitched in cloths, shrouds with ratlines down to its sides, stays
// between; pennants on its mastheads and an ensign aft. It rides a carved sea, glazed green-blue with foam at its crests
// and its bow, on a walnut plinth with a brass plate.
// (a boxwood ellipsoid with flat card sails over a row of blue lumps read as "flat and plain", from Kenneth's review of
// #1076)
import { Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import {
  blend, bothSides, fbm, fromPoints, outward, painted, ramp, shade, shaped, smoothed, type Rgb,
} from '../decorCarve';
import { fineMats, line, part, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the plinth (m), the sea's height over it, the hull's half length, half breadth, depth under the waterline, its
 *  deck's height over it amidships, and how much its sheer rises at the ends */
const PLINTH = { w: 0.29, h: 0.016, d: 0.12 };
const SEA = 0.01;
const HULL = { half: 0.12, wide: 0.032, deep: 0.014, deck: 0.034, sheer: 0.008 };
/** the hull's stations along it and its points round each section */
const STATIONS = 44;
const ROUND = 24;
/** the gun ports along each side: how many, from where to where along the hull (shares of its half length) */
const PORTS = { count: 9, from: -0.62, to: 0.62 };
/** each mast: where along the hull (share of its half length), its height over the deck, its sails' widths at the foot */
const MASTS: readonly (readonly [number, number, number])[] = [[0.5, 0.15, 0.084], [-0.04, 0.18, 0.1], [-0.52, 0.12, 0.066]];
const SPAR = 0.0026;
/** how far the yards are braced round from square across the ship (rad): square, the sails stood edge on to a broadside
 *  view, as the room and the card see it */
const BRACE = 0.6;

/** the hull's colours: its strakes' two tones, the seams, the copper, the wale, the ochre band; the deck's; the canvas;
 *  the sea's deep, its glaze and its foam (linear) */
const PLANK_A: Rgb = [0.32, 0.19, 0.08];
const PLANK_B: Rgb = [0.26, 0.15, 0.06];
const SEAM: Rgb = [0.08, 0.045, 0.02];
const COPPER: Rgb = [0.36, 0.13, 0.055];
const WALE: Rgb = [0.025, 0.02, 0.018];
const OCHRE: Rgb = [0.5, 0.32, 0.07];
const DECK: Rgb = [0.46, 0.33, 0.17];
const CANVAS: Rgb = [0.62, 0.55, 0.4];
const DEEP: Rgb = [0.01, 0.05, 0.07];
const WAVE: Rgb = [0.02, 0.085, 0.11];
const FOAM: Rgb = [0.45, 0.5, 0.5];

/** The hull's half breadth at station `s` (-1 the stern, 1 the bow): full amidships, square at the stern, fine at the bow. */
const breadth = (s: number): number => HULL.wide * Math.sqrt(Math.max(0, 1 - ((s + 0.12) / 1.12) ** 2));
/** The deck's height at station `s`: rising toward either end, more aft (m, over the waterline). */
const deckAt = (s: number): number => HULL.deck + HULL.sheer * (s < 0 ? s * s * 1.4 : s * s);
/** The keel's depth at station `s`: shallowing toward the ends. */
const keelAt = (s: number): number => -HULL.deep * (1 - 0.35 * s * s * s * s);

/** A point of the hull's side at station `s`, `t` round its section (0 the keel, 1 the deck's edge), `side` +1 or -1. */
function hullPoint(s: number, t: number, side: number): Vec3 {
  const x = s * HULL.half;
  const bottom = keelAt(s), top = deckAt(s);
  // (round in the bilge, nearly upright up its sides, falling in a little at the top: the tumblehome)
  const y = bottom + (top - bottom) * (1 - Math.cos(t * Math.PI / 2) ** 1.6);
  const out = Math.sin(t * Math.PI * 0.62) ** 0.55 * (1 - 0.12 * ramp(0.75, 1, t));
  return new Vec3(x, y, side * breadth(s) * out);
}

/** The hull's colour at `p`: copper below the waterline, strakes of two tones with seams between, the wale, the ochre
 *  band of the gun deck, the planks broken at their butts. */
function hullPaint(p: Vec3): Rgb {
  if (p.y < 0.0015) {
    return shade(COPPER, 0.8 + 0.35 * fbm(p.x * 300, p.y * 300, p.z * 300));
  }
  const share = p.y / HULL.deck;
  if (share > 0.42 && share < 0.52) return WALE;
  if (share > 0.62 && share < 0.84) return shade(OCHRE, 0.9 + 0.2 * fbm(p.x * 200, 0, p.z * 200));
  // (each strake some 3.5 mm, wider than the hull's rows round it: strakes finer than its corners mottled it; a strake's
  // tone wanders along it, and darkens at its butts)
  const strake = Math.floor(p.y * 290);
  const butt = Math.abs(Math.sin(p.x * 90 + strake * 1.7)) < 0.06;
  const tone = strake % 2 ? PLANK_A : PLANK_B;
  return butt ? blend(tone, SEAM, 0.5) : shade(tone, 0.85 + 0.3 * fbm(p.x * 60, strake, 0));
}

/** The hull: both sides lofted from their sections, the deck laid over them and the stern's transom closing them,
 *  painted, welded to shade round. */
function hullGeometry(): Geometry {
  const points: Vec3[] = [];
  // (each quad wound to face out: the port side mirrors the starboard's, so it's laid the other way round, as are the
  // deck and the transom; wound alike, one side faced in and drew black)
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, flip = false): void => {
    if (flip) points.push(a, c, b, a, d, c);
    else points.push(a, b, c, a, c, d);
  };
  const station = (i: number): number => -1 + (2 * i) / STATIONS;
  for (const side of [-1, 1]) {
    for (let i = 0; i < STATIONS; i++) {
      for (let k = 0; k < ROUND; k++) {
        const s0 = station(i), s1 = station(i + 1), t0 = k / ROUND, t1 = (k + 1) / ROUND;
        quad(hullPoint(s0, t0, side), hullPoint(s1, t0, side), hullPoint(s1, t1, side), hullPoint(s0, t1, side), side < 0);
      }
    }
  }
  // (the deck across the sides' top edges, and the transom across the stern's section)
  for (let i = 0; i < STATIONS; i++) {
    const s0 = station(i), s1 = station(i + 1);
    quad(hullPoint(s0, 1, -1), hullPoint(s1, 1, -1), hullPoint(s1, 1, 1), hullPoint(s0, 1, 1), true);
  }
  for (let k = 0; k < ROUND; k++) {
    const t0 = k / ROUND, t1 = (k + 1) / ROUND;
    quad(hullPoint(-1, t0, -1), hullPoint(-1, t1, -1), hullPoint(-1, t1, 1), hullPoint(-1, t0, 1), true);
  }
  const hull = outward(fromPoints(points));
  return smoothed(painted(hull, (p, n) => {
    if (n.y > 0.85 && p.y > HULL.deck * 0.9) {
      const seam = Math.abs(Math.sin(p.z * 1400)) < 0.12;
      return shade(DECK, seam ? 0.45 : 0.9 + 0.2 * fbm(p.x * 200, 0, p.z * 200));
    }
    return p.x < -HULL.half * 0.995 ? shade(PLANK_A, 0.8) : hullPaint(p);
  }));
}

/** A sail `wide` by `tall`, its foot at the yard below and its head at `top`, bellied forward (+x) by `belly`:
 *  canvas in cloths with seams down it and a reef band across, shown from both sides. */
function sailGeometry(wide: number, tall: number, belly: number): Geometry {
  const sheet = shaped(shapes.plane(tall, wide, 6, 10).rotateY(Math.PI / 2), (p) => {
    const across = p.z / (wide / 2), down = p.y / (tall / 2);
    p.x += belly * (1 - across * across) * (1 - down * down * 0.6);
    // (the foot drawn in a little narrower than the head, as a square sail sheeted home)
    p.z *= 1 - 0.08 * (down < 0 ? -down : 0);
  });
  return bothSides(painted(sheet, (p) => {
    const cloth = Math.abs(Math.sin((p.z / wide) * Math.PI * 9)) < 0.1;
    const reef = Math.abs(p.y - tall * 0.3) < tall * 0.02;
    return shade(CANVAS, cloth || reef ? 0.78 : 0.95 + 0.1 * fbm(p.y * 200, 0, p.z * 200));
  }));
}

/** The sea: a carved swell over the plinth's top, glazed deep green-blue, foam at its crests and where the bow cuts
 *  it, closed down to the plinth at its sides in its deep colour. */
function seaGeometry(): Geometry {
  const w = PLINTH.w - 0.012, d = PLINTH.d - 0.012;
  const surface = shaped(shapes.plane(w, d, 56, 24).rotateX(-Math.PI / 2), (p) => {
    const swell = Math.sin(p.x * 70 + p.z * 30) * 0.5 + Math.sin(p.x * 130 - p.z * 90) * 0.3;
    const edge = ramp(0, 0.01, Math.min(w / 2 - Math.abs(p.x), d / 2 - Math.abs(p.z)));
    p.y = SEA + (swell * 0.0022 + (fbm(p.x * 90, 0, p.z * 90) - 0.5) * 0.002) * edge;
  });
  return painted(surface, (p) => {
    const crest = ramp(SEA + 0.0012, SEA + 0.0026, p.y);
    const bow = Math.exp(-((Math.abs(p.z) - HULL.wide * 1.1) ** 2) / 0.0001) * ramp(-0.04, 0.1, p.x);
    return blend(blend(DEEP, WAVE, ramp(SEA - 0.002, SEA + 0.002, p.y)), FOAM, Math.min(1, crest * 0.7 + bow * 0.8));
  });
}

/** A mast at `x` (share of the half length) `high` over the deck, its sails' widths from `wide`: its lower mast and a
 *  top, its topmast, the yards, the sails, pennant at its head; returns its head and its top's place. */
function mast(g: Node, at: number, high: number, wide: number): { head: Vec3; top: Vec3 } {
  const F = fineMats();
  const x = at * HULL.half, deck = deckAt(at);
  const top = new Vec3(x, deck + high * 0.52, 0), head = new Vec3(x, deck + high, 0);
  line(g, [x, deck - 0.004, 0], top.toArray() as P3, 0.0034, F.walnut, 8);
  line(g, top.toArray() as P3, head.toArray() as P3, 0.0024, F.walnut, 6);
  slab(g, 0.012, 0.0018, 0.02, [x, top.y - 0.002, 0], F.walnut);
  part(g, shapes.sphere(0.0034, 8, 6), F.gold, [x, head.y + 0.002, 0]);
  // (the sails: course, topsail, topgallant, each under its yard, narrowing up)
  const sails = high > 0.13 ? 3 : 2;
  const foot = deck + 0.016;
  const each = (head.y - foot - 0.006) / sails;
  const yards = new Node();
  yards.position.x = x;
  yards.rotation.y = BRACE;
  g.add(yards);
  for (let k = 0; k < sails; k++) {
    const w = wide * (1 - k * 0.22), tall = each - 0.004;
    const y = foot + k * each + tall / 2;
    part(yards, sailGeometry(w, tall, w * 0.12), F.paintedMatte, [0.003, y, 0]);
    part(yards, shapes.cylinder(SPAR * 0.8, SPAR, w + 0.014, 6).rotateX(Math.PI / 2), F.walnut, [0, y + tall / 2, 0]);
    if (k === 0) part(yards, shapes.cylinder(SPAR * 0.8, SPAR, w + 0.01, 6).rotateX(Math.PI / 2), F.walnut, [0, y - tall / 2, 0]);
  }
  part(g, shapes.cone(0.004, 0.03, 4).scale(1, 1, 0.25), F.ruby, [x - 0.016, head.y + 0.004, 0], [0, 0, Math.PI / 2 + 0.12]);
  return { head, top };
}

/** The deck's fittings: rails along it, hatches, the capstan, the boat, the wheel, the quarterdeck and forecastle's
 *  breastworks. */
function deckFittings(g: Node): void {
  const F = fineMats();
  // (the rail along each side on little stanchions)
  for (const side of [-1, 1]) {
    const rail: P3[] = [];
    for (let i = 0; i <= 12; i++) {
      const s = -0.96 + (i / 12) * 1.84;
      const p = hullPoint(s, 1, side);
      rail.push([p.x, p.y + 0.006, p.z * 0.96]);
      line(g, [p.x, p.y, p.z * 0.96], [p.x, p.y + 0.006, p.z * 0.96], 0.0006, F.walnut, 4);
    }
    for (let i = 0; i < rail.length - 1; i++) line(g, rail[i], rail[i + 1], 0.0009, F.walnut, 4);
  }
  // (hatches: dark gratings with a coaming; the capstan; the ship's boat upside down on the booms)
  for (const s of [0.24, -0.26]) {
    const deck = deckAt(s);
    slab(g, 0.016, 0.003, 0.016, [s * HULL.half, deck - 0.001, 0], F.walnut);
    for (let k = 0; k < 4; k++) part(g, shapes.box(0.0012, 0.0012, 0.013), F.ebony, [s * HULL.half - 0.006 + k * 0.004, deck + 0.0024, 0]);
  }
  part(g, turned([[0, 0], [0.004, 0], [0.003, 0.002], [0.0025, 0.006], [0.0045, 0.0075], [0, 0.0085]], 12), F.walnut,
    [-0.15 * HULL.half, deckAt(-0.15) - 0.0005, 0]);
  part(g, shapes.sphere(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.017, 0.005, 0.0065), F.sand,
    [0.1 * HULL.half, deckAt(0.1) + 0.004, 0], [Math.PI, 0, 0]);
  // (the quarterdeck's breastwork across, and the wheel behind it: a rim and spokes on a post)
  const qd = -0.6;
  slab(g, 0.003, 0.007, breadth(qd) * 1.8, [qd * HULL.half, deckAt(qd) - 0.001, 0], F.walnut);
  const wheelAt: P3 = [-0.7 * HULL.half, deckAt(-0.7) + 0.009, 0];
  part(g, shapes.torus(0.006, 0.0007, 4, 16).rotateY(Math.PI / 2), F.walnut, wheelAt);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    line(g, [wheelAt[0], wheelAt[1] + Math.sin(a) * 0.008, Math.cos(a) * 0.008],
      [wheelAt[0], wheelAt[1] - Math.sin(a) * 0.008, -Math.cos(a) * 0.008], 0.0005, F.walnut, 3);
  }
  line(g, [wheelAt[0], deckAt(-0.7), 0], wheelAt, 0.0012, F.walnut, 4);
  // (the forecastle's breastwork)
  slab(g, 0.003, 0.006, breadth(0.7) * 1.7, [0.7 * HULL.half, deckAt(0.7) - 0.001, 0], F.walnut);
}

/** The stern: a gallery of lit windows across the transom under a gilt rail, a gilt moulding, three lanterns. */
function stern(g: Node): void {
  const F = fineMats();
  const x = -HULL.half - 0.0006, top = deckAt(-1);
  for (const [row, y] of [[5, top - 0.006], [4, top - 0.014]] as const) {
    for (let k = 0; k < row; k++) {
      const z = (k - (row - 1) / 2) * 0.0085;
      part(g, shapes.box(0.0014, 0.005, 0.0055), F.amber, [x, y, z]);
    }
    part(g, shapes.box(0.0016, 0.0012, breadth(-1) * 1.6), F.gold, [x - 0.0003, y + 0.0036, 0]);
  }
  for (const z of [-0.016, 0, 0.016]) {
    line(g, [x + 0.002, top, z], [x - 0.003, top + 0.008, z], 0.0006, F.gold, 4);
    part(g, turned([[0, 0], [0.002, 0], [0.0026, 0.004], [0.0012, 0.0065], [0, 0.007]], 8), F.gold, [x - 0.003, top + 0.008, z]);
  }
}

/** The bow: a beakhead's gilt figurehead, the bowsprit and jib-boom with its jib, stays to the foremast. */
function bow(g: Node, foreHead: Vec3): Vec3 {
  const F = fineMats();
  const stem = new Vec3(HULL.half, deckAt(1) - 0.004, 0);
  part(g, shapes.sphere(1, 12, 10).scale(0.008, 0.006, 0.0045), F.gold, [stem.x + 0.005, stem.y - 0.002, 0], [0, 0, -0.5]);
  part(g, shapes.sphere(0.003, 10, 8), F.gold, [stem.x + 0.009, stem.y + 0.003, 0]);
  const tip = new Vec3(HULL.half + 0.075, deckAt(1) + 0.026, 0);
  line(g, [HULL.half * 0.86, deckAt(0.86) + 0.002, 0], [HULL.half + 0.04, deckAt(1) + 0.012, 0], 0.003, F.walnut, 6);
  line(g, [HULL.half + 0.03, deckAt(1) + 0.01, 0], tip.toArray() as P3, 0.0018, F.walnut, 6);
  // (the jib: a triangle of canvas from the jib-boom up the fore stay)
  const jib = [tip.clone().addScaledVector(new Vec3(-1, 0, 0), 0.006), new Vec3(HULL.half + 0.02, deckAt(1) + 0.012, 0),
    foreHead.clone().lerp(tip, 0.45)];
  part(g, painted(bothSides(fromPoints(jib)), () => CANVAS), F.paintedMatte);
  line(g, foreHead.toArray() as P3, tip.toArray() as P3, 0.0006, F.leather, 3);
  return tip;
}

/** Shrouds from a mast's top down to the hull's sides, ratlines across them; a stay from its head forward. */
function rigging(g: Node, at: number, top: Vec3, head: Vec3, ahead: Vec3 | null): void {
  const F = fineMats();
  const rope = F.leather;
  for (const side of [-1, 1]) {
    const feet: Vec3[] = [];
    for (const ds of [-0.08, 0, 0.08]) {
      const p = hullPoint(at + ds, 0.98, side);
      feet.push(p);
      line(g, [top.x, top.y - 0.001, side * 0.004], p.toArray() as P3, 0.00045, rope, 3);
    }
    // (the ratlines: short lines across the shrouds, a ladder up to the top)
    for (let k = 1; k <= 5; k++) {
      const share = k / 6;
      const a = feet[0].clone().lerp(new Vec3(top.x, top.y, side * 0.004), share);
      const b = feet[2].clone().lerp(new Vec3(top.x, top.y, side * 0.004), share);
      line(g, a.toArray() as P3, b.toArray() as P3, 0.0003, rope, 3);
    }
    line(g, [head.x, head.y - 0.004, 0], hullPoint(at - 0.12, 0.98, side).toArray() as P3, 0.0004, rope, 3);
  }
  if (ahead) line(g, head.toArray() as P3, ahead.toArray() as P3, 0.0005, rope, 3);
}

export function model(root: Node, M: Mats): void {
  const F = fineMats();
  // (turned a little to the room and brought in, so its sails show and it keeps to its spot)
  const g = new Node();
  g.rotation.y = 0.55;
  g.scale.setScalar(0.85);
  root.add(g);
  // (the plinth: walnut, its edge moulded, a brass plate on its front; the sea carved on its top)
  part(g, shapes.roundedBox(PLINTH.w, PLINTH.h, PLINTH.d, 2, 0.003), M.panel, [0, PLINTH.h / 2, 0]);
  slab(g, 0.06, 0.008, 0.0016, [0, 0.004, PLINTH.d / 2 + 0.0004], F.brass);
  slab(g, PLINTH.w - 0.012, SEA - 0.003, PLINTH.d - 0.012, [0, PLINTH.h, 0], F.ebony);
  part(g, seaGeometry(), F.paintedGloss, [0, PLINTH.h, 0]);
  // (the ship riding it: its waterline at the sea's mean)
  const ship = new Node();
  ship.position.y = PLINTH.h + SEA;
  g.add(ship);
  part(ship, hullGeometry(), F.paintedStone);
  // (the guns: a muzzle out of each port on the ochre band, each port's lid raised over it)
  for (const side of [-1, 1]) {
    for (let k = 0; k < PORTS.count; k++) {
      const s = PORTS.from + (k / (PORTS.count - 1)) * (PORTS.to - PORTS.from);
      const p = hullPoint(s, 0.82, side);
      // (each lid half sunk in the side: laid on it, its inner face lay on the hull's)
      part(ship, shapes.box(0.0058, 0.0052, 0.0028), F.ebony, [p.x, HULL.deck * 0.73, p.z + side * 0.0002]);
      part(ship, shapes.cylinder(0.0012, 0.0014, 0.006, 8).rotateX(Math.PI / 2), F.iron,
        [p.x, HULL.deck * 0.72, p.z + side * 0.0026]);
    }
  }
  deckFittings(ship);
  stern(ship);
  const heads = MASTS.map(([at, high, wide]) => ({ at, ...mast(ship, at, high, wide) }));
  const jibTip = bow(ship, heads[0].head);
  heads.forEach(({ at, top, head }, k) => rigging(ship, at, top, head, k === 0 ? jibTip : heads[k - 1].head));
  // (the ensign aft on its staff)
  const aft = -HULL.half - 0.004;
  line(ship, [aft + 0.006, deckAt(-1), 0], [aft, deckAt(-1) + 0.05, 0], 0.0012, F.walnut, 5);
  part(ship, painted(bothSides(shaped(shapes.plane(0.028, 0.018, 6, 3), (p) => {
    p.z += Math.sin(p.x * 160) * 0.0015;
  })), (p) => (p.y > 0.003 && p.x > 0.002 ? WALE : [0.42, 0.03, 0.03])), F.paintedMatte, [aft - 0.0145, deckAt(-1) + 0.041, 0]);
}
