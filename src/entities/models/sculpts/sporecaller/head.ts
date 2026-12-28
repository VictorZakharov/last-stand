// The Sporecaller's head (m): an old man's kind, tired face under a broad mushroom's cap: heavy lids over green eyes, a
// round nose, cheeks, tufted brows sloping down, a long wavy beard, and the cap's frilled veil round the back of his neck.
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { mulberry } from '../../../../util';
import { BodyForm, type Brush, type Tone } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { eyeball, eyeParts } from '../../form/eyes';
import { locks, type Lock } from '../../form/locks';
import { lid, socket, type EyeSeat } from '../../form/sockets';
import { smooth, still } from '../../form/cloth';
import { placed } from '../../form/pieces';
import { mixed, NO_HOLES, skirtLie, WHOLE } from '../../form/robes';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { noise3 } from '../../shapes';
import { CAP, CAP_DARK, FLUSH, FOLD, GILL, GILL_DARK, HAIR, HAIR_DARK, RIM, SKIN } from './tones';

const TURN = Math.PI * 2;
const EYE: EyeSeat = { at: [0.0325, 0.05, 0.0665], r: 0.0148 };
/** how large his face, his hair and his eyes are, about the head's joint */
export const FACE = 1.4;

/** His head laid on its joint, tipped back on it by `tip` (rad). */
export function headForm(j: Joints, tip: number): BodyForm {
  const form = new BodyForm(j.root, [j.head]);
  form.size = 0.5;
  // (an old man's skin, not stone: its hollows only a little darker)
  form.darkest = 0.36;
  const turned: Vec3Tuple = [tip, 0, 0];
  const head = form.on(j.head, SKIN).placed([0, 0, 0], turned, FACE);
  head.hide(ellipsoid(0, 0.035, 0.0, 0.081, 0.105, 0.077), 0.02);
  head.hide(strand([[0, -0.02, -0.01], [0, -0.16, -0.02]], [0.05, 0.052]), 0.03);
  // his nose: a narrow bridge, a great round end, a little red
  head.hide(strand(smoothed([[0, 0.066, 0.076], [0, 0.042, 0.0875], [0, 0.024, 0.099]], 2), [0.0095, 0.0088, 0.0105, 0.013]), 0.007);
  head.in(FLUSH).hide(ellipsoid(0, 0.0125, 0.1075, 0.0222, 0.0202, 0.0215), 0.006);
  // a full, smooth forehead: ridges across it held hollows that read as two more eyes, shut
  head.in(SKIN).hide(ellipsoid(0, 0.104, 0.034, 0.066, 0.036, 0.046), 0.016);
  form.pair(j.head, j.head, (brush) => faceSide(brush.placed([0, 0, 0], turned, FACE)), SKIN);
  return form;
}

/** Its left side of the face. */
function faceSide(b: Brush): void {
  b.in(FLUSH).hide(ellipsoid(0.0195, 0.0085, 0.0975, 0.0112, 0.0102, 0.0125), 0.0045);
  // a full cheek under the eye, and one beside it down into the beard
  b.in(SKIN).hide(ellipsoid(0.046, 0.013, 0.062, 0.026, 0.0205, 0.0235), 0.01);
  b.in(FLUSH).stain(ellipsoid(0.044, 0.012, 0.086, 0.02, 0.014, 0.012), FLUSH, 0.012);
  b.in(SKIN).hide(ellipsoid(0.064, 0.012, 0.035, 0.024, 0.035, 0.035), 0.016);
  // the brow, one soft swell from his forehead down to the lid, its inner end raised: kind, and a little sad
  b.hide(strand(smoothed([[0.012, 0.0845, 0.074], [0.034, 0.081, 0.0735], [0.063, 0.0625, 0.054]], 3), [0.0125, 0.0142, 0.0125]), 0.014);
  // the eye: its upper lid sloping down to the outer corner, a soft bag beneath it
  socket(b, EYE, { wide: [1.2, 1.05], folds: [], inside: FOLD, lie: () => 0 });
  lid(b, EYE, { edge: (round) => 0.56 - 0.24 * round, over: 1, tone: SKIN, thick: 0.005, rows: 2, reach: 1.45 });
  lid(b, EYE, { edge: (round) => -0.58 - 0.06 * round, over: -1, tone: SKIN, thick: 0.0044, rows: 2, reach: 1.45 });
  b.in(SKIN).over(strand(smoothed([[0.0165, 0.0345, 0.0765], [0.033, 0.0285, 0.0775], [0.052, 0.036, 0.0635]], 3), [0.0045, 0.0078, 0.0045]), 0.009);
  b.hide(ellipsoid(0.083, 0.03, -0.004, 0.011, 0.024, 0.016), 0.008);
}

