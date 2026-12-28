// The fountain's carved limestone. Keep each obstacle indexed and in one draw, including the relief on its faces.
import { Color, floats, Geometry, mergeGeometries, Vec2 } from '../engine/api/index.ts';
import { lathe } from '../engine/api/shapes/index.ts';
import { mulberry } from '../util';

export const FOUNTAIN = { r: 2.75, rim: 0.36, high: 0.72, water: 0.57, floor: 0.08 };
export const BOWL = { foot: 1.53, r: 1.08, water: 1.92 };
export const TOP = { foot: 2.49, r: 0.55, water: 2.75, tip: 3.38 };
/** its spouts: how high, how far out, how far out their water lands, and (rad) half the way from one curtain to the next */
export const SPOUT = { y: 0.96, at: 0.39, lands: 1.94, between: Math.PI / 8 };
export const CORNERS = 8, FIRST_CORNER = Math.PI / CORNERS;

const TAU = Math.PI * 2;
const PALE = 0xfff9ee, SHADE = 0xb8afa2, WET = 0x809392, DEEP = 0x526666, OCHRE = 0xe3b574;
type Course = [radius: number, height: number, tint?: number, relief?: number];

/** Cut the grain on a bias. On a closed piece wind whole tiles on both axes, so the seam meets but a crack
 *  doesn't come back at the same height. The village's limestone already repeats twice per UV unit. */
function turned(profile: Course[], steps: number, offset = 0, lobes = 0): Geometry {
  const points = profile.map(([r, y]) => new Vec2(r, y));
  const face = steps === 1;
  const piece = lathe(points, steps, face ? -FIRST_CORNER : 0, face ? FIRST_CORNER * 2 : TAU);
  const { position, uv } = piece.attributes;
  const colors = floats(position.count * 3, 3);
  const tones = profile.map(([, , tint]) => new Color(tint ?? PALE));
  const radius = Math.max(...points.map(p => p.x));
  const u = face ? 1.83 : Math.max(1, Math.round(TAU * radius / 1.15));
  const v = face ? 0.65 + 0.5 * offset : Math.floor(u * 0.47);
  const width = (face ? 2 * Math.sin(FIRST_CORNER) : TAU) * radius;
  const along = [0];
  for (let j = 1; j < points.length; j++) along.push(along[j - 1] + points[j].distanceTo(points[j - 1]));
  for (let i = 0; i < position.count; i++) {
    const j = i % points.length, t = uv.getX(i), h = along[j] / width;
    uv.setXY(i, (offset + u * t - v * h) / 2, (offset * 3 + v * t + u * h) / 2);
    const tone = tones[j];
    const cut = profile[j][3] ?? 0;
    const crest = cut ? Math.cos(lobes * TAU * t) : 1;
    if (cut) {
      const r = points[j].x + cut * crest;
      position.setXYZ(i, r * Math.sin(t * TAU), points[j].y, r * Math.cos(t * TAU));
    }
    const light = 0.82 + 0.18 * crest;
    colors.setXYZ(i, tone.r * light, tone.g * light, tone.b * light);
  }
  piece.setAttribute('color', colors);
  if (lobes || face) piece.computeVertexNormals();
  return piece;
}

/** A rosette in a round recess, with a spray of folded leaves on either side. Local +z faces the square. */
function carving(parts: Geometry[], z: number, angle: number): void {
  const y = 0.37;
  const flower = turned([[0.165, -0.01, SHADE], [0.15, 0.035], [0.13, 0.046], [0.12, 0.023, DEEP],
    [0.11, 0.025, DEEP], [0.087, 0.055, PALE, 0.027], [0.042, 0.067, PALE, 0.014],
    [0.033, 0.063, SHADE], [0.026, 0.08, OCHRE], [0, 0.088, OCHRE]], 16, angle, 8);
  parts.push(flower.rotateX(Math.PI / 2).translate(0, y, z).rotateY(angle));
  for (const side of [-1, 1]) {
    for (const slope of [-1, 0, 1]) {
      const long = slope === 0;
      const leaf = turned([[0, 0, SHADE], [0.052, 0.12], [0.041, 0.26], [0, 0.46, SHADE]], 4, angle + slope);
      leaf.scale(1, long ? 1.28 : 0.78, 0.92).rotateZ(-side * (Math.PI / 2 - slope * 0.3));
      parts.push(leaf.translate(side * (long ? 0.14 : 0.24), y, z - 0.003).rotateY(angle));
    }
  }
}

let seededBasin: Geometry | null = null;
let seededTiers: Geometry | null = null;

/** Seed prebuilt fountain basin and tier geometries (from a boot worker). */
export function seedFountainStone(basin: Geometry, tiers: Geometry): void {
  seededBasin = basin;
  seededTiers = tiers;
}

