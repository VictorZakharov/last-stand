// What the Dust Djinn wears, and what it stands on: a circlet with a jewel, rings in its ears, a gold collar,
// bracers and a sash; and the whirl of sand below, ridged like a screw so its turning shows, ribbons of sand round it.
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../form/bodyForm';
import { smooth, still } from '../../form/cloth';
import { placed, tinted } from '../../form/pieces';
import { mixed, NO_HOLES, WHOLE } from '../../form/robes';
import { spikes } from '../../form/spikes';
import { lathe, taperTube } from '../../shapes';
import { DARK_SAND, GOLD, LIGHT_SAND, SAND, SKIN, TEAL, WINE } from './tones';

const TURN = Math.PI * 2;
const flat = (parts: Geometry[]): Geometry => mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!;

/** The circlet round its brow. */
export const circlet = (): Geometry => tinted(shapes.torus(0.114, 0.0105, 8, 40).rotateX(Math.PI / 2).scale(0.99, 1.7, 1.05), GOLD).rotateX(-0.06).translate(0, 0.216, -0.01);
export const jewel = (): Geometry => placed(tinted(shapes.sphere(0.026, 16, 12).scale(0.8, 1.05, 0.6), [0.05, 0.75, 0.6]), [0, 0.226, 0.119]);
export const setting = (): Geometry => tinted(shapes.torus(0.0275, 0.0075, 7, 22).scale(0.88, 1.18, 1), GOLD).translate(0, 0.226, 0.115);

export const earRing = (): Geometry => tinted(shapes.torus(0.027, 0.0052, 7, 20).rotateY(0.6), GOLD).translate(0.122, 0.078, 0.0);

/** The collar: a gold gorget with drops of turquoise hung from it. */
export function collar(): Geometry {
  const parts = [tinted(shapes.torus(0.1, 0.0155, 8, 40).rotateX(Math.PI / 2).scale(1.12, 0.9, 1), GOLD).rotateX(0.22).translate(0, 0.242, 0.006)];
  for (let i = -3; i <= 3; i++) {
    const turn = i * 0.32;
    const at: Vec3Tuple = [Math.sin(turn) * 0.125, 0.2 + 0.018 * Math.abs(i) * 0.6, Math.cos(turn) * 0.127 + 0.006 - Math.abs(i) * 0.004];
    parts.push(placed(tinted(shapes.sphere(0.0165, 10, 8).scale(0.8, 1.5, 0.7), i % 2 ? GOLD : [0.03, 0.5, 0.46]), at));
  }
  return flat(parts);
}

/** A bracer, on the elbow's joint: flared at both ends, a turquoise band round it. */
export const bracer = (): Geometry => flat([
  tinted(lathe([[0.049, -0.245], [0.053, -0.24], [0.049, -0.225], [0.053, -0.17], [0.0615, -0.105], [0.067, -0.095], [0.061, -0.088]], 24), GOLD),
  tinted(shapes.torus(0.0545, 0.0075, 7, 24).rotateX(Math.PI / 2).translate(0, -0.165, 0), [0.03, 0.5, 0.46]),
]);
export const armRing = (): Geometry => tinted(shapes.torus(0.0605, 0.0095, 7, 24).rotateX(Math.PI / 2).scale(1, 1.6, 1.08), GOLD).translate(0.002, -0.1, 0.004);

/** The sash wound round its hips, knotted at its left, its two ends hanging. */
export function sash(): Geometry {
  const parts = [0, 1, 2].map((i) => tinted(shapes.torus(0.133 + i * 0.003, 0.021, 8, 40).rotateX(Math.PI / 2).scale(1, 1, 0.8), i === 1 ? TEAL : WINE)
    .rotateZ(i % 2 ? 0.06 : -0.05).translate(0, 0.085 - i * 0.03, 0));
  parts.push(placed(tinted(shapes.sphere(0.034, 12, 10).scale(1, 0.85, 0.8), TEAL), [0.09, 0.055, 0.092]));
  for (const [x, long, seed] of [[0.082, 0.3, 1], [0.112, 0.24, 4]]) {
    parts.push(still({
      cols: 5, rows: 14, size: [0.07, long], hem: WHOLE, hole: NO_HOLES,
      at: (u, v, out) => {
        const across = (u - 0.5) * (0.035 + 0.045 * v);
        out.set(x + across + 0.05 * v, 0.05 - long * v, 0.105 + 0.05 * v + 0.012 * Math.sin(u * 7 + seed) * v + 0.014 * Math.sin(v * 6 + seed));
      },
      tone: (_, v): Tone => (v > 0.88 ? GOLD : mixed(TEAL, WINE, v)),
    }));
  }
  return flat(parts);
}

