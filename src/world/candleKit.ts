// A candle as the chronicle's lectern by the hall of heroes' door burns one (`buildLectern`, `candleFlame` in
// village.ts), and the houses' rooms do too (`candle` in rooms.ts): a taper melted hollow at its top, wax run down it
// in runs that end in beads, pooled round its foot in a dish, a wick bent over, and a flame of a see-through orange
// tongue round a pale core. Its shapes alone: each caller gives the materials.
import { floats, Geometry, Material, mergeGeometries, Mesh, Node, Vec2, Vec3 } from '../engine/api/index.ts';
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

/** A tavern flame, in three skins on the same axis. Heights and radii in mm, light in linear RGB.
 *  The dim blue foot leaves the black wick visible below the bright band of burning soot. */
export function tavernFlame(): Geometry {
  function skin(rows: number[][]): Geometry {
    const layer = shapes.lathe(rows.map(([y, r]) => new Vec2(r / 1000, y / 1000)), 12);
    const colors = floats(layer.attributes.position.count * 3, 3);
    for (let i = 0; i < colors.count; i++) {
      const [, , r, g, b] = rows[i % rows.length];
      colors.setXYZ(i, r, g, b);
    }
    return layer.setAttribute('color', colors);
  }
  return mergeGeometries([
    skin([[0, 0.2, 0, 0, 0], [2, 3.6, 0.018, 0.06, 0.22], [5, 5.6, 0.04, 0.17, 0.58],
      [8, 6.3, 0.23, 0.15, 0.28], [12, 6.7, 1.5, 0.48, 0.04], [16, 6.6, 1.86, 0.61, 0.05],
      [23, 5.5, 1.48, 0.42, 0.014], [32, 3.4, 1.16, 0.23, 0.009],
      [41, 1.6, 0.68, 0.12, 0.002], [49, 0.1, 0.15, 0.018, 0]]),
    skin([[5, 0.4, 0.04, 0.01, 0], [9, 3.7, 1.1, 0.54, 0.12], [13, 5.2, 3.7, 2.8, 0.96],
      [18, 5.3, 4.7, 3.5, 1.07], [26, 3.8, 4.1, 2.2, 0.47], [35, 1.7, 2, 0.73, 0.11],
      [43, 0.08, 0.14, 0.026, 0]]),
    skin([[4, 4.6, 0, 0, 0], [9, 7.5, 0.1, 0.015, 0], [15, 8.2, 0.39, 0.09, 0.007],
      [21, 7.4, 0.35, 0.06, 0], [32, 4.7, 0.26, 0.032, 0], [43, 2, 0.12, 0.013, 0],
      [49, 0.2, 0, 0, 0]]),
  ]);
}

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
  // as "a cup", Kenneth's, a plain drum lit hot at its top)
  near: { sides: 44 },
} as const;
/** how finely a taper is made (`DETAIL`) */
export type TaperDetail = keyof typeof DETAIL;

/** Form the lip, rivulets and cooled drops in a single skin. Each pour starts at a low spot on the rim.
 *  Keep the foot round where the socket holds it. All lengths here in mm. */
function melted(group: Node, wax: Material, high: number): void {
  const phase = high * 97, height = high * 1000;
  const spills = RUNS.map(([a, under, length], i) => ({
    angle: a + phase,
    width: under * 1000 * (i === 2 ? 1.4 : 0.91),
    length: Math.min(length * 1000 * (1 + 0.22 * Math.sin(i + phase)), height - 50),
  }));
  // Sample the terminal beads closely even where the rest of the taper is almost straight.
  const depths = [12, 19, 28, 45, ...spills.flatMap(({ length }) => [length + 4, length, length - 5])];
  const rings = depths.sort((a, b) => b - a).filter((d, i) => !i || depths[i - 1] - d > 1);
  const profile = [[0, height], [20.7, height], [19.6, height - 40],
    ...rings.map(d => [19.5, d]), [19.9, 7], [20.1, 3], [19.6, 0.7], [18.4, 0],
    [16.8, 0.5], [14.7, 2.8], [12.4, 6.9], [11, 7.7], [8, 7.9], [3, 7.9], [0, 7.9]];
  const body = shapes.lathe(profile.map(([r, d]) => new Vec2(r / 1000, high - d / 1000)), DETAIL.near.sides);
  const points = body.attributes.position, colors = floats(points.count * 3, 3);
  for (let i = 0; i < points.count; i++) {
    const [radius, depth] = profile[i % profile.length];
    const a = Math.atan2(points.getZ(i), points.getX(i));
    let pour = 0, dip = 0;
    for (const s of spills) {
      const t = Math.min(1, depth / s.length);
      const across = a - s.angle + 0.14 * Math.sin(6 * t + s.angle) * t;
      const bead = Math.exp(-(((s.length - depth) / 5) ** 2));
      const width = s.width * (0.53 + 0.95 * Math.exp(-depth / 13) + 0.36 * bead);
      const stripe = Math.exp(-400 * (1 - Math.cos(across)) / (width * width));
      const end = Math.max(0, Math.min(1, (s.length + 4 - depth) / 4));
      pour = Math.max(pour, stripe * end * (1.52 + 0.9 * bead));
      dip = Math.max(dip, Math.max(0, Math.cos(a - s.angle)) ** 24);
    }
    const edge = Math.min(1, Math.max(0, (radius - 11) / 7));
    const wave = Math.sin(3 * a + phase) + 0.45 * Math.sin(7 * a - phase);
    const lip = Math.max(0, 1 - depth / 24) * edge;
    const ripple = 0.28 * wave + 0.22 * Math.sin(5 * a + depth * 0.08);
    const r = Math.min(22, radius + (depth < height - 40 ? (pour + ripple) * edge : 0));
    const d = depth + lip * (2.9 * dip - 2.2 * wave);
    points.setXYZ(i, r * Math.cos(a) / 1000, high - d / 1000, r * Math.sin(a) / 1000);
    // Honey-coloured light passes through the thin edge. The pool and the inner wall are in its shade.
    const glow = Math.exp(-Math.max(0, d) / 16);
    const tint = 0.78 + 0.058 * pour + 0.028 * wave;
    const pool = radius < 12 && depth < 10 ? 0.42 : 1;
    colors.setXYZ(i, tint * (1 - 0.42 * glow) * pool, tint * (0.87 - 0.72 * glow) * pool,
      tint * (0.66 - 0.62 * glow) * pool);
  }
  body.setAttribute('color', colors);
  body.computeVertexNormals();
  // The lathe repeats its first meridian for UVs. Join the normals there so no hard line cuts the wax.
  const normals = body.attributes.normal;
  for (let i = 0; i < profile.length; i++) {
    const j = normals.count - profile.length + i;
    const n = new Vec3(normals.getX(i) + normals.getX(j), normals.getY(i) + normals.getY(j),
      normals.getZ(i) + normals.getZ(j)).normalize();
    normals.setXYZ(i, n.x, n.y, n.z);
    normals.setXYZ(j, n.x, n.y, n.z);
  }
  group.add(new Mesh(body, wax));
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
export function taperWick(group: Node, material: Material, high: number, near = false): Mesh {
  if (near) {
    const curl = new shapes.Bezier3Curve3(new Vec3(0, -0.009, 0), new Vec3(0, 0.003, 0),
      new Vec3(-0.001, 0.005, 0), new Vec3(0.0023, 0.007, 0));
    const wick = new Mesh(shapes.tube(curl, 8, 0.0011, 7), material);
    wick.position.y = high;
    group.add(wick);
    return wick;
  }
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