/** Where his beard lies, `turn` round his chin from ahead and `down` it (0 under his nose, 1 its tip), `off` m out. */
function onBeard(turn: number, down: number, off: number): Vec3Tuple {
  const wide = through([[0, 0.075], [0.15, 0.079], [0.45, 0.067], [0.75, 0.042], [1, 0.012]], down) + off;
  const ahead = through([[0, 0.086], [0.2, 0.1], [0.5, 0.106], [0.8, 0.1], [1, 0.094]], down) + off;
  const middle = through([[0, 0.02], [0.3, 0.042], [0.6, 0.066], [1, 0.086]], down);
  // (higher at the sides, up to his ears)
  return [Math.sin(turn) * wide, -0.002 - down * 0.265 + 0.05 * (1 - down) * Math.min(1, Math.abs(turn) / 1.5) ** 2, middle + Math.cos(turn) * (ahead - middle)];
}

/** The value at `x` of a line through `points`, smooth between them. */
function through(points: readonly (readonly [number, number])[], x: number): number {
  const next = Math.max(1, points.findIndex(([at]) => at >= x));
  const [[from, a], [to, b]] = [points[next - 1], points[next]];
  return a + (b - a) * smooth(0, 1, (x - from) / (to - from));
}

/** His eyes, green, looking ahead and a little down. */
export function eyes(): Geometry {
  const parts = eyeParts([0.2, 0.42, 0.02], 0.5, [0.5, 0.45, 0.34]);
  const ball = (): Geometry => eyeball({ r: EYE.r, iris: 0.62, pupil: 0.4, parts, glint: 0.22 }).rotateX(0.08);
  const [x, y, z] = EYE.at;
  return mergeGeometries([ball().rotateY(-0.04).translate(x, y, z), ball().rotateY(0.04).translate(-x, y, z)])!.scale(FACE, FACE, FACE);
}

/** His beard: its dark body, and three layers of locks falling down it, each over the roots of the one below, their ends
 *  curling round. */
export function beard(): Geometry {
  const random = mulberry(17);
  const list: Lock[] = [];
  const layer = (count: number, spread: number, from: number, to: [number, number], off: number, wide: number): void => {
    for (let i = 0; i < count; i++) {
      const share = ((i + 0.35 + random() * 0.3) / count - 0.5) * 2;
      const turn = share * spread;
      const start = from + random() * 0.05;
      const end = to[0] + (to[1] - to[0]) * Math.abs(share) + (random() - 0.5) * 0.12;
      const lean = (random() - 0.5) * 0.3;
      list.push({
        from: onBeard(turn, start, -0.008), via: onBeard(turn * 0.97 + lean * 0.5, (start + end) / 2, off + 0.004 + random() * 0.004),
        to: onBeard(turn * 0.9 + lean, end, off + random() * 0.006), out: [Math.sin(turn), 0.05, Math.cos(turn)],
        wide: wide * (0.8 + random() * 0.45), wave: 0.021, hook: (random() < 0.5 ? -1 : 1) * (random() < 0.45 ? 0.3 : 2.4 + random() * 1.6),
      });
    }
  };
  layer(13, 1.2, 0.36, [1.12, 0.84], 0.002, 0.021);
  layer(17, 1.6, 0.14, [0.92, 0.62], 0.007, 0.0205);
  layer(17, 1.75, -0.05, [0.68, 0.5], 0.012, 0.0195);
  // the moustache, from under the nose out over the lip and down past the mouth
  for (const side of [1, -1]) {
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const down = random() * 0.02;
      list.push({
        from: [side * (0.002 + t * 0.021), 0.0 + t * 0.004, 0.106 - t * 0.009], via: [side * (0.021 + t * 0.03), -0.026 + t * 0.012, 0.1175 - t * 0.018],
        to: [side * (0.032 + t * 0.042), -0.094 + t * 0.04 - down, 0.114 - t * 0.036], out: [side * (0.15 + t * 0.5), 0.12, 1],
        wide: 0.0145, wave: 0.004, hook: side * (i % 2 ? 2.6 : 0.9),
      });
    }
  }
  const body = still({
    cols: 18, rows: 7, hem: WHOLE, hole: NO_HOLES, size: [0.4, 0.3], closed: true,
    at: (u, v, out) => { out.set(...onBeard((0.5 - u) * TURN, v, -0.004)); },
    tone: () => mixed([0, 0, 0], HAIR_DARK, 0.6),
  });
  return joined([body, locks(list, { root: HAIR_DARK, tips: HAIRS, seed: 31, steps: 10, waves: 0.95, strands: 2 })]);
}

