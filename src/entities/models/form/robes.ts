// Robes for a creature (the Rift Witch's, the Sporecaller's): skirts hanging in folds, a bodice drawn in at the waist and
// wound with a sash, a mantle over the shoulders, sleeves that bend with the arm in them and open into a bell. Each is a
// rule for where a point of a sheet lies (form/cloth.ts weaves it), so a band of trim is laid along the same rule.
import { floats, Geometry, mergeGeometries, Vec3 } from '../../../engine/api/index.ts';
import { smooth, woven, type Sheet } from './cloth';
import type { Tone } from './bodyForm';
import { tinted } from './pieces';
import { noise3, taperTube } from '../shapes';

const TURN = Math.PI * 2;
/** where a point of a sheet lies: `u` round it (0 ahead), `v` down it */
export type Lie = Sheet['at'];
export const NO_HOLES = (): boolean => false;
export const WHOLE = (): number => 1;
export const mixed = (a: Tone, b: Tone, t: number): Tone => a.map((x, i) => x + (b[i] - x) * t) as Tone;

/** A skirt hung from the hips: its radius at its waist and its foot, how long, its folds round it and how deep (m), and
 *  the half angle left open ahead. */
export interface Skirt { top: number; foot: number; long: number; folds: number; deep: number; seed: number; open?: number }

export function skirtLie({ top, foot, long, folds, deep, seed, open = 0 }: Skirt): Lie {
  const wander = noise3(seed);
  return (u, v, out) => {
    const gap = open * (0.55 + 0.75 * v);
    const turn = gap + u * (TURN - gap * 2);
    const phase = wander(Math.cos(turn) * 1.6 + 5, Math.sin(turn) * 1.6 + 5, v * 0.9) * 7;
    const fold = Math.sin(turn * folds + phase) * deep * smooth(0, 0.5, v) + Math.sin(turn * 3 + seed) * deep * 0.75 * v;
    const r = top + (foot - top) * (0.35 * v + 0.65 * v * v * (1.5 - 0.5 * v)) + fold;
    out.set(Math.sin(turn) * r, -v * long + Math.sin(turn * folds + phase) * 0.006, Math.cos(turn) * r * 0.86);
  };
}

/** A bodice from hips to neck, in the root's space at rest, skinned to [hips, spine, chest]. */
export interface Bodice {
  /** its section by height: [height, half its width, half its depth], from its foot up */
  shape: [number, number, number][];
  waistY: number;
  chestY: number;
  /** the sash wound round it: its top, its turns a metre, how deep they are (m) */
  sash: { top: number; turns: number; deep?: number };
  tone: (y: number) => Tone;
}

export function bodice({ shape, waistY, chestY, sash, tone }: Bodice): Geometry {
  const [low, high] = [shape[0][0], shape[shape.length - 1][0]];
  const heightAt = (v: number): number => high + (low - high) * v;
  return woven({
    cols: 26, rows: 16, size: [0.8, 0.6], closed: true, hem: WHOLE, hole: NO_HOLES,
    at: (u, v, out) => {
      const y = heightAt(v);
      const k = Math.min(shape.length - 2, Math.max(0, shape.findIndex(([h]) => h >= y) - 1));
      const [a, b] = [shape[k], shape[k + 1]];
      const t = (y - a[0]) / (b[0] - a[0]);
      const turn = u * TURN;
      const wound = smooth(sash.top + 0.01, sash.top - 0.05, y) * Math.sin((y * sash.turns + Math.sin(turn) * 0.12) * TURN) * (sash.deep ?? 0.0075);
      out.set(Math.sin(turn) * (a[1] + (b[1] - a[1]) * t + wound), y, Math.cos(turn) * (a[2] + (b[2] - a[2]) * t + wound));
    },
    tone: (_, v) => tone(heightAt(v)),
    hung: (_, v) => {
      const y = heightAt(v);
      const chest = smooth(chestY - 0.12, chestY + 0.03, y);
      const hips = smooth(waistY + 0.04, waistY - 0.05, y);
      return [[0, hips], [1, (1 - hips) * (1 - chest)], [2, (1 - hips) * chest]];
    },
  });
}

