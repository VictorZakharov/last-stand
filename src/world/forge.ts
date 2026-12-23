// The blacksmith's forge's building (data/forge.ts lays it out): a paved floor open to the yard, a back wall of stone
// and boards, heavy timbers carrying a slate roof laid slate by slate, and the great hearth, its mouth an arch of
// dressed stones under a hood that narrows into a chimney. Its tools and stock are world/forgeTools.ts'. From Kenneth:
// "Make it look cool", "somewhat outside", "outdoor ish with a roof".
import type { Color } from '../engine/api/index.ts';
import { FLOOR, FRAME, HEARTH } from '../data/forge';
import { mulberry } from '../util';
import { type Batch, drawn, type Hewn } from './forgeKit';

/** the hearth's and the walls' stones, its dressed ones, the paving, the timbers and boards, the slates (sRGB) */
const STONES = [0x9c948a, 0x8b857d, 0xa79c8c, 0x7f7b78, 0x978873];
const DRESSED = [0xc0b5a2, 0xb3a996];
const FLAGS = [0x9a9288, 0x8a847c, 0xa69c8e, 0x7e7a76];
const TIMBER = [0x7c573c, 0x70503a, 0x855f43];
const BOARDS = [0x8f6c4c, 0x82613f, 0x9a7857, 0x775a42];
const SLATES = [0x6e7484, 0x7a7f8c, 0x626878, 0x858792, 0x6c6a72];
/** the slates the moss took, and a few a warmer stone's */
const ODD_SLATES = [0x74805c, 0x8a7a70];

/** The soot over the hearth's mouth and up its hood, and the damp at its foot: a colour darkened by where it is. */
export function hearthSoot(x: number, y: number, z: number, colour: Color): void {
  const { front, mouth, fire } = HEARTH;
  const near = Math.exp(-(((x - HEARTH.x) / 0.62) ** 2)) * Math.max(0, 1 - Math.abs(y - (mouth.spring + 0.75)) / 0.95);
  const face = z > front - 0.5 && z < front + 0.2 ? near * 0.72 : 0;
  // (inside the hearth, and the flue's mouth at its top, black)
  const inside = Math.abs(x - fire.x) < mouth.half + 0.02 && z < front - 0.06 && z > HEARTH.back && y > HEARTH.high - 0.02 && y < HEARTH.hood ? 0.8 : 0;
  const top = Math.max(0, (y - (HEARTH.stack.top - 0.5)) / 0.7) * 0.6;
  colour.multiplyScalar(1 - Math.min(0.88, Math.max(face, inside, top)));
}

/** The paved floor: worn flags in uneven rows, ragged at the yard's edge. */
export function layFloor(b: Batch): void {
  const rng = mulberry(4001), { x0, x1, z0, z1, high } = FLOOR;
  for (let z = z0; z < z1 - 0.2;) {
    const deep = Math.min(0.42 + rng() * 0.2, z1 - z);
    for (let x = x0 + (rng() - 0.5) * 0.3; x < x1 - 0.15;) {
      const wide = 0.45 + rng() * 0.5;
      // (the yard's corners left to the grass, as a floor laid by the cartload is)
      const out = Math.hypot(Math.max(0, Math.abs(x + wide / 2) - 2.5), Math.max(0, z + deep / 2 - 1.3));
      if (out < 1.55 + rng() * 0.25) {
        b.hewn(wide - 0.022, 0.12, deep - 0.022, x + wide / 2, high - 0.06 + (rng() - 0.5) * 0.012, z + deep / 2,
          { edge: 0.014, rough: 0.012, tint: drawn(rng, FLAGS) });
      }
      x += wide;
    }
    z += deep;
  }
}

/** A course of stones along x from `x0` to `x1` at height `y`, `high` tall and `deep` thick about `z`. */
function course(b: Batch, rng: () => number, x0: number, x1: number, y: number, high: number, z: number, deep: number,
  tints: readonly number[], how: Partial<Hewn> = {}, along: 'x' | 'z' = 'x'): void {
  for (let x = x0; x < x1 - 0.02;) {
    let wide = 0.24 + rng() * 0.26;
    if (x1 - x - wide < 0.16) wide = x1 - x;
    const proud = (rng() - 0.5) * 0.024;
    const size: [number, number, number] = along === 'x' ? [wide - 0.012, high - 0.012, deep + proud] : [deep + proud, high - 0.012, wide - 0.012];
    const at: [number, number] = along === 'x' ? [x + wide / 2, z] : [z, x + wide / 2];
    b.hewn(...size, at[0], y + high / 2, at[1], { edge: 0.016, rough: 0.006, tint: drawn(rng, tints), ...how });
    x += wide;
  }
}

