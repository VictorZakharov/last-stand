// What Reliquary carries (m, a man's measures): a casket of bronze like a little chapel, its pitched roof on an arcade
// of round arches, a small skull lit inside it; the string of bone beads with its star; the rope round its waist; and
// the skulls that circle it.
import { CatmullRom3, floats, Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { litAt } from '../../../form/eyes';
import { together } from '../../../form/forged';
import { placed, stood, tinted } from '../../../form/pieces';
import { rope } from '../../../form/ropes';
import { littleSkull } from '../../../form/skulls';
import { lathe, taperTube } from '../../../shapes';
import { littleLights } from '../twinslab/gear';
import * as tones from './tones';

const TURN = Math.PI * 2;
/** the casket on its joint: half its width and depth to its columns, its floor, its arches' springing, its eaves, its
 *  ridge */
const HOUSE = { wide: 0.1, deep: 0.066, floor: -0.072, spring: -0.004, eaves: 0.03, ridge: 0.092 };
const EAVE = 0.088;

/** `geometry` lit by `glow` in a material whose light is read off the ramp. */
export function lit(geometry: Geometry, glow: number): Geometry {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('uv', floats(Array.from({ length: count }, () => [0, litAt(glow)]).flat(), 2));
  return geometry;
}
const box = (
  size: Vec3Tuple, at: Vec3Tuple, tone: Tone
): Geometry => tinted(shapes.box(...size), tone).translate(...at);
const finial = (at: Vec3Tuple, k = 1): Geometry => tinted(
  lathe([[0.0055, 0], [0.0038, 0.004], [0.0088, 0.011], [0.0066, 0.018], [0.0006, 0.028]], 6), tones.BRONZE_WORN,
).scale(k, k, k).translate(...at);
/** A column from the floor to `top`, its foot and its head thicker. */
const column = (x: number, z: number, r: number, top: number): Geometry => {
  const { floor } = HOUSE;
  return tinted(lathe([
    [r * 1.7, 0], [r * 1.7, 0.006], [r, 0.01], [r, top - floor - 0.01], [r * 1.7, top - floor - 0.005],
    [r * 1.7, top - floor],
  ], 5), tones.BRONZE_WORN).translate(x, floor, z);
};
/** A row of `count` round arches from `from` to `to` (x, z), on columns between them. */
function arcade(from: [number, number], to: [number, number], count: number): Geometry[] {
  const at = (share: number): [number, number] => [
    from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share,
  ];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]) / count;
  const arches = Array.from({ length: count }, (_, i) => {
    const points = Array.from({ length: 6 }, (__, k) => {
      const turn = (k / 5) * Math.PI;
      const [x, z] = at((i + 0.5 - 0.5 * Math.cos(turn)) / count);
      return new Vec3(x, HOUSE.spring + Math.sin(turn) * long * 0.55, z);
    });
    return tinted(taperTube(points, () => 0.0036, 5, 3), tones.BRONZE_WORN);
  });
  const columns = Array.from(
    { length: count - 1 }, (_, i) => column(...at((i + 1) / count), 0.0036, HOUSE.spring + 0.004)
  );
  return [...arches, ...columns];
}

/** a point of the roof's slope on its `side` (1 ahead), `up` it from the eaves (0) to the ridge (1), lying `off` over
 *  it */
const onRoof = (x: number, up: number, side: number, off: number): Vec3 => new Vec3(
  x, HOUSE.eaves + (HOUSE.ridge - HOUSE.eaves) * up + off * 0.8, side * (EAVE * (1 - up) + off * 0.6),
);
/** The marks chased on a slope: a wave, dots over and under it, ticks at its ends. */
function chasing(side: number): Geometry[] {
  const wave = Array.from({ length: 25 }, (_, i) => onRoof(
    -0.072 + (i / 24) * 0.144, 0.5 + 0.17 * Math.sin((i / 24) * TURN * 3), side, 0.0055
  ));
  const dots = [-0.048, 0, 0.048].flatMap((x) => [0.2, 0.8].map(
    (up) => tinted(shapes.sphere(0.0036, 5, 4), tones.BRONZE_WORN).translate(...onRoof(x, up, side, 0.0055).toArray())
  ));
  const ticks = [-0.09, -0.082, 0.082, 0.09].map((x) => tinted(
    taperTube([onRoof(x, 0.25, side, 0.0055), onRoof(x, 0.75, side, 0.0055)], () => 0.0018, 1, 3), tones.BRONZE_WORN
  ));
  return [tinted(taperTube(wave, () => 0.0022, 24, 3), tones.BRONZE_WORN), ...dots, ...ticks];
}
/** The wall under the roof at one end: a triangle facing `side`. */
function gable(side: number): Geometry {
  const x = side * (HOUSE.wide + 0.002);
  const wall = shapes.cylinder(1, 1, 0.006, 3).rotateX(Math.PI / 2).rotateY(Math.PI / 2);
  // (a prism of three sides stretched to the roof's own triangle)
  const high = HOUSE.ridge - HOUSE.eaves;
  const position = wall.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const top = position.getY(i) > 0.6;
    const middle = Math.abs(position.getY(i)) < 0.05 && Math.abs(position.getZ(i)) < 0.05;
    // (its feet changed over: laid as they come, the prism is turned inside out)
    const [y, z] = middle ? [high * 0.4, 0] : top ? [high, 0] : [0, -Math.sign(position.getZ(i)) * EAVE * 0.93];
    position.setXYZ(i, x + position.getX(i), HOUSE.eaves + y, z);
  }
  return tinted(wall, tones.BRONZE);
}