/** A mantle round the shoulders, on the chest's joint. */
export interface Mantle {
  /** its line from the neck out: [radius, height] */
  line: [number, number][];
  folds: number;
  deep: number;
  /** how far its edge dips to a point ahead and behind (m) */
  dips: [number, number];
  /** its depth against its width at its edge */
  round: number;
  /** laid this much under another: longer, and a little inside it (m) */
  under?: number;
}

export function mantleLie({ line, folds, deep, dips, round, under = 0 }: Mantle): Lie {
  return (u, v, out) => {
    const turn = u * TURN;
    const along = v * (line.length - 1);
    const k = Math.min(line.length - 2, Math.floor(along));
    const [r, y] = [0, 1].map((axis) => line[k][axis] + (line[k + 1][axis] - line[k][axis]) * (along - k));
    const ahead = Math.cos(turn);
    const fold = Math.sin(turn * folds + under * 5) * deep * smooth(0.45, 1, v) - under * 0.2 * v;
    const dip = (Math.max(0, ahead) ** 10 * dips[0] + Math.max(0, -ahead) ** 8 * dips[1]) * v * v;
    out.set(Math.sin(turn) * (r + fold), y - dip - under * v, ahead * (r + fold) * (round + 0.1 * (1 - v)) - 0.008);
  };
}

/** A left arm hanging at rest (m, the root's space): where it is across, and its joints' heights. */
export interface Arm { x: number; shoulder: number; elbow: number; wrist: number }
/** A sleeve's cut: its radius on the upper arm and the forearm, how much wider its mouth is, and how far the back of
 *  the mouth hangs below the arm held out (m), to a point or, the less `round` is, as a round bag. */
export interface Sleeve { upper: number; fore: number; bell: number; hang: number; round?: number }

export function sleeveLie({ x, shoulder, elbow, wrist }: Arm, { upper, fore, bell, hang, round = 1.3 }: Sleeve): Lie {
  const [top, foot] = [shoulder + 0.052, wrist + 0.012];
  return (u, v, out) => {
    const turn = u * TURN;
    const y = top + (foot - top) * v;
    const open = Math.max(0, (elbow + 0.05 - y) / (elbow + 0.05 - foot));
    const crease = Math.sin(y * 105 + Math.sin(turn) * 1.5) * 0.004 * smooth(elbow + 0.13, elbow + 0.02, y) * (1 - open);
    // (closing over the shoulder's top)
    const crown = 0.44 + 0.56 * smooth(top, top - 0.07, y);
    const r = (fore + (upper - fore) * smooth(elbow, shoulder - 0.05, y)) * crown + bell * open + crease;
    const under = Math.max(0, -Math.cos(turn));
    const narrow = 1 - 0.45 * open * under;
    const wave = Math.sin(turn * 5 + 1) * 0.007 * open;
    out.set(
      x + Math.sin(turn) * (r + wave) * narrow, y - 0.03 * open * under,
      Math.cos(turn) * (r + wave) - hang * open ** 1.5 * under ** round,
    );
  };
}

/** How a sleeve's row at `v` hangs on [shoulder, elbow]. */
const sleeveHung = (arm: Arm, v: number): [number, number][] => {
  const y = arm.shoulder + 0.052 + (arm.wrist + 0.012 - arm.shoulder - 0.052) * v;
  const bent = smooth(arm.elbow + 0.055, arm.elbow - 0.045, y);
  return [[0, 1 - bent], [1, bent]];
};
const mirrored = (lie: Lie, side: 1 | -1): Lie => (u, v, out) => {
  lie(side > 0 ? u : 1 - u, v, out);
  out.x *= side;
};

export const sleeve = (arm: Arm, cut: Sleeve, side: 1 | -1, look: Partial<Sheet>): Geometry => woven({
  cols: 20, rows: 18, at: mirrored(sleeveLie(arm, cut), side), hem: WHOLE, hole: NO_HOLES, size: [0.5, 0.6], closed: true,
  hung: (_, v) => sleeveHung(arm, v), ...look,
});

/** An embroidered cord round a sleeve's mouth. */
export function cuff(arm: Arm, cut: Sleeve, side: 1 | -1, tone: Tone): Geometry {
  const lie = sleeveLie(arm, cut);
  return plait(mirrored((u, v, out) => {
    lie(u, v, out);
    out.x = arm.x + (out.x - arm.x) * 1.02;
    out.z = -0.05 + (out.z + 0.05) * 1.02;
  }, side), { along: (u) => [u, 0.93], high: 0.024, loops: 5, steps: 40, wide: 0.0034, tone, hung: sleeveHung(arm, 0.95) });
}