/** A square of four courses round (x, z), `w` by `d` outside, `thick` through. */
function ringOf(b: Batch, rng: () => number, x: number, z: number, w: number, d: number, y: number, high: number, thick: number,
  tints: readonly number[], turned: boolean): void {
  const long = turned ? w / 2 : w / 2 - thick, side = turned ? d / 2 - thick : d / 2;
  for (const s of [-1, 1]) {
    course(b, rng, x - long, x + long, y, high, z + s * (d / 2 - thick / 2), thick, tints);
    course(b, rng, z - side, z + side, y, high, x + s * (w / 2 - thick / 2), thick, tints, {}, 'z');
  }
}

/** The hearth: a block of stone to the hip with the fire's bed in its top, cheeks either side, the mouth's arch, the hood
 *  corbelled in over it. (Its chimney past the roof is `layStack`.) */
export function layHearth(b: Batch): void {
  const rng = mulberry(4101), { x, back, front, half, high, mouth, hood, stack } = HEARTH;
  const mid = (back + front) / 2, deep = front - back;
  // the block: three courses round a core, a slab with a lip over them
  const courses = 3, each = (high - 0.09) / courses;
  for (let k = 0; k < courses; k++) ringOf(b, rng, x, mid, half * 2, deep, k * each, each, 0.34, STONES, k % 2 === 0);
  for (let k = 0; k < 4; k++) {
    const wide = (half * 2 + 0.12) / 4;
    b.hewn(wide - 0.01, 0.1, 0.42, x - half - 0.06 + wide * (k + 0.5), high - 0.05, front - 0.15, { edge: 0.018, rough: 0.005, tint: drawn(rng, DRESSED) });
  }
  b.hewn(half * 2, 0.09, deep - 0.3, x, high - 0.055, mid - 0.15, { tint: 0x4a4440 });
  // the fire's pot: a ring of firebricks set round the bed
  const { fire } = HEARTH;
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    b.hewn(0.2, 0.13, 0.1, fire.x + Math.sin(a) * (fire.r + 0.06), high + 0.045, fire.z + Math.cos(a) * (fire.r + 0.06),
      { edge: 0.02, rough: 0.008, tint: drawn(rng, [0x8a5a48, 0x7a5044, 0x6c4a40]), turn: [0, a, 0] });
  }
  // the back, the cheeks and the face over the mouth, course by course up to the hood: each course of the face stops at
  // the arch's circle
  const crown = mouth.spring + mouth.half, ringOut = mouth.half + 0.2, up = 0.2;
  for (let y = high, k = 0; y < hood - 0.01; y += up, k++) {
    const tall = Math.min(up, hood - y);
    course(b, rng, x - half, x + half, y, tall, back + 0.14, 0.28, STONES);
    for (const s of [-1, 1]) {
      const wide = half - mouth.half;
      course(b, rng, back + 0.28, front - (k % 2 ? 0.3 : 0.32), y, tall, x + s * (half - wide / 2), wide, STONES, {}, 'z');
      const rise = y + tall / 2 - mouth.spring;
      const open = rise <= 0 ? mouth.half : rise >= ringOut ? 0 : Math.sqrt(ringOut ** 2 - rise ** 2);
      if (half - open > 0.05) course(b, rng, s < 0 ? x - half : x + open, s < 0 ? x - open : x + half, y, tall, front - 0.16, 0.32, STONES);
    }
  }
  // (a core within the back and the cheeks: the courses stand a joint apart, and the day showed through in bright lines)
  b.stand(half * 2 - 0.12, hood - high, 0.12, x, high, back + 0.14, { edge: 0.002, tint: 0x3a3430 });
  for (const s of [-1, 1]) b.stand(0.12, hood - high, deep - 0.66, x + s * (half - (half - mouth.half) / 2), high, back + 0.28 + (deep - 0.66) / 2, { edge: 0.002, tint: 0x3a3430 });
  // the arch: dressed stones round the mouth, proud of the face, its key larger
  const stones = 11;
  for (let k = 0; k < stones; k++) {
    const a = ((k + 0.5) / stones - 0.5) * Math.PI, key = k === (stones - 1) / 2;
    const r = mouth.half + (key ? 0.14 : 0.1);
    b.hewn((Math.PI * (mouth.half + 0.1)) / stones - 0.012, key ? 0.3 : 0.21, key ? 0.42 : 0.37, x + Math.sin(a) * r, mouth.spring + Math.cos(a) * r, front - 0.15,
      { edge: 0.018, rough: 0.004, tint: drawn(rng, DRESSED), turn: [0, 0, -a], top: [1.18, 1] });
  }
  for (const s of [-1, 1]) for (let y = high; y < mouth.spring - 0.05; y += 0.29) {
    b.stand(0.2, 0.28, 0.37, x + s * (mouth.half + 0.1), y, front - 0.15, { edge: 0.018, rough: 0.004, tint: drawn(rng, DRESSED) });
  }
  if (crown > hood) throw new Error('the hearth\'s mouth is taller than its hood starts');
  // the hood: a shelf of dressed stone, then courses each in from the one under it to the stack's foot
  for (let k = 0; k < 4; k++) {
    const wide = (half * 2 + 0.2) / 4;
    b.hewn(wide - 0.01, 0.11, deep + 0.14, x - half - 0.1 + wide * (k + 0.5), hood + 0.055, mid + 0.02, { edge: 0.02, rough: 0.004, tint: drawn(rng, DRESSED) });
  }
  const steps = Math.round((stack.from - hood - 0.11) / 0.18), tall = (stack.from - hood - 0.11) / steps;
  for (let k = 0; k < steps; k++) {
    const t = (k + 0.5) / steps, ease = t ** 0.8;
    const w = half * 2 + (stack.half * 2 + 0.06 - half * 2) * ease, d = deep + (stack.half * 2 + 0.06 - deep) * ease;
    ringOf(b, rng, x, mid + (stack.z - mid) * ease, w, d, hood + 0.11 + k * tall, tall, 0.26, STONES, k % 2 === 0);
  }
}