/** The tufts of his brows, and the hair by his ears. */
export function tufts(): Geometry {
  const random = mulberry(41);
  const [brows, sides]: Lock[][] = [[], []];
  for (const side of [1, -1]) {
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const from: Vec3Tuple = [side * (0.009 + t * 0.047), 0.0885 - t * t * 0.022 + (random() - 0.5) * 0.007, 0.0872 - t * t * 0.022];
      const long = 0.026 + random() * 0.012;
      brows.push({
        from, to: [from[0] + side * long * (0.75 + 0.2 * t), from[1] + long * (0.12 - t * 0.75), from[2] + 0.004 - t * 0.012],
        out: [side * (0.15 + t * 0.6), 0.45, 1], wide: 0.0098, bulge: 0.0045, wave: 0.001, curl: -side * 0.004,
      });
    }
    for (let i = 0; i < 7; i++) {
      const back = i * 0.0155;
      const low = -0.085 - random() * 0.05;
      sides.push({
        from: [side * 0.072, 0.098, 0.045 - back], via: [side * (0.0925 + random() * 0.005), 0.01, 0.048 - back * 1.05],
        to: [side * (0.092 + random() * 0.012), low, 0.046 - back * 1.2], out: [side, 0.1, 0.5 - i * 0.12],
        wide: 0.0165, wave: 0.01, hook: (random() < 0.5 ? -1 : 1) * (1.4 + random() * 2),
      });
    }
  }
  const look = { root: HAIR_DARK, tips: HAIRS, seed: 33, waves: 1.2 };
  return joined([locks(brows, { ...look, root: HAIR, steps: 3 }), locks(sides, { ...look, steps: 8, strands: 2 })]);
}

const HAIRS: Tone[] = [HAIR, HAIR.map((share) => share * 1.12) as Tone, HAIR.map((share) => share * 0.86) as Tone];
const joined = (parts: Geometry[]): Geometry => mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!.scale(FACE, FACE, FACE);

/** The cap: how wide and how high (m), on its own joint. */
const R = 0.335;
const H = 0.285;
const bumps = noise3(71);
/** the cap's top at an angle and a share of its radius, lumpy, its rim waving */
function capTop(turn: number, share: number, out: Vec3): Vec3 {
  const [x, z] = [Math.sin(turn) * share * R, Math.cos(turn) * share * R];
  const lump = ((bumps(x * 13 + 5, z * 13 + 5, 1) - 0.5) * 0.062
    + (bumps(x * 31 + 5, z * 31 + 5, 7) - 0.5) * 0.022) * smooth(1.05, 0.7, share);
  const rim = smooth(0.62, 1, share);
  const wave = (Math.sin(turn * 5 + 0.6) * 0.012 + Math.sin(turn * 3 + 2) * 0.012) * rim;
  // (worn as a hat: down past his ears on either side, arched over his brow)
  const worn = -0.034 * Math.sin(turn) ** 2 + 0.042 * Math.max(0, Math.cos(turn)) ** 4;
  return out.set(x, H * (1 - share ** 2.5) + 0.004 + lump + wave + worn * smooth(0.45, 1, share), z);
}

export const cap = (): Geometry => still({
  cols: 40, rows: 15, hem: WHOLE, hole: NO_HOLES, size: [2, 0.5], closed: true,
  at: (u, v, out) => {
    // down over the dome to its rim, then curling under it
    const over = Math.min(1, v / 0.8);
    capTop(u * TURN, over ** 0.8, out);
    if (v <= 0.8) return;
    const under = (v - 0.8) / 0.2;
    const inward = 1 - 0.1 * under ** 1.5;
    out.x *= inward;
    out.z *= inward;
    out.y -= Math.sin(under * Math.PI * 0.75) * 0.03;
  },
  tone: (u, v) => {
    const patch = bumps(Math.sin(u * TURN) * v * 6 + 9, Math.cos(u * TURN) * v * 6 + 9, 3);
    const body = mixed(CAP_DARK, CAP, smooth(0.3, 0.68, patch));
    return v > 0.86 ? mixed(RIM, GILL, smooth(0.86, 1, v)) : mixed(body, RIM, smooth(0.6, 0.84, v) * 0.7);
  },
});

