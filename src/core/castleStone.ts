// Highwarden's dressed stone (castle/mats.ts): its walls' courses, no two of one height and no two blocks of one length,
// and its floors' slabs of six sizes fitted together. Four metres of it by two on a map, so a wall repeats half as often
// as a square map would have it. Pure maths, for core/pbr.ts's workers.
import { clamp, mulberry } from '../util';
import { latticeFbm, latticeNoise, mix, smoothstep, wrap } from './patterns';
import type { PBRSample } from './pbr';

/** the map's size (px), and how many of them a metre is */
export const CASTLE_STONE = { wide: 1024, tall: 512, metre: 256 } as const;
export type Laying = 'courses' | 'slabs';

/** a stone's place on the map (px, running on past its edges round to the other side) and what sets it off from the next */
interface Stone {
  x: number; y: number; w: number; h: number;
  /** how light it is, how warm, and how far its face leans each way */
  tone: number; warm: number; leanX: number; leanY: number;
  /** which way its mason's strokes run and how deep they are left */
  strokeX: number; strokeY: number; tooled: number;
}

/** the courses' heights (px): a deep one, then shallower, as the quarry gave them */
const COURSES = [82, 94, 68, 98, 76, 94] as const;
/** a block's length (px), and the least a joint stands clear of the one under it */
const BLOCK = { least: 104, most: 232, bond: 26 } as const;
/** the slabs' unit (px), and their sizes in it, the great ones first */
const UNIT = 42.6667;
const SLABS = [[4, 3], [3, 3], [3, 2], [2, 3], [2, 2], [2, 1], [1, 2], [1, 1]] as const;

const { wide: WIDE, tall: TALL } = CASTLE_STONE;

function cut(random: () => number, x: number, y: number, w: number, h: number): Stone {
  const way = (random() - 0.5) * 1.5 + (random() < 0.5 ? 0.9 : -0.9);
  const kind = random();
  return {
    x, y, w, h,
    tone: (random() - 0.5) * 0.17 - (kind > 0.9 ? 0.07 : 0),
    warm: kind < 0.24 ? 0.6 + random() * 0.4 : kind < 0.42 ? -0.5 - random() * 0.5 : (random() - 0.5) * 0.5,
    leanX: (random() - 0.5) * 0.3, leanY: (random() - 0.5) * 0.24,
    strokeX: Math.cos(way), strokeY: Math.sin(way), tooled: random() < 0.45 ? 0.5 + random() * 0.5 : 0.08,
  };
}

/** The walls': each course its blocks' joints clear of the course's under it, a tall block now and then two laid flat. */
function courses(random: () => number): Stone[] {
  const stones: Stone[] = [];
  let under: number[] = [];
  let y = 0;
  for (const h of COURSES) {
    const joints: number[] = [];
    let best = -1;
    // (some lengths of blocks tried, the one that bonds best with the course under it kept)
    for (let turn = 0; turn < 40; turn++) {
      const start = random() * WIDE, lengths: number[] = [];
      let left: number = WIDE;
      while (left > BLOCK.most + BLOCK.least) {
        const long = mix(BLOCK.least, BLOCK.most, random());
        lengths.push(long);
        left -= long;
      }
      if (left > BLOCK.most) lengths.push(left * 0.45, left * 0.55);
      else lengths.push(left);
      let at = start;
      const tried = lengths.map((long) => wrap(at += long, WIDE));
      const clear = Math.min(BLOCK.bond * 2, ...tried.flatMap((joint) => under.map((below) => Math.abs(wrap(joint - below + WIDE / 2, WIDE) - WIDE / 2))));
      if (clear > best) { best = clear; joints.splice(0, joints.length, ...tried); }
    }
    joints.sort((one, other) => one - other);
    joints.forEach((from, k) => {
      const long = k + 1 < joints.length ? joints[k + 1] - from : joints[0] + WIDE - from;
      if (h > 90 && long < 150 && random() < 0.6) {
        const low = h * (0.42 + random() * 0.16);
        stones.push(cut(random, from, y, long, low), cut(random, from, y + low, long, h - low));
      } else stones.push(cut(random, from, y, long, h));
    });
    under = joints;
    y += h;
  }
  return stones;
}

/** The floors': the largest slab that fits laid at each gap, the sizes in no order, round the map's edges too. */
function slabs(random: () => number): Stone[] {
  const [across, down] = [WIDE / UNIT, TALL / UNIT].map(Math.round);
  const taken = new Uint8Array(across * down);
  const stones: Stone[] = [];
  const cells = (i: number, j: number, w: number, h: number): number[] =>
    Array.from({ length: w * h }, (_, k) => ((j + Math.floor(k / w)) % down) * across + ((i + (k % w)) % across));
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < across; i++) {
      if (taken[j * across + i]) continue;
      const fits = SLABS.filter(([w, h]) => cells(i, j, w, h).every((cell) => !taken[cell]));
      // (now and then not the largest, or the great slabs lay in ranks)
      const [w, h] = fits[Math.min(fits.length - 1, Math.floor(random() ** 1.6 * Math.min(5, fits.length)))];
      for (const cell of cells(i, j, w, h)) taken[cell] = 1;
      stones.push(cut(random, i * UNIT, j * UNIT, w * UNIT, h * UNIT));
    }
  }
  return stones;
}