/** The chimney from the hood through the roof to its cap: laid courses, a corbelled head of dressed stone and four short
 *  piers carrying a capstone over its mouth. Returns the height its smoke leaves at. */
export function layStack(b: Batch): number {
  const rng = mulberry(4201), { x, stack } = HEARTH, side = stack.half * 2;
  const n = Math.round((stack.top - stack.from) / 0.2), tall = (stack.top - stack.from) / n;
  for (let k = 0; k < n; k++) ringOf(b, rng, x, stack.z, side, side, stack.from + k * tall, tall, 0.2, STONES, k % 2 === 0);
  let y = stack.top;
  for (const [w, h] of [[side + 0.12, 0.09], [side + 0.26, 0.12], [side + 0.1, 0.08]] as const) {
    for (const s of [-1, 1]) b.stand(w / 2 - 0.006, h - 0.004, w, x + s * w / 4, y, stack.z, { edge: 0.018, rough: 0.004, tint: drawn(rng, DRESSED) });
    y += h;
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.stand(0.17, 0.26, 0.17, x + sx * (side / 2 - 0.08), y, stack.z + sz * (side / 2 - 0.08), { tint: drawn(rng, STONES) });
  }
  b.stand(side + 0.2, 0.11, side + 0.2, x, y + 0.26, stack.z, { edge: 0.03, rough: 0.008, tint: DRESSED[1], top: [0.86, 0.86] });
  return y + 0.2;
}

