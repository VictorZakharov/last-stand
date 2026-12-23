// The Ossuary Cantor's vestments (m, the body's space): an umber under-robe torn at its foot with a band of gold round
// it, a violet robe over it open from the collarbones down, a grey-green mantle swept back from the throat, its hood
// rolled round the neck, bell sleeves hanging from the forearms, a rope belt, and strips of its lining trailing from
// the hem. Teal runs down every edge.
import { Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import { BodyForm, type Tone } from '../../../form/bodyForm';
import { smooth, still, woven, type Sheet } from '../../../form/cloth';
import {
  alongLine, asWoven, drapeLie, evenShare, tongues, torn, trimmed, type Drape, type Trim,
} from '../../../form/drapes';
import { together } from '../../../form/forged';
import { tinted } from '../../../form/pieces';
import { mixed, NO_HOLES, type Lie } from '../../../form/robes';
import { smoothed, strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import { noise3, taperTube } from '../../../shapes';
import { mulberry } from '../../../../../util';
import { FORE, SHOULDER_X, SHOULDER_Y, UPPER, WAIST_Y, type CantorRig } from './rig';
import * as tones from './tones';

const TURN = Math.PI * 2;
/** how large its cloth is against a man's: how deep its folds' dark is read */
const LARGE = 3.4;
const stains = noise3(41);
/** `tone` worn towards `deep` in patches, and bared along a torn edge (`past`: 0 whole cloth, 1 its last thread) */
function worn(tone: Tone, deep: Tone, frayed: Tone, u: number, v: number, past: number): Tone {
  const patch = smooth(0.4, 0.8, stains(Math.cos(u * TURN) * 2.6 + 9, Math.sin(u * TURN) * 2.6 + 9, v * 5));
  return mixed(mixed(tone, deep, patch * 0.6), frayed, smooth(0.93, 1, past) * 0.8);
}

type Look = Pick<Sheet, 'cols' | 'rows' | 'hem' | 'closed'> & { tone: Tone; deep: Tone; frayed: Tone };
/** A garment woven on the body: fixed to its joint. */
const garment = (lie: Lie, { tone, deep, frayed, hem, ...sheet }: Look): Geometry => still({
  ...sheet, hem, at: lie, hole: NO_HOLES, size: [1, 1], large: LARGE,
    tone: (u, v) => worn(tone, deep, frayed, u, v, v / hem(u)),
});

const TEAL_TRIM = { ground: tones.TEAL, cord: tones.CORD, thread: tones.TEAL_THREAD, lift: 0.012 };

const UNDER: Drape = {
  line: [[0.42, 1.68], [0.9, 1.6], [1.4, 1.46], [1.9, 1.25], [2.4, 1.0], [2.8, 0.76], [WAIST_Y, 0.67], [3.1, 0.64]],
    round: 0.93,
  folds: 17, deep: (y) => 0.02 + 0.15 * smooth(3.0, 0.8, y), lean: 0.4, seed: 8,
};
const underLie = drapeLie(UNDER);
const underHem = torn(3, 25, [0.2, 0.1], [8, 0.28]);
/** The under-robe, from the waist to its torn foot, and the gold band woven round it below the knee. */
export function underRobe(): Geometry {
  const sheet = { cols: 90, rows: 10, hem: underHem };
  const cloth = garment(underLie, {
    ...sheet, closed: true, tone: tones.UMBER, deep: tones.UMBER_DEEP, frayed: tones.UMBER_FRAYED,
  });
  // (seen in the robe's opening alone)
  const band: Trim = {
    along: (t) => [(1 + (t - 0.5) * 0.3) % 1, 0.555], inward: (t) => [(1 + (t - 0.5) * 0.3) % 1, 0.5], wide: 0.15,
      lift: 0.014, steps: 44,
    ground: tones.GOLD_DEEP, cord: tones.GOLD, thread: tones.GOLD, waves: 9,
  };
  return together([cloth, trimmed(asWoven(underLie, sheet), band)]);
}

/** `lie` sunk `by` m at the throat, less to its back and none by `until` down it: its front edges start under the
 *  hood's rolls, which dip there */
const dipped = (lie: Lie, by: number, until: number): Lie => (u, v, out) => {
  lie(u, v, out);
  const ahead = (out.z / Math.max(0.01, Math.hypot(out.x, out.z)) + 1) / 2;
  out.y -= by * ahead ** 3 * smooth(until, 0, v);
};

const ROBE: Drape = {
  line: [[0.92, 1.9], [1.4, 1.72], [1.9, 1.48], [2.45, 1.2], [3.0, 0.98], [3.5, 0.91], [4.2, 0.9], [4.5, 0.8],
    [4.64, 0.64], [4.7, 0.5]], round: 0.92, even: true,
  folds: 14, deep: (y) => 0.035 + 0.2 * smooth(3.4, 1.0, y), lean: 0.5, seed: 5,
  open: (y) => 0.42 + 0.14 * smooth(4.9, 3.9, y) - 0.13 * smooth(3.0, 1.2, y),
};
const robeLie = dipped(drapeLie(ROBE), 0.2, 0.3);
const robeTears = torn(12, 23, [0.16, 0.07], [9, 0.24]);
/** (its front corners hang whole, their trim to the end) */
const robeHem = (u: number): number => Math.max(robeTears(u), 0.985 * smooth(0.05, 0.02, Math.min(u, 1 - u)));
/** The robe, open ahead, a band of teal down each edge of it. */
export function robe(): Geometry {
  const sheet = { cols: 100, rows: 15, hem: robeHem };
  const cloth = garment(robeLie, { ...sheet, tone: tones.ROBE, deep: tones.ROBE_DEEP, frayed: tones.FRAYED });
  const laid = asWoven(robeLie, sheet);
  const edges = [0, 1].map((side) => trimmed(laid, {
    ...TEAL_TRIM, along: (t) => [side, t * robeHem(side)], inward: (t) => [side ? 0.98 : 0.02, t * robeHem(side)],
      wide: 0.15, steps: 30, waves: 9,
  }));
  return together([cloth, ...edges]);
}

const MANTLE: Drape = {
  line: [[2.75, 1.46], [3.2, 1.4], [3.7, 1.32], [4.15, 1.25], [4.5, 1.16], [4.74, 1.02], [4.89, 0.8], [4.93, 0.62]],
    round: 0.82, even: true,
  folds: 10, deep: (y) => 0.03 + 0.2 * smooth(4.75, 3.0, y), lean: 0.4, seed: 21,
  open: (y) => 0.42 + 0.66 * smooth(4.95, 3.7, y),
};
const mantleLie = dipped(drapeLie(MANTLE), 0.27, 0.4);
/** where the trim goes round its foot: longest behind, its front corners hanging to a point */
const mantleFoot = (u: number): number => {
  const edge = Math.min(u, 1 - u);
  return evenShare(MANTLE.line, 0.73 + 0.15 * smooth(0.14, 0, edge) + 0.23 * smooth(0.2, 0.5, edge)
    + 0.012 * Math.sin(u * 47));
};
const mantleFray = torn(33, 19, [0.075, 0.012], [4, 0.03]);
/** and its torn edge, hanging under the trim: the trim laid along the tears themselves crumpled in them */
const mantleHem = (u: number): number => (
  mantleFoot(u) + Math.max(0.006, 0.085 - (1 - mantleFray(u))) * smooth(0, 0.03, Math.min(u, 1 - u))
);
/** The mantle over its shoulders, swept back from the throat, edged round with teal. */
export function mantle(): Geometry {
  const sheet = { cols: 80, rows: 13, hem: mantleHem };
  const cloth = garment(mantleLie, {
    ...sheet, tone: tones.MANTLE, deep: tones.MANTLE_DEEP, frayed: tones.MANTLE_FRAYED,
  });
  const laid = asWoven(mantleLie, sheet);
  const edges = [0, 1].map((side) => trimmed(laid, {
    ...TEAL_TRIM, along: (t) => [side, t * mantleHem(side)], inward: (t) => [side ? 0.98 : 0.02, t * mantleHem(side)],
      wide: 0.15, steps: 26, waves: 6,
  }));
  const foot = trimmed(laid, {
    ...TEAL_TRIM, along: (t) => [t, mantleFoot(t)], inward: (t) => [t, mantleFoot(t) - 0.1], wide: 0.15,
      steps: sheet.cols, waves: 15,
  });
  return together([cloth, ...edges, foot]);
}

/** a roll of the hood round its neck: how wide and deep it goes, its height behind, how far it dips to the throat, its
 *  girth (m), and where its two ends stop either side of the throat (rad) */
const ROLLS: [number, number, number, number, number, number][] = [
  [0.42, 0.42, 4.78, 0.2, 0.1, 0.5], [0.54, 0.52, 4.86, 0.27, 0.12, 0.38], [0.67, 0.6, 4.88, 0.28, 0.125, 0.3],
  [0.8, 0.68, 4.79, 0.2, 0.115, 0.5], [0.9, 0.75, 4.64, 0.1, 0.1, 0.95],
];
/** The hood thrown back: rolls of cloth lying one in another round the neck, its bag hanging behind. */
export function cowlForm({ root, body }: CantorRig): BodyForm {
  const form = new BodyForm(root, [body]);
  Object.assign(form, { wholeSize: true, size: 3, darkest: 0.8 });
  const b = form.on(body, tones.MANTLE);
  const waver = noise3(77);
  ROLLS.forEach(([wide, deep, y, dip, r, gap], i) => {
    const steps = 18;
    const points = Array.from({ length: steps + 1 }, (_, k): [number, number, number] => {
      const turn = gap + (k / steps) * (TURN - gap * 2);
      const ahead = (Math.cos(turn) + 1) / 2;
      const wave = (waver(Math.sin(turn) * 2 + 5, Math.cos(turn) * 2 + 5, i * 3.1) - 0.5) * 0.14;
      return [Math.sin(turn) * (wide + wave), y - dip * ahead ** 1.6 + wave * 0.5, Math.cos(turn) * deep - 0.08];
    });
    const girth = points.map((_, k) => r * (0.62 + 0.42 * Math.sin((k / steps) * Math.PI) ** 0.6
      + 0.16 * (waver(k * 0.8, i * 5, 3) - 0.5)));
    b.in(i % 2 ? tones.MANTLE : mixed(tones.MANTLE, tones.MANTLE_DEEP, 0.25))
      .hide(strand(smoothed(points, 2), smoothedRadii(girth, 2)), 0.026);
  });
  // the bag of the hood, folded down on its back
  b.in(tones.MANTLE).hide(ellipsoid(0, 4.58, -0.72, 0.46, 0.3, 0.17), 0.1);
  for (const [x, lean] of [[-0.2, 0.1], [0.04, -0.05], [0.24, -0.12]]) {
    b.hide(strand(smoothed([[x, 4.8, -0.68], [x + lean, 4.58, -0.86], [x * 0.7 + lean, 4.32, -0.82]], 3),
      [0.07, 0.085, 0.04]), 0.045);
  }
  return form;
}
/** the radii of a strand smoothed `n` points a span, as `smoothed` does its points */
const smoothedRadii = (radii: number[], n: number): number[] => (
  smoothed(radii.map((r, k) => [k, r, 0] as [number, number, number]), n).map(([, r]) => r)
);

/** A sleeve's height along the arm hanging at rest: from over the shoulder to its mouth on the forearm. */
const SLEEVE = { top: SHOULDER_Y - 0.08, mouth: SHOULDER_Y - UPPER - FORE * 0.8, elbow: SHOULDER_Y - UPPER };
/** The left sleeve (m, the root's space, the arm hanging): round the arm above, and behind it a bag of cloth that hangs
 *  under the arm held out, folds running down it. */
const sleeveLie: Lie = (u, v, out) => {
  const turn = u * TURN;
  const y = SLEEVE.top + (SLEEVE.mouth - SLEEVE.top) * v;
  const under = Math.max(0, -Math.cos(turn));
  const open = smooth(SLEEVE.top - 0.55, SLEEVE.mouth, y);
  const crown = 0.3 + 0.7 * smooth(SLEEVE.top, SLEEVE.top - 0.42, y);
  const r = (0.31 + 0.07 * open) * crown;
  // (its deepest edge a round fold: drawn to a point, the trim round it crumpled into a knot)
  const hang = 1.42 * open ** 1.15 * under;
  const down = under * open;
  const fold = Math.sin(y * 9.5 + Math.sin(turn * 2) * 0.7 + 1.3 * Math.sin(y * 3.1)) * 0.1 * down
    + Math.sin(turn * 7 + y * 2) * 0.022;
  const narrow = 1 - 0.3 * down;
  out.set(SHOULDER_X + Math.sin(turn) * (r + 0.02) * narrow + fold,
    y + 0.16 * down * Math.sin(turn * 3) * Math.abs(Math.sin(turn)) ** 1.5,
    Math.cos(turn) * r - hang + 0.04 * Math.sin(y * 13) * (1 - under));
};
const sleeveHung = (_u: number, v: number): [number, number][] => {
  const y = SLEEVE.top + (SLEEVE.mouth - SLEEVE.top) * v;
  const bent = smooth(SLEEVE.elbow + 0.34, SLEEVE.elbow - 0.26, y);
  return [[0, 1 - bent], [1, bent]];
};
/** A sleeve on [shoulder, elbow], for its side, its mouth edged round with teal. */
export function sleeve(side: 1 | -1): Geometry {
  const lie: Lie = (u, v, out) => {
    sleeveLie(side > 0 ? u : 1 - u, v, out);
    out.x *= side;
  };
  const sheet = { cols: 48, rows: 15, hem: () => 1 };
  const cloth = woven({
    ...sheet, at: lie, hole: NO_HOLES, hung: sleeveHung, size: [1, 1], closed: true, large: LARGE,
    tone: (u, v) => worn(tones.ROBE, tones.ROBE_DEEP, tones.FRAYED, u, v, v * 0.93),
  });
  const mouth = trimmed(asWoven(lie, sheet), {
    ...TEAL_TRIM, along: (t) => [t, 1], inward: (t) => [t, 0.95], wide: 0.13, steps: sheet.cols, waves: 12,
    middle: [side * SHOULDER_X, -0.55], hung: sleeveHung,
  });
  return together([cloth, mouth]);
}

/** A strip of torn cloth hung at `turn` round the hem. */
interface Strip { turn: number; r: number; top: number; long: number; wide: number; seed: number; tone: [Tone, Tone,
  Tone] }
const strip = ({ turn, r, top, long, wide, seed, tone: [tone, deep, frayed] }: Strip, out: number): Geometry => {
  const hem = tongues(seed, 3, 0.2, 0.06);
  return still({
    cols: 6, rows: 7, hem, hole: NO_HOLES, size: [1, 1], large: LARGE,
      tone: (u, v) => worn(tone, deep, frayed, turn + u * 0.1, v, v / hem(u)),
    at: (u, v, at) => {
      const across = (u - 0.5) * wide * (1 - 0.25 * v);
      const fold = Math.cos((u - 0.5) * TURN * 1.5 + seed) * 0.035;
      const sway = Math.sin(v * 3.4 + seed * 1.7) * 0.05 * v;
      const far = r + out * v * long + fold;
      at.set(Math.sin(turn) * far + Math.cos(turn) * (across + sway), top - v * long,
        (Math.cos(turn) * far - Math.sin(turn) * (across + sway)) * 0.93);
    },
  });
};
const UMBERS: Strip['tone'] = [tones.UMBER, tones.UMBER_DEEP, tones.UMBER_FRAYED];
const VIOLETS: Strip['tone'] = [tones.ROBE, tones.ROBE_DEEP, tones.FRAYED];
const TEALS: Strip['tone'] = [mixed(tones.TEAL, tones.MANTLE, 0.35), tones.TEAL, tones.CORD];

/** The rags trailing from its hem (`low` the hem joint's height), swaying with it. */
export function tatters(low: number): Geometry {
  const random = mulberry(53);
  const count = 17;
  return together(Array.from({ length: count }, (_, i) => {
    const turn = ((i + 0.3 * random()) / count) * TURN;
    const top = 1.05;
    return strip({
      turn, r: alongLine(UNDER.line, top) - 0.12, top: top - low, long: 0.95 + 0.42 * random(),
        wide: 0.26 + 0.16 * random(), seed: 20 + i,
      tone: i % 3 === 1 ? VIOLETS : UMBERS,
    }, 0.12);
  }));
}

/** The strips of its lining hanging out from under the robe, teal. */
export function lining(): Geometry {
  const turns = [0.95, 1.25, 1.5, 1.95, 2.5, 3.6, 4.2, 4.7, 5.05, 5.35];
  return together(turns.map((turn, i) => strip({
    turn, r: 1.62, top: 1.5, long: 1.05 + 0.12 * ((i * 7) % 4), wide: 0.17 + 0.03 * (i % 3), seed: 60 + i, tone: TEALS,
  }, 0.2)));
}

/** where the rope lies round the under-robe's waist: over the opening alone, its ends lost under the robe */
const BELT = { y: WAIST_Y - 0.02, r: 0.72, half: 1.05 };
/** The rope belt: two turns of a three-stranded cord, its knot, and the cord its little skull hangs by. */
export function belt(): Geometry {
  const cord = (line: (t: number) => Vec3, r: number, twists: number, steps: number): Geometry[] =>
    [0, 1, 2].map((k) => {
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const turn = (t * twists + k / 3) * TURN;
      const at = line(t);
      const out = new Vec3(at.x, 0, at.z).normalize();
      return at.addScaledVector(out, Math.cos(turn) * r * 0.75).add(new Vec3(0, Math.sin(turn) * r * 0.75, 0));
    });
    return tinted(taperTube(points, () => r * 0.72, steps, 4),
      tones.ROPE.map((share) => share * (0.9 + 0.1 * k)) as Tone);
  });
  const round = (high: number, tilt: number) => (t: number): Vec3 => {
    const turn = (t - 0.5) * 2 * BELT.half;
    return new Vec3(Math.sin(turn) * BELT.r, BELT.y + high + tilt * Math.sin(turn), Math.cos(turn) * BELT.r * 0.95);
  };
  const [x, z] = [KNOT.x, KNOT.z];
  const knot = tinted(taperTube([[-0.05, 0.02], [0.0, 0.07], [0.055, 0.03], [0.03, -0.05], [-0.04, -0.045],
    [-0.05, 0.02]].map(([dx, dy], i) => (
    new Vec3(x + dx, BELT.y + dy, z + 0.03 + 0.02 * (i % 2))
  )), () => 0.036, 14, 5), tones.ROPE);
  const hung = tinted(taperTube([new Vec3(x, BELT.y - 0.03, z + 0.03), new Vec3(x, BELT.y - 0.24, z + 0.06)],
    () => 0.02, 3, 5), tones.ROPE);
  return together([...cord(round(0.045, 0.02), 0.034, 7, 32), ...cord(round(-0.045, -0.03), 0.034, 7, 32), knot, hung]);
}
/** where the belt's knot is, and the little skull hung under it */
export const KNOT = { x: -0.24, y: BELT.y, z: Math.sqrt(BELT.r ** 2 - 0.24 ** 2) * 0.95 + 0.03 };