const GILLS = 72;
/** where his head stands in the hat, ahead of its middle (m) */
const WORN_AT = 0.066;
/** Its gills: thin leaves standing out from round his head to the rim, light on their edges, dark between: no stalk, he
 *  wears the cap pulled down on his head. */
export function gills(): Geometry {
  const leaves = still({
    cols: GILLS * 2, rows: 3, hem: WHOLE, hole: NO_HOLES, size: [2, 0.3],
    at: (u, v, out) => {
      // (wound to face down, or its folds are shaded as seen from inside the cap: near black)
      const turn = -u * TURN;
      // (out to where the rim curls under)
      const rimY = capTop(turn, 1, out).y - 0.012;
      const edge = Math.round(u * GILLS * 2) % 2;
      const reach = 0.05 + (R * 0.95 - 0.05) * v;
      // (swelling down between his head and the rim; a deep leaf's sides, seen edge on, were black)
      const deep = (edge * 0.006 + 0.016) * Math.sin(Math.PI * v ** 0.8);
      out.set(Math.sin(turn) * reach, rimY * v ** 1.6 - deep + 0.012 * (1 - v), Math.cos(turn) * reach + WORN_AT * (1 - v));
    },
    tone: (u) => (Math.round(u * GILLS * 2) % 2 ? GILL : mixed(GILL_DARK, GILL, 0.45)),
  });
  // (lit as if from his shoulders' side, leaning out as well as down: nothing in the game shines straight up, and faced
  // straight down they were black)
  const normal = leaves.attributes.normal;
  const { position, uv } = leaves.attributes;
  const facing = new Vec3(), surface = new Vec3();
  for (let i = 0; i < position.count; i++) {
    // Each ring has its own centre. At the inner edge the offset exceeds the radius.
    const v = uv.getY(i) / 0.3;
    facing.set(position.getX(i), 0, position.getZ(i) - WORN_AT * (1 - v)).normalize().setY(-0.35);
    facing.addScaledVector(surface.fromBufferAttribute(normal, i), 0.35).normalize();
    normal.setXYZ(i, facing.x, facing.y, facing.z);
  }
  return leaves;
}

/** The cap's spots: flattened balls set in it, a few large, more small. */
export function spots(): Geometry {
  const random = mulberry(29);
  const parts: Geometry[] = [];
  const [at, aside, along] = [new Vec3(), new Vec3(), new Vec3()];
  for (let i = 0; i < 19; i++) {
    const turn = i * 2.399 + random() * 0.4;
    const share = 0.1 + 0.8 * Math.sqrt((i + 0.4) / 19);
    const r = i % 3 === 0 ? 0.033 + random() * 0.008 : 0.013 + random() * 0.012;
    capTop(turn, share, at);
    capTop(turn + 0.05, share, aside).sub(at);
    capTop(turn, share + 0.04, along).sub(at);
    const up = along.cross(aside).normalize();
    if (up.y < 0) up.multiplyScalar(-1);
    const ball = shapes.sphere(1, i % 3 === 0 ? 14 : 9, i % 3 === 0 ? 8 : 6).scale(r, r * 0.74, r);
    parts.push(placed(ball, at.toArray(), [Math.asin(Math.max(-1, Math.min(1, up.z))), 0, -Math.asin(Math.max(-1, Math.min(1, up.x)))]));
  }
  return mergeGeometries(parts)!;
}

/** The veil hanging from the cap round the back of his neck, ruffled, open before his face. */
export const veil = (): Geometry => still({
  cols: 102, rows: 4, hem: (u) => 0.86 + 0.09 * Math.sin(u * 23) + 0.05 * Math.sin(u * 57), hole: NO_HOLES, size: [0.6, 0.15],
  at: (u, v, out) => {
    VEIL(u, v, out);
    out.y += 0.12;
    out.z -= 0.02;
  },
  tone: (_, v) => mixed(GILL_DARK, HAIR, 0.45 + 0.55 * v),
});
const VEIL = skirtLie({ top: 0.078, foot: 0.158, long: 0.205, folds: 17, deep: 0.02, seed: 6, open: 1.0 });