export interface Plait {
  /** where on the cloth its middle runs, and how far either side its strands go (u from 0 to 1 along it; v down the cloth) */
  along: (u: number) => [number, number];
  high: number;
  /** its loops, the points along each strand, a strand's half width (m) */
  loops: number;
  steps: number;
  wide: number;
  tone: Tone;
  /** the joints it hangs on, where it's skinned */
  hung?: [number, number][];
}

/** A roll of cloth wound round the body: how wide and deep it goes, its height at the back, how far it dips ahead, its
 *  girth, and where round the body its folds begin (all m, but the last, rad). */
export interface Roll { wide: number; deep: number; y: number; dip: number; r: number; start: number }

/** Rolls of cloth lying one on another (a collar, a sash), each uneven along its way as wound cloth is. */
export function rolls(list: Roll[], tone: (index: number) => Tone): Geometry {
  const steps = 24;
  return mergeGeometries(list.map(({ wide, deep, y, dip, r, start }, i) => {
    const line = Array.from({ length: steps + 1 }, (_, k) => {
      const turn = (k / steps) * TURN + start;
      const wave = Math.sin(turn * 3 + start) * r * 0.22;
      return new Vec3(Math.sin(turn) * (wide + wave), y - dip * (Math.cos(turn) + 1) / 2 + wave, Math.cos(turn) * deep);
    });
    return tinted(taperTube(line, (t) => r * (1 + 0.16 * Math.sin(t * TURN * 5 + start)), steps, 7), tone(i));
  }))!;
}

/** A cord plaited of two threads laid on a cloth (`lie`), crossing in loops wide and narrow by turns: each a raised strip,
 *  as an embroidered line stands off its cloth. A picture of it on a band of its own never matched the cloth round it. */
export function plait(lie: Lie, { along, high, loops, steps, wide, tone, hung }: Plait): Geometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const [here, next, down] = [new Vec3(), new Vec3(), new Vec3()];
  const [way, out, side] = [new Vec3(), new Vec3(), new Vec3()];
  const place = (u: number, flip: number, to: Vec3, by = 0): void => {
    const [across, v] = along(u);
    const loop = Math.sin(u * loops * TURN) * (0.7 + 0.3 * Math.cos(u * loops * Math.PI));
    lie(((across % 1) + 1) % 1, v + flip * loop * high + by, to);
  };
  for (const flip of [1, -1]) {
    const first = positions.length / 3;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      place(u, flip, here);
      place(u + 0.002, flip, next);
      place(u, flip, down, 0.01);
      way.subVectors(next, here).normalize();
      out.crossVectors(down.sub(here), way).normalize();
      if (out.x * here.x + out.z * here.z < 0) out.negate();
      side.crossVectors(out, way).normalize();
      for (const across of [-1, 0, 1]) {
        const lift = across ? 0.0005 : 0.0032;
        positions.push(...here.clone().addScaledVector(side, across * wide).addScaledVector(out, lift).toArray());
        normals.push(...out.clone().addScaledVector(side, across * 0.9).normalize().toArray());
      }
      if (!i) continue;
      const a = first + (i - 1) * 3;
      for (const k of [a, a + 1]) index.push(k, k + 3, k + 1, k + 1, k + 3, k + 4);
    }
  }
  const count = positions.length / 3;
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('normal', floats(normals, 3));
  geometry.setAttribute('uv', floats(new Float32Array(count * 2), 2));
  if (hung) {
    const four = (of: 0 | 1): number[] => Array.from({ length: count }, () => [0, 1, 2, 3].map((k) => hung[k]?.[of] ?? 0)).flat();
    geometry.setAttribute('skinIndex', floats(four(0), 4));
    geometry.setAttribute('skinWeight', floats(four(1), 4));
  }
  geometry.setIndex(index);
  return tinted(geometry, tone);
}

/** `lie` lifted a little off the cloth it's laid on. */
export const lifted = (lie: Lie, by = 1.02): Lie => (u, v, out: Vec3) => {
  lie(u, v, out);
  out.x *= by;
  out.z *= by;
};
