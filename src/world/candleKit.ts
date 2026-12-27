// A candle as the chronicle's lectern by the hall of heroes' door burns one (`buildLectern`, `candleFlame` in
// village.ts), and the houses' rooms do too (`candle` in rooms.ts): a taper melted hollow at its top, wax run down it
// in runs that end in beads, pooled round its foot in a dish, a wick bent over, and a flame of a see-through orange
// tongue round a pale core. Its shapes alone: each caller gives the materials.
import { Geometry, Material, mergeGeometries, Mesh, Node, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';

/** A flame's outline turned round its axis, `r` its widest and `h` its height: round at its foot, drawn in to a tip
 *  (`lean` puts its tip off its axis along x, as a draught bends it). */
export function flameGeometry(r: number, h: number, lean: number, rows = 12, sides = 10): Geometry {
  const outline: Vec2[] = [];
  for (let k = 0; k <= rows; k++) {
    const t = k / rows;
    // (a round foot to its widest a fifth up, then in to the tip by a curve)
    const wide = t < 0.2 ? Math.sin((t / 0.2) * Math.PI / 2) : Math.pow(1 - (t - 0.2) / 0.8, 1.6);
    outline.push(new Vec2(Math.max(r * wide, 0.0005), h * t));
  }
  const g = shapes.lathe(outline, sides);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) + lean * (at.getY(i) / h) ** 2);
  g.computeVertexNormals();
  return g;
}

/** a candle's flame: its tongue's widest, height and lean, and its core's, standing `coreOver` over the tongue's foot
 *  (m); the flame's foot is `over` over the wax's rim */
export const CANDLE_FLAME = {
  tongue: { r: 0.015, h: 0.07, lean: 0.004 },
  core: { r: 0.008, h: 0.038, lean: 0.002 },
  coreOver: 0.006,
  over: 0.002,
};

/** the runs of wax down a taper: round it (rad), how far under its rim each starts, and how long it is (m) */
const RUNS = [[0.6, 0.004, 0.05], [1.9, 0.004, 0.085], [3.1, 0.006, 0.03], [4.3, 0.004, 0.066], [5.4, 0.006, 0.1]] as const;

/** how finely a taper is made: the lectern's, seen close by a hero reading, or a room's, one of a dozen or more (a
 *  lectern's taper is some 1000 triangles, a room's 330) */
const DETAIL = {
  lectern: { sides: 16, runs: 5, runSides: 6, runCaps: 3, beadSides: 6, beadRings: 5 },
  // (a room's chandeliers hold most of its candles, a few pixels each: at the lectern's three runs of 6 sides the
  // house of records drew 12 thousand triangles more than main, `lab village --only sweepWithinBudgets`)
  room: { sides: 8, runs: 2, runSides: 5, runCaps: 1, beadSides: 4, beadRings: 2 },
  // (the chess table's, a foot from the board and seen from its stools: in a room's eight sides and two runs it read
  // as "a cup", Kenneth's, a plain drum lit hot at its top; some 1500 triangles, one candle in the room)
  near: { sides: 32 },
} as const;
/** how finely a taper is made (`DETAIL`) */
export type TaperDetail = keyof typeof DETAIL;

/** Wax cools in wide sheets under the lip, narrowing into crooked runs. Shape the lip and spills from the
 *  same five low spots. The socket still takes a plain round foot, and every run ends above it. */
function melted(group: Node, wax: Material, high: number): void {
  const phase = high * 97;
  const spills = RUNS.map(([a, under, length], i) => ({
    angle: a + phase,
    width: under * (i === 2 ? 1.65 : 1.25),
    length: Math.min(length * (1 + 0.22 * Math.sin(i + phase)), high - 0.05),
  }));
  // Radii and depths in mm. Preserve the still pool at the base of the wick.
  const shoulder = [[20, 32], [20.6, 18], [21, 10], [21.5, 5], [20.6, 1.5], [19, 0], [17, 0.4],
    [14, 3.2], [11, 6.8], [8, 8.2], [0, 8.2]];
  const profile = [new Vec2(0, 0), new Vec2(0.021, 0), new Vec2(0.02, 0.05),
    ...shoulder.map(([r, depth]) => new Vec2(r / 1000, high - depth / 1000))];
  const body = shapes.lathe(profile, DETAIL.near.sides);
  const at = body.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    const angle = Math.atan2(z, x);
    const band = Math.max(0, 1 - (high - y) / 0.024) * Math.min(1, Math.max(0, (Math.hypot(x, z) - 0.008) / 0.01));
    const dip = Math.max(...spills.map(s => Math.max(0, Math.cos(angle - s.angle)) ** 30));
    at.setY(i, y + band * (0.003 * Math.sin(angle * 3 + phase) - 0.004 * dip));
  }
  body.computeVertexNormals();
  group.add(new Mesh(body, wax));
  for (const { angle, length, width } of spills) {
    // A broad skirt at the top, then a thinning strand and a pear-shaped end. Bury the back in the taper.
    const rings = [[0, 0], [0.025, 0.49], [0.065, 0.65], [0.13, 0.57], [0.26, 0.39], [0.52, 0.54],
      [0.71, 0.66], [0.86, 1.07], [0.94, 1.42], [1, 0.1]];
    const run = shapes.lathe(rings.map(([t, r]) => new Vec2(r * width, high - 0.006 - length * (1 - t))), 8);
    const points = run.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const t = (high - 0.006 - points.getY(i)) / length;
      const radius = 0.0198 + points.getX(i) * 0.78;
      const across = points.getZ(i) + 0.003 * Math.sin(7 * t + angle) * t;
      points.setX(i, radius * Math.cos(angle) - across * Math.sin(angle));
      points.setZ(i, radius * Math.sin(angle) + across * Math.cos(angle));
    }
    run.computeVertexNormals();
    group.add(new Mesh(run, wax));
  }
}