/** The back wall's foot and the low wall round the coal, of stone, and the posts' footings. */
export function layWalls(b: Batch): void {
  const rng = mulberry(4301), { postX, back, front } = FRAME, wall = { high: 1.2, thick: 0.32 };
  const each = wall.high / 6, hearth0 = HEARTH.x - HEARTH.half, hearth1 = HEARTH.x + HEARTH.half;
  for (let k = 0; k < 6; k++) {
    for (const [x0, x1] of [[-postX - 0.1, hearth0], [hearth1, postX + 0.1]] as const) course(b, rng, x0, x1, k * each, each, back, wall.thick, STONES);
    if (k < 5) course(b, rng, back + 0.16, -0.62 + (k % 2) * 0.08, k * each, each, -postX, wall.thick, STONES, {}, 'z');
  }
  // (a core within each, for its joints as the hearth's)
  for (const [x0, x1] of [[-postX, hearth0 + 0.06], [hearth1 - 0.06, postX]] as const) b.stand(x1 - x0, wall.high, 0.12, (x0 + x1) / 2, 0, back, { edge: 0.002, tint: 0x3a3430 });
  b.stand(0.12, wall.high, -0.7 - back, -postX, 0, (back - 0.7) / 2, { edge: 0.002, tint: 0x3a3430 });
  for (const [x0, x1] of [[-postX - 0.16, hearth0], [hearth1, postX + 0.16]] as const) course(b, rng, x0, x1, wall.high, 0.09, back, wall.thick + 0.08, DRESSED);
  course(b, rng, back + 0.16, -0.5, each * 5, 0.09, -postX, wall.thick + 0.08, DRESSED, {}, 'z');
  for (const s of [-1, 1]) {
    b.stand(0.5, 0.2, 0.5, s * postX, 0, front, { edge: 0.03, rough: 0.01, tint: drawn(rng, STONES) });
    b.stand(0.4, 0.2, 0.4, s * postX, 0.2, front, { edge: 0.03, rough: 0.006, tint: drawn(rng, DRESSED), top: [0.86, 0.86] });
  }
}

/** The roof's line at z: its underside's height (m). */
export function roofAt(z: number): number {
  const { ridge, ridgeZ, eave, eaveFront, eaveBack } = FRAME;
  const run = z > ridgeZ ? eaveFront - ridgeZ : ridgeZ - eaveBack;
  return ridge - (ridge - eave) * (Math.abs(z - ridgeZ) / run);
}

/** The frame's timbers under the roof: posts, beams and their braces, the back wall's boards. */
export function raiseFrame(b: Batch): void {
  const rng = mulberry(4401), { postX, back, front, post, beam, beamHigh } = FRAME;
  const wood = (): number => drawn(rng, TIMBER, 0.08);
  for (const s of [-1, 1]) {
    // the front posts on their footings, the back ones up from the wall; a chamfered block and a band of iron at each head
    b.stand(post, beam - 0.4, post, s * postX, 0.4, front, { edge: 0.035, rough: 0.004, tint: wood(), grain: 'y' });
    b.stand(post, beam - 1.29, post, s * postX, 1.29, back + 0.02, { edge: 0.03, tint: wood(), grain: 'y' });
    // the side's beam, front to back, its end carved to a step past the front one
    b.hewn(0.24, beamHigh, front - back + 1.0, s * postX, beam + beamHigh / 2, (front + back) / 2 + 0.12, { edge: 0.025, tint: wood(), grain: 'z' });
    // braces, each a crook of two lengths, across the front and along the sides
    const brace = (from: readonly [number, number, number], bend: readonly [number, number, number], to: readonly [number, number, number]): void => {
      const tint = wood();
      b.beam(from, bend, 0.15, 0.17, { edge: 0.02, tint });
      b.beam(bend, to, 0.15, 0.17, { edge: 0.02, tint });
    };
    brace([s * postX, beam - 1.02, front], [s * (postX - 0.34), beam - 0.4, front], [s * (postX - 1.0), beam + 0.05, front]);
    brace([s * postX, beam - 0.9, front], [s * postX, beam - 0.36, front - 0.3], [s * postX, beam + 0.05, front - 0.88]);
    brace([s * postX, beam - 0.9, back], [s * postX, beam - 0.36, back + 0.32], [s * postX, beam + 0.05, back + 0.88]);
  }
  // the front's great beam, and the back's
  b.hewn(postX * 2 + 0.9, beamHigh + 0.05, 0.27, 0, beam + beamHigh / 2 + 0.02, front, { edge: 0.03, rough: 0.004, tint: wood(), grain: 'x' });
  b.hewn(postX * 2 + 0.3, 0.2, 0.2, 0, beam + 0.12, back, { edge: 0.02, tint: wood(), grain: 'x' });
  // the back's boards over its stone, up to the beam, a rail across them
  for (let x = -postX + 0.14; x < postX - 0.1;) {
    const wide = 0.17 + rng() * 0.09;
    // (behind the hood from its shelf up: it narrows, and stands clear of them)
    const foot = x + wide < HEARTH.x - HEARTH.half + 0.1 || x > HEARTH.x + HEARTH.half - 0.1 ? 1.27 : HEARTH.hood + 0.08;
    b.stand(wide - 0.008, beam + 0.03 - foot, 0.045, x + wide / 2, foot, back - 0.02 + (rng() - 0.5) * 0.012, { edge: 0.006, tint: drawn(rng, BOARDS), grain: 'y' });
    x += wide;
  }
  // (dark boards behind their joints, so no daylight shows between them)
  for (const [x0, x1] of [[-postX, HEARTH.x - HEARTH.half + 0.2], [HEARTH.x + HEARTH.half - 0.2, postX]] as const) {
    b.stand(x1 - x0, beam - 1.24, 0.02, (x0 + x1) / 2, 1.27, back - 0.06, { edge: 0.002, tint: 0x3a2c22, grain: 'y' });
  }
  b.hewn(postX + 1.0 - 0.3, 0.12, 0.09, (HEARTH.x + HEARTH.half + postX) / 2 - 0.05, 2.1, back + 0.06, { edge: 0.014, tint: wood(), grain: 'x' });
}