/** The casket's bronze, on its joint: dark, but for what's chased on its roof, which lights as it's raised. */
export function casket(): Geometry {
  const { wide, deep, floor, spring, eaves, ridge } = HOUSE;
  const slope = Math.atan2(ridge - eaves, EAVE);
  const long = Math.hypot(ridge - eaves, EAVE) + 0.006;
  const roof = [1, -1].map((side) => tinted(shapes.box(wide * 2 + 0.03, 0.007, long), tones.BRONZE)
    .rotateX(side * slope).translate(0, (ridge + eaves) / 2, (side * EAVE) / 2));
  const beam = (y: number, high: number, out: number, tone: Tone): Geometry[] => [
    ...[1, -1].map((side) => box([wide * 2 + out * 2, high, 0.013], [0, y, side * deep], tone)),
    ...[1, -1].map((side) => box([0.013, high, deep * 2], [side * wide, y, 0], tone)),
  ];
  const corners = [1, -1].flatMap((x) => [1, -1].map((z) => [x * wide, z * deep] as const));
  const metal = together([
    box([wide * 2 + 0.03, 0.009, deep * 2 + 0.03], [0, floor - 0.009, 0], tones.BRONZE_WORN),
    box([wide * 2 + 0.018, 0.009, deep * 2 + 0.018], [0, floor - 0.001, 0], tones.BRONZE),
    ...beam((spring + 0.02 + eaves) / 2 + 0.003, 0.014, 0.004, tones.BRONZE),
    box([wide * 2 + 0.034, 0.006, 0.012], [0, eaves, EAVE], tones.BRONZE_WORN),
    box([wide * 2 + 0.034, 0.006, 0.012], [0, eaves, -EAVE], tones.BRONZE_WORN),
    ...corners.flatMap(([x, z]) => [column(x, z, 0.0066, eaves), finial([x * 1.12, eaves + 0.002, z * 1.3], 0.85)]),
    ...arcade([-wide, deep], [wide, deep], 5), ...arcade([-wide, -deep], [wide, -deep], 5),
    ...arcade([wide, -deep], [wide, deep], 3), ...arcade([-wide, -deep], [-wide, deep], 3),
    ...roof, gable(1), gable(-1),
    box([wide * 2 + 0.034, 0.008, 0.011], [0, ridge + 0.004, 0], tones.BRONZE_WORN),
    finial([wide + 0.012, ridge + 0.006, 0], 1.1), finial([-wide - 0.012, ridge + 0.006, 0], 1.1),
  ]);
  return together([lit(metal, 0), lit(together([...chasing(1), ...chasing(-1)]), 0.8)]);
}

/** how large the skull in the casket is against a man's, and where it sits */
const INSIDE = { k: 0.5, at: [0, HOUSE.floor + 0.004, -0.006] as Vec3Tuple };
export const relic = (): Geometry => (
  littleSkull(tones.BONES, tones.DARK, 320).scale(INSIDE.k, INSIDE.k, INSIDE.k).translate(...INSIDE.at)
);
/** The light in the casket: the skull's two eyes, and a haze behind it, dying out to the walls. */
export function relicLight(): Geometry {
  const haze = shapes.plane(HOUSE.wide * 1.9, 0.09, 8, 5);
  const position = haze.getAttribute('position');
  const [colours, uvs]: number[][] = [[], []];
  for (let i = 0; i < position.count; i++) {
    const near = Math.max(0, 1 - Math.hypot(position.getX(i) / (HOUSE.wide * 0.95), position.getY(i) / 0.045));
    colours.push(...tones.COLD.map((share) => share * (0.05 + 0.4 * near)));
    uvs.push(0, litAt(0.01 + 0.2 * near ** 1.6));
  }
  haze.setAttribute('color', floats(colours, 3));
  haze.setAttribute('uv', floats(uvs, 2));
  const eyes = littleLights(tones.HOT, tones.COLD).scale(INSIDE.k, INSIDE.k, INSIDE.k).translate(...INSIDE.at);
  return together([haze.translate(0, HOUSE.floor + 0.045, -HOUSE.deep + 0.012), eyes]);
}