/** A taper's wax in `group` (its foot at the group's origin, `high` m to its rim): its body melted hollow at the top,
 *  runs down it each ending in a bead, and (`pooled`) the wax pooled round its foot in a dish. */
export function taperWax(group: Node, wax: Material, high: number, pooled: boolean,
  detail: TaperDetail = 'lectern'): void {
  if (detail === 'near') return melted(group, wax, high);
  const made = DETAIL[detail];
  const outline: [number, number][] = [
    ...(pooled ? [[0.048, 0.001], [0.03, 0.006], [0.022, 0.016]] as [number, number][] : [[0.001, 0], [0.021, 0]] as [number, number][]),
    [0.02, Math.min(0.05, high - 0.03)], [0.0195, high - 0.018], [0.021, high - 0.006],
    [0.017, high], [0.012, high - 0.005], [0.001, high - 0.008],
  ];
  group.add(new Mesh(shapes.lathe(outline.map(([r, y]) => new Vec2(r, y)), made.sides), wax));
  for (const [a, under, length] of RUNS.slice(0, made.runs)) {
    const top = high - under, long = Math.min(length, high * 0.85);
    const run = new Mesh(shapes.capsule(0.0028, long, made.runCaps, made.runSides), wax);
    run.position.set(Math.cos(a) * 0.0205, top - long / 2, Math.sin(a) * 0.0205);
    group.add(run);
    const bead = new Mesh(shapes.sphere(0.0048, made.beadSides, made.beadRings), wax);
    bead.position.set(Math.cos(a) * 0.0215, top - long, Math.sin(a) * 0.0215);
    group.add(bead);
  }
}

/** A taper's wick in `group`, standing out of its melted top at `high` and bent a little over. */
export function taperWick(group: Node, material: Material, high: number): Mesh {
  const wick = new Mesh(shapes.cylinder(0.0012, 0.0016, 0.016, 4), material);
  wick.position.set(0.001, high, 0);
  wick.rotation.z = -0.28;
  group.add(wick);
  return wick;
}

/** A candle's dish, as the lectern's is: a round tray with a lip, its foot at the origin. */
export function candleDish(): Geometry {
  return shapes.lathe([[0.001, 0], [0.05, 0], [0.066, 0.016], [0.06, 0.018], [0.046, 0.006], [0.001, 0.006]]
    .map(([r, y]) => new Vec2(r, y)), 28);
}

/** a table candle's chamberstick, a rough tavern's pewter one (m, from its foot): its dish's widest, its socket's floor
 *  (where the taper's foot stands), its socket's bore and rim, its finger loop's ring, tube and middle off its axis,
 *  and how many sides its lathe has */
export const CHAMBERSTICK = {
  dish: 0.066, floor: 0.008, bore: 0.0222, rim: 0.0485,
  loop: { r: 0.013, tube: 0.0028, out: 0.077, up: 0.016 },
  sides: 20,
} as const;

/** A chamberstick's body: a dish with a rolled lip on a flat foot, a socket rising from its middle, flared at its rim
 *  and bored for the taper, its foot at the origin (`CHAMBERSTICK`). */
export function chamberstickGeometry(sides: number = CHAMBERSTICK.sides): Geometry {
  const { floor, bore, rim } = CHAMBERSTICK;
  // (out along its foot, up the dish's outside to its lip, down inside to its floor, up the socket's outside to its
  // flared rim, and down its bore to the floor the taper stands on)
  const outline = [
    [0.001, 0], [0.05, 0], [0.056, 0.002], [0.062, 0.008], [0.066, 0.013], [0.064, 0.0155], [0.059, 0.0125],
    [0.052, 0.0075], [0.03, 0.0055], [0.026, 0.007], [0.024, 0.012], [0.0245, 0.04], [0.028, 0.045],
    [0.0285, rim - 0.0005], [0.0235, rim], [bore, 0.044], [bore, floor + 0.001], [0.001, floor],
  ];
  return shapes.lathe(outline.map(([r, y]) => new Vec2(r, y)), sides);
}