/** how a laying looks: its joints' half width, its arrises' bevel and round corners (px), its mortar, its stone (sRGB 0..1) */
const LOOKS = {
  courses: { seed: 514, gap: 1.35, bevel: 3.2, round: 5, chips: 6, mortar: 0.6, stone: 0.8, worn: 0, wander: 2.6 },
  slabs: { seed: 417, gap: 1.2, bevel: 2.6, round: 4, chips: 4.5, mortar: 0.44, stone: 0.78, worn: 0.09, wander: 1.6 },
} as const;

/** The map's sampler, one a worker's job. */
export function castleStoneSurface(laying: Laying): (u: number, v: number, out: PBRSample) => void {
  const look = LOOKS[laying];
  const random = mulberry(look.seed);
  const stones = laying === 'courses' ? courses(random) : slabs(random);
  const lies = new Int16Array(WIDE * TALL);
  stones.forEach((stone, k) => {
    for (let y = Math.floor(stone.y); y < stone.y + stone.h; y++) {
      for (let x = Math.floor(stone.x); x < stone.x + stone.w; x++) lies[(y % TALL) * WIDE + (x % WIDE)] = k;
    }
  });
  const wanderX = latticeNoise(20, 10, 521), wanderY = latticeNoise(24, 12, 523);
  const chipped = latticeNoise(104, 52, 541), grit = latticeNoise(420, 210, 547), pits = latticeNoise(170, 85, 557);
  const cloud = latticeFbm(12, 6, 563, 4), stain = latticeFbm(3, 2, 569, 3);
  return (u, v, out) => {
    const x = u * WIDE + (wanderX(u, v) - 0.5) * look.wander, y = v * TALL + (wanderY(u, v) - 0.5) * look.wander;
    const stone = stones[lies[wrap(Math.floor(y), TALL) * WIDE + wrap(Math.floor(x), WIDE)]];
    const [halfW, halfH] = [stone.w / 2, stone.h / 2];
    const inX = wrap(x - stone.x, WIDE) - halfW, inY = wrap(y - stone.y, TALL) - halfH;
    // --- how far in from its edge, its corners rounded and its arrises chipped ---
    const overX = Math.abs(inX) - halfW + look.round, overY = Math.abs(inY) - halfH + look.round;
    const edge = look.round - Math.hypot(Math.max(overX, 0), Math.max(overY, 0)) - Math.min(Math.max(overX, overY), 0);
    const within = edge - look.gap - look.chips * smoothstep(0.7, 1, chipped(u, v));
    const face = smoothstep(0, look.bevel, within);
    // --- its face: left from the chisel or rubbed, pitted, leaning its own way ---
    const along = inX * stone.strokeX + inY * stone.strokeY, dust = grit(u, v) - 0.5, soft = cloud(u, v) - 0.5;
    const stroke = Math.sin(along * 0.86 + soft * 9) * (0.55 + dust);
    const pit = 0.45 * smoothstep(0.74, 0.97, pits(u, v)) * (1 - 0.5 * stone.tooled);
    const lean = (inX / halfW) * stone.leanX + (inY / halfH) * stone.leanY;
    out.h = face * (1 + 0.16 * lean + 0.07 * stone.tooled * stroke + 0.22 * soft - 0.2 * pit) + 0.1 * dust;
    // --- its colour: pale where feet or weather have rubbed it, dark in its pits and close by its joints ---
    const middle = smoothstep(4, 46, within);
    const shade = look.stone + stone.tone + 0.17 * soft + 0.13 * (stain(u, v) - 0.5) + 0.05 * dust - 0.13 * pit
      + 0.022 * stone.tooled * stroke + look.worn * (middle - 0.5) - 0.1 * (1 - smoothstep(0, 7, within)) * face;
    const mortar = look.mortar + 0.1 * dust + 0.12 * soft;
    const warm = 0.028 * stone.warm;
    out.r = clamp(mix(mortar + 0.012, shade + warm, face), 0, 1);
    out.g = clamp(mix(mortar, shade + warm * 0.1, face), 0, 1);
    out.b = clamp(mix(mortar - 0.022, shade - warm * 1.5, face), 0, 1);
    out.rough = clamp(mix(0.97, laying === 'slabs' ? 0.8 - 0.16 * middle + 0.12 * pit : 0.9 + 0.06 * pit, face), 0.45, 1);
  };
}
