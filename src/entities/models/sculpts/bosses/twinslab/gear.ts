// What Slab wears (m, a man's measures): steel over his shoulders, wrists and knees, a yoke plank across his back with
// five little skulls sat along it, strapped to his shoulder blades; a torn shawl off his right shoulder, a rolled belt
// and a rope, a loincloth of rags in two layers, and the ring his brother's chain runs from.
import { CatmullRom3, Vec3, type Geometry, type Node, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { BodyForm, type Tone } from '../../../form/bodyForm';
import { emberBall } from '../../../form/boneFace';
import { fringed, smooth, type Sheet } from '../../../form/cloth';
import { drapeLie, tongues } from '../../../form/drapes';
import { lame, together } from '../../../form/forged';
import { placed, stood, tinted } from '../../../form/pieces';
import { rope, strap } from '../../../form/ropes';
import { LITTLE_EYE, littleEyes, littleSkull } from '../../../form/skulls';
import { smoothed, strand } from '../../../form/strand';
import { slab } from '../../../sdf';
import { lathe, noise3, taperTube } from '../../../shapes';
import {
  BONES, CLOTH, CLOTH_DEEP, DARK, EMBER, HOT, LEATHER, LEATHER_EDGE, ROPE, STEEL, STEEL_WORN, WOOD, YARN,
} from './tones';

const TURN = Math.PI * 2;
const vec = (points: Vec3Tuple[]): Vec3[] => points.map((point) => new Vec3(...point));

/** A stud: a rivet of a few triangles, for iron with many of them. */
export const stud = (r: number, at: Vec3Tuple, way: Vec3Tuple, tone: Tone = STEEL_WORN): Geometry => (
  stood(tinted(lathe([[r, 0], [r * 0.72, r * 0.6], [0.001, r * 0.82]], 6), tone), at, way)
);

/** The left pauldron on its shoulder's joint: a cap whole round over the joint, its inner edge on the harness's strap,
 *  and two lames under it, each lapping over the next. */
export function pauldron(): Geometry {
  const lames = [
    { half: [0.15, 0.124, 0.16], high: 1.12, low: 1.88, dip: 0.16, round: 1.8, down: 0.05, rivets: 5 },
    { half: [0.152, 0.122, 0.162], high: 0.72, low: 1.42, dip: 0.18, round: 2.3, down: 0.024, rivets: 5 },
    { half: [0.143, 0.116, 0.153], high: 0.02, low: 0.98, dip: 0.16, round: 3.1, down: 0, rivets: 6 },
  ] as const;
  const plates = lames.map(({ half, down, ...look }, i) => (
    lame({
      half: [...half], ...look, flare: 0.02, cols: 16, rim: 18,
    }, STEEL.map((c) => c * (0.88 + 0.1 * i)) as Tone, STEEL_WORN, 0.0082)
      .translate(0, -down, 0)
  ));
  return placed(together(plates), [-0.022, -0.006, 0], [0, 0, -0.46]);
}

/** The strap that holds the yoke to his left shoulder, on the chest's joint: one loop, from the yoke's back over it and
 *  the shoulder, down before his ribs, under his arm and up over the shoulder blade to the yoke again. */
export function harness(): Geometry {
  const loop: Vec3Tuple[] = [
    [0.15, 0.585, -0.246], [0.15, 0.65, -0.244], [0.15, 0.674, -0.208], [0.151, 0.672, -0.12], [0.152, 0.663, -0.03],
    [0.149, 0.648, 0.05], [0.142, 0.61, 0.122], [0.137, 0.555, 0.157], [0.139, 0.48, 0.171], [0.158, 0.41, 0.18],
    [0.21, 0.358, 0.15], [0.262, 0.332, 0.075], [0.284, 0.326, -0.01], [0.268, 0.345, -0.1], [0.225, 0.4, -0.188],
    [0.176, 0.485, -0.226],
  ];
  const middle = new Vec3(0.11, 0.5, -0.03);
  return strap(
    new CatmullRom3(vec([...loop, loop[0]])).getPoints(44), (at) => at.clone().sub(middle), 0.038, 0.008, LEATHER,
    LEATHER_EDGE
  );
}
export const buckles = (): Geometry => together([
  tinted(shapes.torus(0.027, 0.0066, 5, 4, TURN).rotateZ(Math.PI / 4), STEEL_WORN).rotateX(-0.12)
    .translate(0.138, 0.525, 0.173),
  stud(0.0105, [0.15, 0.63, -0.255], [0, 0, -1]),
]);

/** where the yoke's plank lies on the chest's joint: its middle, half its length, height and depth (m) */
const YOKE = { at: [0, 0.628, -0.208] as Vec3Tuple, half: 0.272, high: 0.036, deep: 0.027 };

export function yokeForm(root: Node, chest: Node): BodyForm {
  const form = new BodyForm(root, [chest]);
  form.size = 0.4;
  const { at, half, high, deep } = YOKE;
  // (a beam lying along x: the slab's own length is up)
  form.on(chest, WOOD).placed(at, [0, 0, Math.PI / 2])
    .hide(slab(half, -half, high, high, deep, deep, 0, 0.007), 0.002);
  const grain = noise3(23);
  const line = (y: number, z: number, x: number): number => grain(x * 3, y * 70, z * 70);
  form.lumps = (x, y, z) => (line(y, z, x) - 0.5) * 0.009;
  form.mottle = (x, y, z, out) => {
    const dark = line(y * 1.6 + 3, z * 1.6, x * 1.4);
    out.set(0.62 + 0.75 * dark, 0.6 + 0.75 * dark, 0.58 + 0.75 * dark);
  };
  return form;
}
export function yokeIron(): Geometry {
  const { at: [x, y, z], half, high, deep } = YOKE;
  return together([-1, 1].flatMap((side) => {
    const along = x + side * (half - 0.035);
    return [
      stud(0.0135, [along, y, z - deep - 0.001], [0, 0, -1]),
      stud(0.0115, [along, y + high * 0.2, z + deep], [0, 0, 1]),
    ];
  }));
}

/** the five little skulls along the yoke, from his left: how far across, their turn, their size against a man's */
const HEADS: [number, number, number][] = [
  [0.222, 0.2, 0.6], [0.113, -0.12, 0.64], [0.0, 0.05, 0.62], [-0.112, 0.16, 0.65], [-0.222, -0.18, 0.6],
];
const sat = (geometry: Geometry, [x, turn, k]: [number, number, number]): Geometry => (
  geometry.scale(k, k, k).rotateY(turn).translate(x, YOKE.at[1] + YOKE.high - 0.002, YOKE.at[2])
);
export function yokeSkulls(): Geometry {
  const skull = littleSkull(BONES, DARK, 380);
  return together(HEADS.map((head) => sat(skull.clone(), head)));
}
/** A little skull's two lights, facing ahead, of a man's size. */
export const littleLights = (hot: Tone, light: Tone): Geometry => together(littleEyes().map(({ x, y, z }) => (
  emberBall(LITTLE_EYE.r * 1.3, hot, light, 6).translate(x, y, z)
)));
export const yokeLights = (): Geometry => together(HEADS.map((head) => sat(littleLights(HOT, EMBER), head)));

/** A bracer round the left forearm, on its elbow's joint: a flared band of steel, its rims rolled, two rows of
 *  rivets. */
export function bracer(): Geometry {
  const [foot, top] = [-0.332, -0.156];
  const at = (y: number): number => 0.067 + 0.024 * smooth(foot, top, y) + 0.004 * smooth(foot + 0.03, foot, y);
  const heights = Array.from({ length: 5 }, (_, i) => foot + ((top - foot) * i) / 4);
  const shell = tinted(lathe(heights.map((y) => [at(y), y]), 16), STEEL);
  const inside = tinted(
    lathe([...heights].reverse().map((y) => [at(y) - 0.006, y]), 12), STEEL.map((c) => c * 0.4) as Tone
  );
  const rims = [foot, top].map(
    (y) => tinted(shapes.torus(at(y), 0.0088, 5, 16).rotateX(Math.PI / 2), STEEL_WORN).translate(0, y, 0)
  );
  const studs = [foot + 0.028, top - 0.028].flatMap((y, row) => Array.from({ length: 5 }, (_, k) => {
    const turn = ((k + row * 0.5) / 5) * TURN;
    return stud(0.0085, [Math.sin(turn) * at(y), y, Math.cos(turn) * at(y)], [Math.sin(turn), 0, Math.cos(turn)]);
  }));
  return together([shell, inside, ...rims, ...studs]).scale(1, 1, 0.92);
}

/** A knee's cop on the left shin's joint: a round dome over the kneecap, its rim rolled and riveted. */
export function kneeCop(): Geometry {
  const [r, deep] = [0.08, 0.05];
  const dome = tinted(lathe(Array.from({ length: 5 }, (_, i): [number, number] => {
    const turn = (i / 4) * (Math.PI / 2);
    return [Math.max(0.0005, Math.cos(turn) * r), Math.sin(turn) * deep];
  }), 14), STEEL);
  const rim = tinted(shapes.torus(r + 0.002, 0.009, 5, 16).rotateX(Math.PI / 2), STEEL_WORN);
  const studs = Array.from({ length: 5 }, (_, k) => {
    const turn = ((k + 0.5) / 5) * TURN;
    return stud(
      0.0076, [Math.sin(turn) * r * 0.84, deep * 0.52, Math.cos(turn) * r * 0.84], [Math.sin(turn), 0.8, Math.cos(turn)]
    );
  });
  return placed(together([dome, rim, ...studs]), [0.002, 0.018, 0.076], [Math.PI / 2, 0, 0]);
}
export function kneeStrap(): Geometry {
  const loop = Array.from({ length: 13 }, (_, i) => {
    const turn = 0.75 + (i / 12) * (TURN - 1.5);
    return new Vec3(Math.sin(turn) * 0.092, 0.012 - 0.018 * Math.cos(turn), Math.cos(turn) * 0.104);
  });
  return strap(loop, (at) => new Vec3(at.x, 0, at.z), 0.026, 0.007, LEATHER, LEATHER_EDGE);
}

/** the belt's oval round his hips: half its width, how far ahead and behind (m) */
const BELT = { wide: 0.226, ahead: 0.158, behind: 0.17 };
const round = (turn: number, out: number, y: number): Vec3 => new Vec3(
  Math.sin(turn) * (BELT.wide + out), y, Math.cos(turn) * ((Math.cos(turn) > 0 ? BELT.ahead : BELT.behind) + out),
);

/** The rolled cloth of his belt, on the body's joint, at the height `y`. */
export function beltForm(root: Node, body: Node, y: number): BodyForm {
  const form = new BodyForm(root, [body]);
  form.size = 0.5;
  const b = form.on(body, CLOTH);
  for (const [out, up, r, phase] of [[-0.006, 0.016, 0.026, 0], [0.004, -0.018, 0.025, 2]] as const) {
    const loop = Array.from({ length: 29 }, (_, i): Vec3Tuple => {
      const turn = (i / 28) * TURN;
      const at = round(turn, out + 0.004 * Math.sin(turn * 5 + phase), y + up + 0.006 * Math.sin(turn * 3 + phase));
      return [at.x, at.y, at.z];
    });
    b.hide(strand(loop, loop.map((_, i) => r * (1 + 0.12 * Math.sin(i * 1.9 + phase)))), 0.008);
  }
  const wool = noise3(83);
  form.lumps = (x, high, z) => (
    (wool(x * 30, high * 30, z * 30) - 0.5) * 0.006 + 0.003 * Math.sin(
      (Math.atan2(x, z) * 9 + high * 60) + wool(x * 9, high * 9, z * 9) * 5
    )
  );
  return form;
}

/** The rope over the belt, its knot before him to his left, and its two ends hanging, on the body's joint. */
export function beltRope(y: number): Geometry {
  const r = 0.0165;
  const look = { lay: 8, sides: 4, steps: 5 };
  const knot = round(0.12, 0.034, y - 0.024);
  const loop = Array.from({ length: 41 }, (_, i) => {
    const turn = 0.12 + (i / 40) * TURN;
    return round(turn, 0.03, y - 0.004 - 0.02 * Math.cos(turn - 0.12) + 0.004 * Math.sin(turn * 4));
  });
  const end = (points: Vec3Tuple[]): Geometry => rope(
    points.map(([x, down, z]) => knot.clone().add(new Vec3(x, down, z))), r * 0.92, ROPE, look
  );
  return together([
    rope(loop, r, ROPE, look),
    rope([
      [-0.034, 0.016, 0.0], [-0.02, -0.014, 0.022], [0.012, -0.016, 0.028], [0.03, 0.008, 0.012], [0.008, 0.026, 0.016],
      [-0.022, 0.006, 0.024], [-0.01, -0.028, 0.008],
    ].map(
      ([x, up, z]) => knot.clone().add(new Vec3(x, up, z)),
    ), r * 1.05, ROPE, look),
    end([[-0.008, -0.016, 0.012], [-0.016, -0.08, 0.024], [-0.012, -0.15, 0.026], [-0.02, -0.235, 0.022]]),
    end([[0.014, -0.014, 0.01], [0.03, -0.07, 0.022], [0.026, -0.13, 0.026], [0.034, -0.172, 0.022]]),
  ]);
}

/** The ring's middle on the body's joint of the small rig, from its place on the grown one's belt. */
export const ringPlace = (
  [x, down, z]: Vec3Tuple, beltY: number, grown: number
): Vec3 => new Vec3(x / grown, beltY + down / grown, z / grown);

/** The ring his chain runs from, hung in a loop of hide off his belt, on the body's joint. */
export const chainRing = (at: Vec3): Geometry => (
  tinted(shapes.torus(0.043, 0.0125, 7, 18), STEEL_WORN).rotateX(-0.12).rotateY(Math.atan2(at.x, at.z)).translate(at.x, at.y, at.z)
);
export function ringLoop(at: Vec3, y: number): Geometry {
  const out = new Vec3(at.x, 0, at.z).normalize();
  const side = (off: number, high: number): Vec3 => at.clone().addScaledVector(out, off).setY(high);
  const line = [
    side(-0.045, y + 0.046), side(-0.005, y + 0.03), side(0.012, y - 0.01), side(0.016, at.y + 0.03),
    side(-0.002, at.y + 0.018), side(-0.02, at.y + 0.04),
  ];
  const points = new CatmullRom3(line).getPoints(12);
  // (its outer side turned with it, square to its way: up over the belt, out down its front, down under the ring)
  const outer = (at: Vec3, i: number): Vec3 => {
    const way = (points[i + 1] ?? at).clone().sub(points[i - 1] ?? at);
    return out.clone().multiplyScalar(-way.y).setY(way.dot(out));
  };
  return strap(points, outer, 0.04, 0.008, LEATHER, LEATHER_EDGE);
}

const faded = (tone: Tone, u: number, v: number): Tone => (
  tone.map((share) => share * (0.8 + 0.34 * v + 0.16 * Math.sin(u * 31) * Math.sin(v * 17 + u * 5))) as Tone
);

/** His loincloth in the root's space at rest, hung on [the body, his left thigh, his right]: `layer` 0 the long rags
 *  under, 1 the shorter ones over them. Open over his left thigh, longest behind. */
export function loincloth(y: number, layer: 0 | 1): Geometry {
  const long = layer ? 0.3 : 0.475;
  const lie = drapeLie({
    line: [[y - long, 0.262 + layer * 0.006], [y - long * 0.5, 0.248 + layer * 0.012], [y, 0.218 + layer * 0.012]],
    round: 0.72, folds: layer ? 13 : 11, deep: (high) => 0.006 + 0.032 * smooth(y - 0.03, y - 0.24, high), lean: 0.3,
    open: () => 0, seed: 31 + layer * 6,
  });
  const torn = tongues(17 + layer * 4, layer ? 17 : 15, layer ? 0.52 : 0.4, 0.07);
  const wear = noise3(53 + layer);
  const sheet: Sheet = {
    cols: 76, rows: 7, size: [1.5, long], at: lie, closed: true,
    // (how long it is round him: short over his left thigh and at his sides, long between his legs and behind)
    hem: (u) => {
      const [turn, left] = [u * TURN, Math.abs(u - 0.115)];
      const middle = smooth(0.95, 0.2, Math.abs(Math.atan2(Math.sin(turn + 0.12), Math.cos(turn + 0.12))));
      const behind = smooth(1.75, 2.5, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))));
      const cut = 1 - 0.42 * smooth(0.075, 0.03, left);
      return Math.max(0.12, (0.6 + 0.4 * Math.max(middle * 0.92, behind)) * cut * torn(u));
    },
    hole: (u, v) => v > 0.35 && wear(u * 30, v * 8, 1) > 0.82,
    tone: (u, v) => faded(layer ? CLOTH : CLOTH_DEEP.map((c) => c * 1.5) as Tone, u, v),
    hung: (u, v) => {
      const across = Math.sin(u * TURN);
      const share = smooth(0.12, 0.6, Math.abs(across)) * smooth(0.1, 0.9, v * (layer ? 0.7 : 1)) * 0.62;
      return [[0, 1 - share], [across > 0 ? 1 : 2, share]];
    },
  };
  return fringed(sheet, { count: 64, long: 0.05, wide: 0.009, seed: 71 + layer, tone: YARN });
}