/** how deep the whirl goes below the hips' joint (m), and how wide it is there: broad at the hips' foot, a spout, and a
 *  skirt of dust where it touches the sand */
const WHIRL = 1.16;
const girth = (v: number): number => 0.115 + 0.15 * smooth(0, 0.3, v) - 0.205 * smooth(0.22, 0.86, v) + 0.12 * smooth(0.86, 1, v);

/** The whirl of sand it stands on, a screw of ridges round it. */
export const whirl = (): Geometry => still({
  cols: 54, rows: 44, size: [1.4, 1.2], closed: true, hem: WHOLE, hole: NO_HOLES,
  at: (u, v, out) => {
    const turn = u * TURN, screw = Math.sin(turn * 3 + v * 17), fine = Math.sin(turn * 7 + v * 34);
    const r = girth(v) * (1 + 0.13 * screw * smooth(0, 0.18, v) + 0.035 * fine);
    // (its axis wanders a little as it goes down)
    out.set(Math.sin(turn) * r + 0.03 * Math.sin(v * 7), 0.02 - WHIRL * v, Math.cos(turn) * r * (0.84 + 0.16 * smooth(0, 0.3, v)) + 0.025 * Math.sin(v * 5 + 2));
  },
  tone: (u, v): Tone => {
    const screw = 0.5 + 0.5 * Math.sin(u * TURN * 3 + v * 17);
    const sand = mixed(mixed(DARK_SAND, SAND, smooth(0, 0.55, screw)), LIGHT_SAND, smooth(0.6, 1, screw));
    return mixed(mixed(SKIN, SAND, smooth(0, 0.05, v)), sand, smooth(0.03, 0.14, v));
  },
});

/** Ribbons of sand flung out round the whirl, one of its two rings of them. */
export function gust(which: number): Geometry {
  const parts = [0, 1, 2].map((k) => {
    const from = (k / 3) * TURN + which, start = 0.16 + which * 0.3 + k * 0.08;
    const points = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, turn = from - t * 3.4, v = start + t * 0.2;
      const r = girth(v) + 0.075 + 0.035 * Math.sin(t * Math.PI);
      return new Vec3(Math.sin(turn) * r, -WHIRL * v, Math.cos(turn) * r);
    });
    return tinted(taperTube(points, (t) => 0.0015 + 0.0155 * Math.sin(t * Math.PI) ** 0.8, 30, 6), k % 2 ? SAND : LIGHT_SAND);
  });
  return flat(parts);
}

/** The ring of grains round the sand it holds. */
export const grains = (): Geometry => flat(Array.from({ length: 14 }, (_, i) => {
  const turn = (i / 14) * TURN, r = 0.125 + 0.018 * Math.sin(i * 2.4);
  return tinted(shapes.sphere(0.009 + 0.005 * Math.abs(Math.sin(i * 1.7)), 6, 5), i % 3 ? SAND : LIGHT_SAND).translate(Math.sin(turn) * r, 0.03 * Math.sin(turn * 2 + 1), Math.cos(turn) * r);
}));
export const swirl = (): Geometry => spikes([0, 1, 2, 3].map((i) => {
  const at = (t: number): Vec3Tuple => { const a = i * (TURN / 4) + t * 2.6, r = 0.06 + 0.035 * t; return [Math.sin(a) * r, (t - 0.5) * 0.09, Math.cos(a) * r]; };
  return { at: at(0), way: [0, 1, 0] as Vec3Tuple, long: 0.2, r: 0.019, path: [0, 0.25, 0.5, 0.75, 1].map(at), sides: 6, segments: 14, taper: 0.8 };
}), SAND, LIGHT_SAND);
