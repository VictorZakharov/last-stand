// The Elder Thornheart's beard and hair (m, its head joint's space): roots growing out of its jaw, its temples and the
// back of its skull, each lying on what is under it or hanging clear of it and thinning to a point, moss trailing from
// them and a moustache of it.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import { clamp, mulberry } from '../../../../../util';
import type { Tone } from '../../../form/bodyForm';
import { met } from '../../../form/laid';
import { locks, type Lock } from '../../../form/locks';
import { tinted } from '../../../form/pieces';
import { taperTube } from '../../../shapes';
import type { Field } from '../../../surfaceNets';
import { joined } from '../../barkhulk/growth';
import { DARK, PALE, WOOD, WORN } from '../../barkhulk/tones';

/** The body its hair lies on (the root's space, at rest) and where its head's joint is in it. */
export interface Worn { field: Field; head: Vec3 }

/** A root of its hair: the way round its head it grows (rad, from ahead), its height there, how long and how thick, how
 *  far off the skin it lies and how much further it swings out half way (m). */
interface Root {
  turn: number;
  top: number;
  long: number;
  r: number;
  off: number;
  swing: number;
  phase: number;
}

const STEPS = 8;
/** how steeply a root is drawn in under where it grows, and how steeply it's carried out over what it lies on */
const IN = 0.22;
const OUT = 0.6;

const RANDOM = 61;
function rootsOfHair(): Root[] {
  const random = mulberry(RANDOM);
  const root = (turn: number, top: number, long: number, off: number): Root => ({
    turn: turn + (random() - 0.5) * 0.06, top: top + (random() - 0.5) * 0.02, long: long * (0.78 + random() * 0.4), off,
    r: 0.0105 + random() ** 1.5 * 0.013, swing: random() * 0.022, phase: random() * 6.3,
  });
  // the beard: along its jaw from temple to temple, row under row
  const beard = [0, 1, 2].flatMap((row) => Array.from({ length: 27 - row * 2 }, (_, i) => {
    const turn = ((i + 0.5) / (27 - row * 2) - 0.5) * (3.1 - row * 0.35);
    const side = Math.abs(turn) / 1.5;
    return root(turn, -0.052 - row * 0.034 + 0.18 * side ** 2.2,
      [0.31, 0.28, 0.2][row] - 0.02 * side, [0.016, 0.006, 0.02][row]);
  }));
  // its hair: down over its ears and the back of its neck
  const hair = [1, -1].flatMap((side) => [0, 1].flatMap((row) => Array.from({ length: 12 - row }, (_, i) => (
    root(side * (1.5 + ((i + 0.5) / (12 - row)) * 1.68), 0.155 - row * 0.075, 0.42 - row * 0.05, 0.013 - row * 0.008)
  ))));
  return [...beard, ...hair];
}

/** The line `root` lies along: out of the skin, over whatever stands out under it, else straight down. */
function lineOf({ field, head }: Worn, { turn, top, long, r, off, swing, phase }: Root): Vec3[] {
  let far = 0;
  return Array.from({ length: STEPS + 1 }, (_, s) => {
    const t = s / STEPS;
    const round = turn + 0.15 * (Math.sin(t * 4.2 + phase) - Math.sin(phase) * (1 - t)) * Math.min(1, t * 2);
    const way = new Vec3(Math.sin(round), 0, Math.cos(round));
    const middle = new Vec3(0, top - long * t, 0);
    const from = middle.clone().add(head);
    const skin = met(field, from.clone().addScaledVector(way, 0.5), from, 0.01)?.distanceTo(from) ?? 0;
    const [least, most] = [far - (long / STEPS) * IN, far + (long / STEPS) * OUT];
    far = s ? clamp(skin + off + swing * Math.sin(t * Math.PI), least, most) : skin - r * 1.2;
    return middle.addScaledVector(way, far);
  });
}

export function hairRoots(worn: Worn): Geometry {
  return joined(rootsOfHair().map((root, i) => {
    // (thin where it leaves the skin too: a tube's own open end showed there as a cut)
    const thick = (t: number): number => root.r * Math.min(1, 0.25 + t * 7) * (1 - 0.95 * t ** 1.5);
    return tinted(taperTube(lineOf(worn, root), thick, 11, 4), [WOOD, PALE, WORN[1], DARK, PALE][i % 5]);
  }));
}

const MOSS_ENDS: Tone[] = [[0.17, 0.2, 0.03], [0.24, 0.26, 0.05], [0.12, 0.15, 0.025], [0.26, 0.21, 0.09]];
const MOSS_ROOT: Tone = [0.1, 0.085, 0.035];

/** Moss trailing from the roots all down their length. */
function trailing(worn: Worn): Geometry {
  const random = mulberry(67);
  const list: Lock[] = [];
  rootsOfHair().forEach((root, i) => {
    const line = lineOf(worn, root);
    for (let k = 0; k < (i % 3 ? 2 : 3); k++) {
      const at = line[2 + Math.floor(random() * (STEPS - 3))];
      const out = new Vec3(at.x, 0, at.z).normalize();
      // (its own root inside the wood's)
      const from = at.clone().addScaledVector(out, -root.r * 0.6);
      const to = at.clone().addScaledVector(out, root.r * 0.6)
        .add(new Vec3((random() - 0.5) * 0.03, -0.08 - random() * 0.08, 0));
      list.push({
        from: from.toArray() as Vec3Tuple, to: to.toArray() as Vec3Tuple, out: out.toArray() as Vec3Tuple,
        wide: 0.009 + random() * 0.008, bulge: 0.012, wave: 0.006,
      });
    }
  });
  return locks(list, { root: MOSS_ROOT, tips: MOSS_ENDS, seed: 5, steps: 5, waves: 0.6 });
}

/** Its moustache: long locks from under its nose out round its mouth and down. */
function moustache(): Geometry {
  const random = mulberry(71);
  const list: Lock[] = [];
  for (const side of [1, -1]) {
    for (let i = 0; i < 22; i++) {
      const t = (i % 11) / 10;
      list.push({
        from: [side * (0.008 + t * 0.05), 0.012 + t * 0.012, 0.186 - t * 0.02 - (i > 10 ? 0.012 : 0)],
        to: [side * (0.1 + t * 0.075 + random() * 0.012), -0.1 - random() * 0.09, 0.166 - t * 0.055],
        out: [side * 0.45, 0.2, 1], wide: 0.013 + random() * 0.006, bulge: 0.022, wave: 0.008,
      });
    }
  }
  return locks(list, { root: MOSS_ROOT, tips: MOSS_ENDS, seed: 9, strands: 2, steps: 7, waves: 0.9 });
}

export const hairMoss = (worn: Worn): Geometry => joined([trailing(worn), moustache()]);