/** The roof's own timbers: its trusses, ridge and rafters, the boards along its gables, their feet carved to a scroll's
 *  step. */
export function raiseRoof(b: Batch): void {
  const rng = mulberry(4501), { postX, back, front, beam, beamHigh, ridge, ridgeZ, eaveFront, eaveBack, half, eave } = FRAME;
  const wood = (): number => drawn(rng, TIMBER, 0.08);
  const under = (z: number, down = 0.08): number => roofAt(z) - down;
  b.hewn(half * 2 + 0.3, 0.24, 0.17, 0, ridge - 0.14, ridgeZ, { edge: 0.025, tint: wood(), grain: 'x' });
  for (const s of [-1, 1]) {
    // each end's truss: a tie from side to side of the roof, a king post, two struts to the rafters
    const x = s * postX, tie = beam + beamHigh - 0.02;
    b.stand(0.18, ridge - 0.2 - tie, 0.18, x, tie, ridgeZ, { edge: 0.02, tint: wood(), grain: 'y' });
    for (const [z, dir] of [[ridgeZ + 0.95, 1], [ridgeZ - 0.95, -1]] as const) {
      b.beam([x, tie + 0.12, ridgeZ + dir * 0.08], [x, under(z, 0.12), z], 0.12, 0.12, { edge: 0.016, tint: wood() });
    }
    // the gables' boards, along the slope's ends, a carved foot at each eave and a finial where they cross
    for (const [z, down] of [[eaveFront + 0.06, 1], [eaveBack - 0.06, -1]] as const) {
      const at = s * (half + 0.03);
      b.beam([at, ridge + 0.02, ridgeZ - down * 0.12], [at, eave - 0.1, z], 0.055, 0.25, { edge: 0.014, tint: drawn(rng, BOARDS, 0.06) });
      b.hewn(0.075, 0.2, 0.2, at, eave - 0.14, z - down * 0.03, { edge: 0.05, tint: wood(), turn: [Math.PI / 4, 0, 0] });
    }
    b.stand(0.09, 0.72, 0.11, s * (half + 0.03), ridge - 0.12, ridgeZ, { edge: 0.03, tint: wood(), grain: 'y', top: [0.5, 0.5] });
  }
  // (boards close under the slates, front and back: between two of them the day showed as specks)
  for (const [z1, dir] of [[eaveFront, 1], [eaveBack, -1]] as const) {
    const run = Math.abs(z1 - ridgeZ), drop = ridge - eave, long = Math.hypot(run, drop), pitch = Math.atan2(drop, run);
    for (const [x0, x1] of dir > 0 ? [[-half + 0.03, half - 0.03]] : [[-half + 0.03, HEARTH.x - HEARTH.stack.half], [HEARTH.x + HEARTH.stack.half, half - 0.03]]) {
      b.hewn(x1 - x0, 0.016, long - 0.06, (x0 + x1) / 2, (ridge + eave) / 2 - 0.012, (z1 + ridgeZ) / 2, { edge: 0.002, tint: 0x6b5340, grain: 'x', turn: [dir * pitch, 0, 0] });
    }
  }
  for (let k = 0; k <= 12; k++) {
    const x = -half + 0.14 + (k / 12) * (half * 2 - 0.28);
    // (none through the chimney)
    const cut = Math.abs(x - HEARTH.x) < HEARTH.stack.half + 0.08;
    b.beam([x, under(ridgeZ + 0.05), ridgeZ + 0.05], [x, under(eaveFront - 0.02), eaveFront - 0.02], 0.09, 0.12, { edge: 0.012, tint: wood() });
    if (!cut) b.beam([x, under(ridgeZ - 0.05), ridgeZ - 0.05], [x, under(eaveBack + 0.02), eaveBack + 0.02], 0.09, 0.12, { edge: 0.012, tint: wood() });
  }
  if (front > eaveFront || back < eaveBack) throw new Error('the forge\'s posts stand out past its eaves');
}