/** Each stretch between corner posts is a separate cut, with a darker waterline on the inside. */
export function carvedBasin(): Geometry {
  if (seededBasin) { const g = seededBasin; seededBasin = null; return g; }
  const { r, high, rim, floor, water } = FOUNTAIN;
  const parts: Geometry[] = [], random = mulberry(181);
  const inner = r - rim;
  for (let k = 0; k < CORNERS; k++) {
    const a = k * TAU / CORNERS;
    const panel = turned([[r + 0.1, 0, WET], [r + 0.1, 0.095, SHADE], [r + 0.07, 0.13],
      [r + 0.02, 0.16, SHADE], [r + 0.045, 0.19], [r + 0.045, 0.21], [r, 0.23, WET],
      [r, 0.51, WET], [r + 0.05, 0.54, SHADE], [r + 0.05, 0.565], [r + 0.02, 0.58, SHADE],
      [r + 0.09, 0.62], [r + 0.1, 0.67], [r + 0.065, high], [inner - 0.02, high],
      [inner - 0.05, high - 0.025], [inner - 0.05, high - 0.07, SHADE], [inner, water + 0.045, WET],
      [inner, water, DEEP], [inner, floor, WET]], 1, random());
    parts.push(panel.rotateY(a));
    carving(parts, r * Math.cos(FIRST_CORNER), a);
    const post = turned([[0.195, 0, WET], [0.195, 0.13, SHADE], [0.15, 0.18],
      [0.14, 0.56, PALE, 0.018], [0.18, 0.61, SHADE], [0.19, high], [0.2, 0.76],
      [0.175, 0.805], [0.115, 0.83, SHADE], [0.105, 0.86, OCHRE], [0.145, 0.94, PALE, 0.018],
      [0.12, 1.025, PALE, 0.027], [0.045, 1.12], [0, 1.2]], 12, random(), 6);
    parts.push(post.translate(0, 0, r + 0.005).rotateY(a + FIRST_CORNER));
  }
  return mergeGeometries(parts);
}

/** a pedestal's foot under the water: the village's plain, and stepped and moulded (the castle garden's) */
const FOOT = {
  plain: [[0.68, FOUNTAIN.floor, DEEP], [0.5, 0.35, WET], [0.38, 0.57, DEEP]],
  moulded: [[0.6, FOUNTAIN.floor, DEEP], [0.6, 0.15, WET], [0.56, 0.18, DEEP], [0.47, 0.2, DEEP], [0.45, 0.24, WET], [0.45, 0.5, WET],
    [0.44, 0.57, DEEP]],
} as const satisfies Record<string, readonly Course[]>;

/** The pedestal, its bowls and its spouts; `fine`: a moulded foot, the spouts between the curtains (`buildFountain`). */
export function carvedTiers(fine = false): Geometry {
  // (the one made ahead is the village's, plain)
  if (seededTiers && !fine) { const g = seededTiers; seededTiers = null; return g; }
  const parts = [
    turned([...(fine ? FOOT.moulded : FOOT.plain), [0.4, 0.66, WET],
      [0.37, 0.7], [0.31, 0.72, SHADE], [0.33, 0.76, OCHRE], [0.31, 0.79, SHADE],
      [0.31, 1.08, SHADE], [0.4, 1.13], [0.4, 1.17], [0.31, 1.21, SHADE],
      [0.27, 1.24, OCHRE], [0.22, 1.32, WET, 0.025], [0.2, BOWL.foot, WET]], 32, 0.17, 16),
    // Keep the middle bowl's original slopes and facets where the east shot meets its rim.
    turned([[0.2, BOWL.foot, SHADE], [0.5, BOWL.foot + 0.06, PALE, 0.0105],
      [BOWL.r - 0.05, BOWL.water - 0.02, WET, 0.0476], [BOWL.r, BOWL.water + 0.06, PALE, 0.0511],
      [BOWL.r - 0.07, BOWL.water + 0.06, PALE, 0.0462], [BOWL.r - 0.1, BOWL.water - 0.04, WET, 0.0441],
      [0, BOWL.water - 0.04, WET]], 64, 0.62, 8),
    // Preserve the original silhouette between the two bowls.
    turned([[0.14, BOWL.water - 0.04, DEEP], [0.1, BOWL.water + 0.2], [0.09, TOP.foot - 0.1],
      [0.16, TOP.foot, SHADE]], 16, 0.31),
    turned([[0.16, TOP.foot], [0.26, 2.51, OCHRE], [0.29, 2.55, SHADE], [0.4, 2.59, PALE, 0.035],
      [0.51, 2.71, WET, 0.027], [TOP.r, 2.74, PALE, 0.027], [TOP.r, 2.78, PALE, 0.027],
      [0.5, 2.79, PALE, 0.022], [0.445, 2.72, WET], [0, 2.72, WET]], 32, 0.24, 8),
    turned([[0.09, 2.72, WET], [0.1, 2.84], [0.066, 2.88, OCHRE], [0.135, 2.99, PALE, 0.021],
      [0.12, 3.08, PALE, 0.026], [0.055, 3.25], [0.065, 3.29, OCHRE], [0.04, TOP.tip - 0.02],
      [0, TOP.tip, DEEP]], 16, 0.42, 8),
  ];
  for (let k = 0; k < 4; k++) {
    const spout = turned([[0.137, -0.1, WET], [0.12, 0], [0.085, 0.025, OCHRE], [0.057, 0.104, SHADE],
      [0.071, 0.122, OCHRE], [0.066, 0.15], [0.034, 0.15, DEEP], [0.028, 0.1, DEEP], [0, 0.1, DEEP]], 12, k * 0.33);
    parts.push(spout.rotateX(Math.PI / 2).translate(0, SPOUT.y, SPOUT.at - 0.03).rotateY(k * TAU / 4 + (fine ? SPOUT.between : 0)));
  }
  return mergeGeometries(parts);
}