/** how far ahead of the chest's joint a cloth lies on his ribs, `x` across (m) */
const onRibs = (x: number): number => 0.214 - 0.95 * Math.max(0, Math.abs(x) - 0.115) ** 1.12;

/** The shawl's thick folds, thrown over his right shoulder from before him to under the yoke, on the chest's joint. */
export function shawlForm(root: Node, chest: Node): BodyForm {
  const form = new BodyForm(root, [chest]);
  form.size = 0.5;
  const b = form.on(chest, CLOTH);
  const wool = noise3(89);
  for (let i = 0; i < 5; i++) {
    const x = -0.092 - i * 0.035;
    const line = ([
      [x - 0.022, 0.4 + 0.012 * i, onRibs(x - 0.022) - 0.012], [x - 0.012, 0.52, onRibs(x) - 0.03],
      [x, 0.622 - i * 0.003, 0.1 - i * 0.008], [x + 0.004, 0.664 - i * 0.006, 0.0],
      [x + 0.008, 0.654 - i * 0.004, -0.1], [x + 0.01, 0.61, -0.168], [x + 0.01, 0.56, -0.2],
    ] as Vec3Tuple[]).map(([a, high, z], k): Vec3Tuple => [
      a + 0.006 * Math.sin(k * 2.1 + i * 1.7), high, z + 0.005 * Math.sin(k * 1.7 + i * 2.3),
    ]);
    b.in(CLOTH.map((share) => share * (1.18 - 0.1 * (i % 2))) as Tone).hide(
      strand(smoothed(line, 3), [0.012, 0.024, 0.029, 0.028, 0.028, 0.022, 0.012]), 0.013
    );
  }
  form.lumps = (x, y, z) => (wool(x * 30, y * 30, z * 30) - 0.5) * 0.006;
  return form;
}