/** The roof's slates, course over course from the eaves to the ridge, each its own colour, width and tilt, its low edge
 *  worn; a run of ridge stones over them. */
export function slateRoof(b: Batch): void {
  const rng = mulberry(4601), { ridge, ridgeZ, eave, eaveFront, eaveBack, half } = FRAME, { stack, x: flueX } = HEARTH;
  for (const [z1, dir] of [[eaveFront, 1], [eaveBack, -1]] as const) {
    const run = Math.abs(z1 - ridgeZ), drop = ridge - eave, long = Math.hypot(run, drop), pitch = Math.atan2(drop, run);
    const rows = Math.round(long / 0.235), step = long / rows;
    for (let k = 0; k < rows; k++) {
      // (from the eave up: each course's foot over the one below's head)
      const s = (k + 0.62) * step, z = z1 - dir * (s * Math.cos(pitch)) + dir * 0.06, y = eave + s * Math.sin(pitch) + 0.035;
      for (let x = -half - rng() * 0.2; x < half;) {
        const wide = 0.2 + rng() * 0.17, x0 = Math.max(-half, x), x1 = Math.min(half, x + wide);
        x += wide;
        if (x1 - x0 < 0.05) continue;
        // (the chimney comes up through the back slope)
        if (dir < 0 && Math.abs((x0 + x1) / 2 - flueX) < stack.half + 0.06 && Math.abs(z - stack.z) < stack.half) continue;
        const odd = rng() < 0.1 + (k < 3 ? 0.12 : 0);
        b.hewn(x1 - x0 - 0.008, 0.026 + rng() * 0.012, step * 1.5 + rng() * 0.03, (x0 + x1) / 2, y + (rng() - 0.5) * 0.01, z,
          { edge: 0.007, rough: 0.005, tint: drawn(rng, odd ? ODD_SLATES : SLATES, 0.16), turn: [dir * (pitch - 0.075), (rng() - 0.5) * 0.03, (rng() - 0.5) * 0.02] });
      }
    }
  }
  for (let x = -half - 0.02; x < half;) {
    const wide = Math.min(0.42 + rng() * 0.08, half + 0.02 - x);
    for (const dir of [-1, 1]) {
      b.hewn(wide - 0.01, 0.04, 0.24, x + wide / 2, ridge + 0.05, ridgeZ + dir * 0.085, { edge: 0.012, rough: 0.004, tint: drawn(rng, STONES, 0.08), turn: [dir * 0.62, 0, 0] });
    }
    x += wide;
  }
  // the lead round the chimney's foot
  const pitchBack = (ridge - eave) / (ridgeZ - eaveBack), flash = stack.half + 0.09;
  for (const s of [-1, 1]) {
    const z = stack.z + s * (stack.half + 0.03);
    b.hewn(flash * 2, 0.16, 0.05, flueX, roofAt(z) + 0.11, z, { edge: 0.012, tint: 0x50555c });
    b.beam([flueX + s * (stack.half + 0.03), roofAt(stack.z - flash) + 0.1, stack.z - flash], [flueX + s * (stack.half + 0.03), roofAt(stack.z - flash) + 0.1 + flash * 2 * pitchBack, stack.z + flash], 0.05, 0.16, { edge: 0.012, tint: 0x50555c });
  }
}
