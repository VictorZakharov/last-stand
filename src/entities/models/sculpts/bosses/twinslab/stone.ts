// Slab's stone: a grave's slab with a pointed top, a shoulder chipped away and its foot broken off, two linked
// rings (the life he and his brother share) carved high in its arch and rows of lines under the band, as on a grave; an iron band right round it, riveted, and on
// the band's back the grip his fist closes on, so he carries it as a club. On its grip's joint (m, a man's measures), its face to +z.
import { Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { BodyForm, type Tone } from '../../../form/bodyForm';
import { litAt } from '../../../form/eyes';
import { together } from '../../../form/forged';
import { atRest, tinted } from '../../../form/pieces';
import { facetsOf } from '../../../form/plates';
import { hoop } from '../../../form/ropes';
import { capsule, type Shape } from '../../../sdf';
import { noise3, taperTube } from '../../../shapes';
import { stud } from './gear';
import { GROWN, STONE } from './rig';
import { CARVED, EMBER, STEEL, STEEL_WORN, STONE as GREY } from './tones';

const [HALF, TOP, FOOT, DEEP, AHEAD] = [
  STONE.half, STONE.top, STONE.foot, STONE.deep, STONE.ahead,
].map((value) => value / GROWN);
/** its outline, counter-clockwise from its foot's left (his left is +x): the broken foot, the chipped shoulder, the
 *  point */
const OUTLINE: [number, number][] = [
  [-HALF * 0.86, FOOT + 0.07], [-HALF * 0.5, FOOT + 0.03], [-HALF * 0.22, FOOT + 0.052], [HALF * 0.08, FOOT],
  [HALF * 0.36, FOOT + 0.03],
  [HALF * 0.6, FOOT + 0.018], [HALF * 0.9, FOOT + 0.085], [HALF, FOOT + 0.2], [HALF * 0.985, TOP - 0.18],
  [HALF * 0.86, TOP - 0.115],
  [HALF * 0.5, TOP - 0.038], [0, TOP], [-HALF * 0.42, TOP - 0.03], [-HALF * 0.52, TOP - 0.075],
  [-HALF * 0.8, TOP - 0.098], [-HALF * 0.98, TOP - 0.19],
  [-HALF, FOOT + 0.2],
];
/** the two linked rings: their middles' height and how far each is off the stone's middle, their radius, how wide
 *  they're cut (m). (Never a cross in a ring: main's own read as a symbol of hate groups.) */
const RINGS = { y: 0.122, off: 0.034, ring: 0.052, r: 0.0098 };
const FACE = AHEAD + DEEP / 2;
/** the rows of lines under the band, words worn away: from, to */
const SCRATCHES: [Vec3Tuple, Vec3Tuple][] = [
  [[-0.125, -0.085, 0], [-0.03, -0.083, 0]], [[0.002, -0.084, 0], [0.122, -0.087, 0]],
  [[-0.118, -0.142, 0], [0.02, -0.14, 0]], [[0.052, -0.141, 0], [0.118, -0.143, 0]],
  [[-0.124, -0.199, 0], [-0.062, -0.198, 0]], [[-0.03, -0.198, 0], [0.11, -0.201, 0]],
  [[-0.105, -0.256, 0], [0.066, -0.253, 0]],
];

/** An outline drawn through from back to front: `half` its depth, its edges rounded by `round`. */
function drawnThrough(outline: [number, number][], half: number, rounded: number): Shape {
  const edges = outline.map((from, i) => [from, outline[(i + 1) % outline.length]] as const);
  const across = (x: number, y: number): number => {
    let [least, inside] = [Infinity, false];
    for (const [[ax, ay], [bx, by]] of edges) {
      const [ex, ey, px, py] = [bx - ax, by - ay, x - ax, y - ay];
      const t = Math.min(1, Math.max(0, (px * ex + py * ey) / (ex * ex + ey * ey)));
      least = Math.min(least, (px - ex * t) ** 2 + (py - ey * t) ** 2);
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return Math.sqrt(least) * (inside ? -1 : 1);
  };
  const middle = (Math.min(...outline.map(([, y]) => y)) + Math.max(...outline.map(([, y]) => y))) / 2;
  return {
    distance: (x, y, z) => {
      const [a, b] = [across(x, y) + rounded, Math.abs(z) - half + rounded];
      return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - rounded;
    },
    centre: [0, middle, 0], radius: Math.max(...outline.map(([x, y]) => Math.hypot(x, y - middle))) + half,
  };
}

/** a ring in the face's plane */
const ringShape = (radius: number, r: number): Shape => ({
  distance: (x, y, z) => Math.hypot(Math.hypot(x, y) - radius, z) - r, centre: [0, 0, 0], radius: radius + r,
});

export function stoneForm(root: Node, stone: Node): BodyForm {
  const form = new BodyForm(root, [stone]);
  form.size = 0.4;
  const b = form.on(stone, GREY).placed([0, 0, AHEAD]);
  b.hide(drawnThrough(OUTLINE, DEEP / 2, 0.011), 0.002);
  const carve = form.on(stone, GREY).placed([0, 0, FACE + 0.0005]);
  const { y, off, ring, r } = RINGS;
  const cuts = SCRATCHES.map(([from, to]) => capsule(new Vec3(...from), new Vec3(...to), 0.0078));
  for (const cut of cuts) carve.cut(cut, 0.002).stain(cut, CARVED, 0.0025);
  for (const x of [-off, off]) {
    carve.placed([x, y, 0]).cut(ringShape(ring, r * 0.9), 0.002).stain(ringShape(ring, r * 0.9), CARVED, 0.0025);
  }
  const [great, small, grain] = [facetsOf(0.085, 7, 0.2), facetsOf(0.034, 3, 0.2), noise3(37)];
  const [at] = atRest(root, stone);
  form.lumps = (x, high, z) => {
    // (its face dressed flat, its edges and its back knocked rough)
    const [dx, dy, dz] = [x - at.x, high - at.y, z - at.z - AHEAD];
    const edge = Math.max(Math.abs(dx) / HALF - 0.8, (FOOT + 0.09 - dy) * 12, dz < DEEP * 0.3 ? 0.2 : 0);
    const rough = Math.min(1, 0.16 + Math.max(0, edge) * 4);
    return (
      great(x, high, z) * 0.62 + small(x, high, z) * 0.45
    ) * rough + (grain(x * 60, high * 60, z * 60) - 0.5) * 0.0015;
  };
  form.mottle = (x, high, z, out) => {
    const stain = grain(x * 14, high * 10 + 3, z * 14);
    const light = 0.72 + 0.42 * stain + (grain(x * 80, high * 80, z * 80) - 0.5) * 0.24;
    out.set(light, light * (0.98 + 0.03 * stain), light * (0.94 + 0.04 * stain));
  };
  form.mapped = () => [0, litAt(0)];
  return form;
}

/** The ember in what's carved: it fills each groove to a hair under the face. (Thin lines on the grooves' floors, seen
 *  from a side, lay beside them.) */
export function embers(): Geometry {
  const { y, off, ring } = RINGS;
  const line = (points: Vec3[], r: number, glow: number): Geometry => {
    const geometry = tinted(taperTube(points, () => r, points.length - 1, 4), EMBER.map((c) => c * 0.35) as Tone);
    geometry.attributes.uv.array.fill(litAt(glow));
    return geometry;
  };
  const deep = FACE - 0.0062;
  const between = ([ax, ay]: Vec3Tuple, [bx, by]: Vec3Tuple): Vec3[] => [0.06, 0.5, 0.94].map(
    (t) => new Vec3(ax + (bx - ax) * t, ay + (by - ay) * t, deep)
  );
  const round = (x: number): Vec3[] => Array.from({ length: 19 }, (_, i) => new Vec3(
    x + Math.sin((i / 18) * Math.PI * 2) * ring, y + Math.cos((i / 18) * Math.PI * 2) * ring, deep
  ));
  return together([
    line(round(-off), 0.0048, 0.85), line(round(off), 0.0048, 0.85),
    ...SCRATCHES.map(([from, to]) => line(between(from, to).map((at) => at.setZ(FACE - 0.0052)), 0.0036, 0.34)),
  ]);
}

/** where the band goes round it (its middle's height), and half its height (m) */
const BAND = { y: 0.0, high: 0.021 };

/** Its iron: the band round it, its rivets, and the grip behind. */
export function ironwork(): Geometry {
  const [wide, deep] = [HALF + 0.0035, DEEP / 2 + 0.0035];
  const corners: [number, number][] = [[wide, deep], [-wide, deep], [-wide, -deep], [wide, -deep]];
  // (counter-clockwise from above, its corners cut)
  const loop = [...corners].reverse().flatMap(([x, z], i, all) => {
    const [before, after] = [all[(i + 3) % 4], all[(i + 1) % 4]];
    const toward = ([ax, az]: [number, number]): Vec3 => new Vec3(x, BAND.y, AHEAD + z).lerp(
      new Vec3(ax, BAND.y, AHEAD + az), 0.008 / Math.hypot(ax - x, az - z)
    );
    return [toward(before), toward(after)];
  });
  const { high } = BAND;
  const band = hoop(loop, [
    [0, -high], [0.0085, -high], [0.0105, -high + 0.005], [0.0105, high - 0.005], [0.0085, high], [0, high],
  ], (face) => (face === 2 ? STEEL : STEEL_WORN));
  const front = AHEAD + deep + 0.0105;
  const studs = [-0.8, -0.4, 0, 0.4, 0.8].flatMap((share) => [
    stud(0.0098, [share * HALF, BAND.y, front], [0, 0, 1]),
    stud(0.0098, [share * HALF, BAND.y, AHEAD - deep - 0.0105], [0, 0, -1]),
  ]);
  // (the grip: a bar across his palm, bent forward past either side of his fist to plates on the band's back)
  const back = AHEAD - deep - 0.008;
  const [reach, r] = [0.094, 0.0135];
  const bar = tinted(taperTube([
    new Vec3(-reach, BAND.y, back), new Vec3(-reach, 0.0, back * 0.45), new Vec3(-reach * 0.88, 0, 0.012),
    new Vec3(-reach * 0.6, 0, 0), new Vec3(reach * 0.6, 0, 0),
    new Vec3(reach * 0.88, 0, 0.012), new Vec3(reach, 0, back * 0.45), new Vec3(reach, BAND.y, back),
  ], () => r, 18, 7), STEEL);
  const feet = [-reach, reach].map(
    (x) => tinted(shapes.cylinder(0.022, 0.026, 0.012, 12).rotateX(-Math.PI / 2), STEEL_WORN).translate(x, BAND.y, back)
  );
  return together([band, ...studs, bar, ...feet]);
}