/** The shawl's falling cloth, before him (`way` 1) and longer behind (-1), where it's hung over the yoke's plank and
 *  falls clear of his spine, on the chest's joint. */
export function shawlFall(way: 1 | -1): Geometry {
  const behind = way < 0;
  const [top, long, wide] = behind ? [YOKE.at[1] + YOKE.high + 0.003, 0.62, 0.205] : [0.55, 0.46, 0.155];
  const [over, back] = [YOKE.deep * 1.4, YOKE.deep - YOKE.at[2] + 0.006];
  const seed = behind ? 43 : 47;
  const torn = tongues(seed, behind ? 6 : 4, behind ? 0.34 : 0.4, 0.06);
  const wear = noise3(seed + 3);
  return stripped(fringed({
    cols: behind ? 30 : 24, rows: behind ? 12 : 7, size: [wide * 1.8, long], hem: torn,
    at: (u, v, out) => {
      // (its outer face out: before him from his right side to the middle, behind him the other way)
      const across = behind ? 1 - u : u;
      // (gathered on his shoulder and spreading as it falls, in deep soft folds)
      const spread = behind ? 1 + 0.2 * v : 0.95 + 0.5 * v;
      const x = (behind ? -0.262 - 0.012 * v : -0.158 - 0.045 * v) + (across - (behind ? 0 : 0.5)) * wide * spread;
      const pleat = Math.sin(across * (behind ? 24 : 19) + 1.7 * Math.sin(v * 2.4 + across * 4));
      const gone = v * long;
      if (behind) {
        // (from the plank's top over its back edge, and down)
        const down = Math.max(0, gone - over);
        const fold = (0.5 + 0.5 * pleat) * (0.004 + 0.034 * smooth(0.02, 0.24, down));
        const deep = back - Math.max(0, over - gone) + 0.008 * smooth(0, 0.2, down) - 0.03 * smooth(0.35, 0.6, down);
        out.set(x + 0.006 * Math.cos(across * 26) * smooth(0, 0.1, down), top - down, -(deep + fold));
        return;
      }
      const depth = 0.01 + 0.026 * smooth(0, 0.4, v);
      out.set(
        x + 0.006 * Math.cos(across * 26), top - gone - 0.03 * across,
        onRibs(x) + 0.004 - 0.03 * smooth(0.55, 1, v) + depth * pleat
      );
    },
    hole: (u, v) => v > 0.4 && wear(u * 9, v * 9, 2) > 0.82,
    tone: (u, v) => faded(CLOTH, u, v),
    hung: () => [[0, 1]],
  }, { count: behind ? 40 : 26, long: 0.05, wide: 0.0085, seed, tone: YARN }));
}

/** a sheet fixed to one joint, without the skin it was woven with */
function stripped(geometry: Geometry): Geometry {
  geometry.deleteAttribute('skinIndex');
  geometry.deleteAttribute('skinWeight');
  return geometry;
}

/** A rope of skulls' loop on its joint, and a skull's cord on its knot's. */
export const beltLoop = (points: Vec3[], tone: Tone = ROPE): Geometry => rope(
  points, 0.0105, tone, { lay: 11, sides: 3, steps: 5 }
);
export const cord = (long: number, tone: Tone = ROPE): Geometry => together([
  tinted(
    taperTube([new Vec3(0, 0.004, 0), new Vec3(0.001, -long * 0.5, 0), new Vec3(0, -long, 0)], () => 0.0048, 2, 4), tone
  ),
  tinted(shapes.sphere(0.0165, 6, 4).scale(1, 0.85, 1), tone),
]);