/** a circling skull's size against a man's, its middle on its joint */
const ORBITING = 0.6;
const circling = (geometry: Geometry): Geometry => (
  geometry.translate(0, -0.07, -0.01).scale(ORBITING, ORBITING, ORBITING)
);
export const orbiter = (): Geometry => circling(littleSkull(tones.BONES, tones.DARK, 440));
export const orbiterLight = (): Geometry => circling(littleLights(tones.HOT, tones.COLD));

/** The beads' string on the chest's joint, from either side of the neck to the medallion on its breastbone. */
const STRING = new CatmullRom3([
  [0.05, 0.69, -0.05], [0.066, 0.672, 0.02], [0.056, 0.62, 0.082], [0.03, 0.558, 0.118],
].map(([x, y, z]) => new Vec3(x, y, z)));
const MEDAL = { at: [0, 0.515, 0.132] as Vec3Tuple, r: 0.036 };
export function beads(): Geometry {
  const count = 9;
  const half = [1, -1].flatMap((side) => Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const [at, way] = [STRING.getPointAt(t), STRING.getTangentAt(t)];
    const r = i % 2 ? 0.0098 : 0.0125;
    const bead = stood(tinted(
      shapes.sphere(r, 6, 4).scale(1, i % 2 ? 1.35 : 0.86, 1), i % 2 ? tones.BONE : tones.WORN
    ), [0, 0, 0], [way.x * side, way.y, way.z]);
    return bead.translate(at.x * side, at.y, at.z);
  }));
  return together(half);
}
/** The medallion: a disc with a raised rim and a star of eight points. */
export function medal(): Geometry {
  const { r, at } = MEDAL;
  const disc = tinted(shapes.cylinder(r, r, 0.007, 18).rotateX(Math.PI / 2), tones.BRONZE);
  const rim = tinted(shapes.torus(r, 0.0042, 5, 20), tones.BRONZE_WORN).translate(0, 0, 0.003);
  const star = Array.from({ length: 8 }, (_, i) => {
    const turn = (i / 8) * TURN;
    const long = r * (i % 2 ? 0.56 : 0.8);
    return tinted(taperTube([
      new Vec3(0, 0, 0.0036), new Vec3(Math.sin(turn) * long, Math.cos(turn) * long, 0.0036),
    ], (t) => 0.0042 * (1 - t) + 0.0006, 1, 4), tones.BRONZE_WORN);
  });
  return lit(placed(together([disc, rim, ...star]), at, [-0.16, 0, 0]), 0);
}

/** The rope round its waist on the body's joint: two turns, a knot before it, a long end and a short one. */
export function belt(y: number): Geometry {
  const [wide, deep, r] = [0.178, 0.154, 0.0112];
  const look = { lay: 9, sides: 3, steps: 5 };
  const round = (turn: number, up: number): Vec3 => new Vec3(Math.sin(turn) * wide, y + up, Math.cos(turn) * deep);
  const loop = (up: number, tilt: number): Geometry => rope(
    Array.from({ length: 35 }, (_, i) => round((i / 34) * TURN, up + tilt * Math.sin((i / 34) * TURN))), r, tones.ROPE,
    look,
  );
  const knot = round(0, 0);
  const tied = (points: Vec3Tuple[], thick = r): Geometry => rope(
    points.map(([x, up, z]) => knot.clone().add(new Vec3(x, up, z))), thick, tones.ROPE, look
  );
  return together([
    loop(0.012, 0.006), loop(-0.013, -0.008),
    tied([
      [-0.026, 0.012, 0.004], [-0.014, -0.012, 0.016], [0.01, -0.012, 0.02], [0.022, 0.008, 0.01], [0.004, 0.02, 0.012],
      [-0.018, 0.004, 0.018], [-0.006, -0.022, 0.008],
    ], r * 1.1),
    tied([[-0.004, -0.016, 0.01], [-0.008, -0.12, 0.02], [-0.004, -0.27, 0.026], [-0.008, -0.42, 0.028]], r * 0.92),
    tied([[0.012, -0.014, 0.008], [0.03, -0.07, 0.016], [0.034, -0.15, 0.02], [0.03, -0.2, 0.02]], r * 0.92),
  ]);
}