/** a near chamberstick's handle (m, from its foot, out along x): a ring band `r` round (to the band's middle) standing on
 *  its edge against the lip, `band` wide and `thick` through, its middle `out` and `up`; a neck under it from the
 *  dish's side (`neck`: from, to, how thick); and a thumb rest over the ring (`thumb`: its middle, half its length,
 *  half its width, half its thickness, how far it leans down to the dish, rad) */
const HANDLE = {
  r: 0.0105, band: 0.0042, thick: 0.0024, out: 0.0775, up: 0.0128,
  neck: { from: [0.0555, 0.0032], to: [0.0715, 0.0034], thick: 0.0022 },
  thumb: { at: [0.0745, 0.0262], long: 0.0118, wide: 0.0072, thick: 0.0016, lean: 0.24 },
} as const;

/** A chamberstick's finger loop at its lip, standing up off the dish's edge out along x, its gap against the lip;
 *  `fine` (the chess table's, a foot from the board): a handle as a pewter one is made (Kenneth's, of the plain ring,
 *  "fix ring on candle, needs work"): a closed ring band, wider than it's thick, standing on its edge against the dish's
 *  rolled lip, a neck from under the dish's side out to the ring's foot, and a flat thumb rest on the ring's top
 *  leaning down toward the dish, all one piece. */
export function fingerLoopGeometry(fine = false): Geometry {
  if (fine) return pewterHandle();
  const { r, tube, out, up } = CHAMBERSTICK.loop;
  // (three quarters of a ring, its gap a quarter turn wide turned to face the dish)
  const loop = shapes.torus(r, tube, 4, 10, Math.PI * 1.5);
  loop.rotateZ(-Math.PI * 0.75);
  loop.translate(out, up, 0);
  return loop;
}

/** The near chamberstick's handle (`HANDLE`), in the x-y plane out along +x. */
function pewterHandle(): Geometry {
  const { r, band, thick, out, up, neck, thumb } = HANDLE;
  // (the ring: a band, its section an oval wider across the ring's face than through it)
  const ring = shapes.torus(r, thick / 2, 10, 32);
  ring.scale(1, 1, band / thick);
  ring.translate(out, up, 0);
  // (the neck: out from under the dish's side, dipping a little, to the ring's foot; flattened as the band is)
  const [fx, fy] = neck.from, [tx, ty] = neck.to;
  const path = new shapes.Bezier3Curve3(new Vec3(fx, fy, 0), new Vec3(fx + 0.005, fy - 0.0012, 0),
    new Vec3(tx - 0.005, ty - 0.0012, 0), new Vec3(tx, ty, 0));
  const strap = shapes.tube(path, 10, neck.thick / 2, 8);
  strap.scale(1, 1, band / neck.thick);
  // (the thumb rest: a flat oval pad on the ring's top, its inner end over the lip, leaning down toward the dish)
  const pad = shapes.sphere(1, 14, 7);
  pad.scale(thumb.long, thumb.thick, thumb.wide);
  pad.rotateZ(thumb.lean);
  pad.translate(thumb.at[0], thumb.at[1], 0);
  // (a bead where the ring meets the lip, so it reads as joined, not laid against it)
  const joint = shapes.sphere(1, 10, 6);
  joint.scale(0.0026, 0.0026, band * 0.6);
  joint.translate(out - r - 0.0006, up, 0);
  return mergeGeometries([ring, strap, pad, joint]);
}

/** the wax run over a socket's rim: round it from the loop (rad), and how far out on the dish's floor its pool spreads
 *  (m) */
const SPILLS = [[1.9, 0.011], [4.0, 0.008]] as const;

/** Wax run over a chamberstick's socket into its dish, in `group` (its foot at the group's origin): a lump on the rim
 *  where each run went over, the run down the socket's side, and the pool it made on the dish's floor, round it by
 *  `turn` (rad, as its loop is turned). */
export function spilledWax(group: Node, wax: Material, turn = 0): void {
  for (const [from, pool] of SPILLS) {
    const a = from - turn;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const lump = new Mesh(shapes.sphere(0.0042, 5, 3), wax);
    lump.scale.set(1.2, 0.6, 1.2);
    lump.position.set(c * 0.026, CHAMBERSTICK.rim, s * 0.026);
    // (down the socket's side from under the flare to the floor of the dish, touching the side all the way)
    const run = new Mesh(shapes.capsule(0.0027, 0.03, 1, 5), wax);
    run.position.set(c * 0.027, 0.029, s * 0.027);
    const puddle = new Mesh(shapes.sphere(1, 8, 3), wax);
    puddle.scale.set(pool, 0.0024, pool * 0.8);
    puddle.rotation.y = -a;
    puddle.position.set(c * (0.026 + pool * 0.6), 0.0056, s * (0.026 + pool * 0.6));
    group.add(lump, run, puddle);
  }
}
