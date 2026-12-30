// The ward's ground as its map shows it, inside its walls (the hill round them: hill.ts): the trodden earth and what's green of it,
// the cobbled ways, the recruits' sand, the terrace between the two courts with its steps and its ramp. All of it read from what the
// ward's own ground is laid from (wardWays.ts, data/castlePlan.ts).
import { PLACES, SAND_R } from '../../../data/castle';
import {
  BACK, BACK_FOOT, byWall, FLIGHT, flightLong, FLIGHTS, FRONT, FRONT_FOOT, insideRing, KEEP, POSTERN_AT, RAMP, RAMP_GATE, RING, STEPS, STEPS_FOOT, TERRACE, TERRACE_WALL,
  terraceAt, type Spot,
} from '../../../data/castlePlan';
import { canvasOf, readCtx2d } from '../../../core/textures';
import { disc, tone } from '../../../ui/minimapPropKit';
import { mulberry, TAU } from '../../../util';
import { COBBLED, turfAt } from '../wardWays';
import { boxed, circle, INK, lined, outlined, standing, steps, stonesOf, through, type Ctx, type Metre } from './ink';

type Reach = { x: number; z: number; r: number };

/** Blots of `inks` over a round, for ground that isn't one colour. */
function* mottled(c: Ctx, { x, z, r }: Reach, inks: readonly string[], count: number, size: number, seed: number): Generator<void> {
  const rng = mulberry(seed);
  for (let k = 0; k < count; k++) {
    const [way, far] = [rng() * TAU, Math.sqrt(rng()) * r];
    c.globalAlpha = 0.16 + rng() * 0.2;
    c.fillStyle = inks[Math.floor(rng() * inks.length)];
    c.beginPath();
    c.ellipse(x + Math.cos(way) * far, z + Math.sin(way) * far, size * (0.4 + rng()), size * (0.3 + rng() * 0.6), rng() * TAU, 0, TAU);
    c.fill();
    if (k % 60 === 59) yield;
  }
  c.globalAlpha = 1;
}

/** how far apart the ground is asked how green it is (m) */
const SWARD = 0.5;
/** how fine its edge is drawn (px to each of those), and how ragged */
const BLADES = 4;
const RAGGED = 0.34;
/** The turf laid from how green the ground is, `across` by `down` spots of it from `from`: whole where it closes and ended in
 *  blades. The spots alone stretched over the ground were green smears. */
function* sward(c: Ctx, lush: Float32Array, across: number, down: number, [x0, z0]: readonly [number, number]): Generator<void> {
  const [wide, tall] = [across * BLADES, down * BLADES], rng = mulberry(6);
  const green = readCtx2d(canvasOf(wide, tall)), rows = green.createImageData(wide, tall), { data } = rows;
  yield;
  for (let y = 0; y < tall; y++) {
    const row = Math.min(down - 2, Math.max(0, Math.floor((y + 0.5) / BLADES - 0.5))), low = (y + 0.5) / BLADES - 0.5 - row;
    for (let x = 0; x < wide; x++) {
      const k = Math.min(across - 2, Math.max(0, Math.floor((x + 0.5) / BLADES - 0.5))), far = (x + 0.5) / BLADES - 0.5 - k, at = row * across + k;
      const over = lush[at] * (1 - far) + lush[at + 1] * far, under = lush[at + across] * (1 - far) + lush[at + across + 1] * far;
      const stray = rng() - 0.5, share = (over * (1 - low) + under * low + stray * RAGGED - 0.3) / 0.16;
      if (share <= 0) continue;
      const to = (y * wide + x) * 4, light = 1 + stray * 0.16;
      data[to] = 86 * light;
      data[to + 1] = 116 * light;
      data[to + 2] = 56 * light;
      data[to + 3] = Math.min(1, share) * 225;
    }
    if (y % 24 === 23) yield;
  }
  green.putImageData(rows, 0, 0);
  yield;
  c.imageSmoothingQuality = 'low';
  c.drawImage(green.canvas, x0, z0, across * SWARD, down * SWARD);
}
/** The earth inside the walls, green where its turf is. */
function* earth(c: Ctx, metre: Metre): Generator<void> {
  const ring = through(RING);
  c.save();
  c.clip(ring);
  c.fillStyle = INK.earth;
  c.fill(ring);
  // (the upper court's, north of the terrace)
  c.fillStyle = INK.courtEarth;
  c.fill(through([...TERRACE, [40, -60], [-40, -60]]));
  yield* mottled(c, { x: 0, z: -15, r: 46 }, ['#5a4931', '#836e4c', '#705d42', '#8a7552'], 700, 1.5, 88);
  yield;
  const [x0, z0, wide, deep] = [-37, -58, 74, 86];
  const [across, down] = [wide / SWARD, deep / SWARD];
  const lush = new Float32Array(across * down);
  for (let row = 0; row < down; row++) {
    for (let k = 0; k < across; k++) {
      const [x, z] = [x0 + (k + 0.5) * SWARD, z0 + (row + 0.5) * SWARD];
      lush[row * across + k] = insideRing(x, z) ? turfAt(x, z) : 0;
    }
    if (row % 6 === 5) yield;
  }
  yield;
  yield* sward(c, lush, across, down, [x0, z0]);
  yield;
  // (its tufts, so it's grass and not paint)
  const rng = mulberry(4);
  const tufts = [new Path2D(), new Path2D()];
  for (let k = 0; k < 5200; k++) {
    const [x, z] = [x0 + rng() * wide, z0 + rng() * deep], cell = Math.floor((z - z0) / SWARD) * across + Math.floor((x - x0) / SWARD);
    if (lush[cell] < 0.42) continue;
    const blade = tufts[k % 2];
    blade.moveTo(x, z);
    blade.lineTo(x + (rng() - 0.5) * 0.3, z - 0.18 - rng() * 0.22);
  }
  c.lineWidth = Math.max(0.07, 0.8 / metre);
  c.strokeStyle = 'rgba(38,58,24,.5)';
  c.stroke(tufts[0]);
  yield;
  c.strokeStyle = 'rgba(134,164,86,.45)';
  c.stroke(tufts[1]);
  c.restore();
  yield;
}

/** Everything of the ward's ground, inside its walls. */
export function* paintGround(c: Ctx, metre: Metre): Generator<void> {
  yield* earth(c, metre);
  const cobbles = stonesOf(c, metre, INK.cobble, 0.34, { spread: 0.2, seed: 21, joint: 'rgba(74,54,26,.5)', long: [0.9, 1.5] });
  yield;
  c.save();
  c.clip(through(RING));
  // (their kerbs under all of them, so none crosses where two ways meet)
  c.lineWidth = 0.62;
  c.strokeStyle = tone(INK.earth, 0.62);
  for (const { outline } of COBBLED) c.stroke(through(outline));
  c.lineWidth = 0.38;
  c.strokeStyle = INK.kerb;
  for (const { outline } of COBBLED) c.stroke(through(outline));
  yield;
  c.fillStyle = cobbles;
  for (const { outline } of COBBLED) c.fill(through(outline));
  c.restore();
  yield;
  sandRing(c, metre);
  yield;
  terrace(c, metre);
  yield;
  flights(c, metre);
}

/** The recruits' sand, raked, in its rail. */
function sandRing(c: Ctx, metre: Metre): void {
  const { x, z } = PLACES.sand;
  c.fillStyle = INK.sand;
  c.fill(circle(SAND_R + 0.35, x, z));
  c.save();
  c.clip(circle(SAND_R, x, z));
  for (let r = 0.7; r < SAND_R; r += 0.42) outlined(c, metre, circle(r, x, z), 0.07, 'rgba(120,92,48,.35)');
  c.restore();
  outlined(c, metre, circle(SAND_R + 0.2, x, z), 0.34, INK.rail);
  outlined(c, metre, circle(SAND_R + 0.2, x, z), 0.12, tone(INK.rail, 1.6));
  for (let k = 0; k < 16; k++) disc(c, x + Math.cos((k / 16) * TAU) * (SAND_R + 0.2), z + Math.sin((k / 16) * TAU) * (SAND_R + 0.2), 0.24, tone(INK.rail, 1.25));
}

/** The wall between the courts, open at its steps and its ramp; and the keep's steps, front and back. */
function terrace(c: Ctx, metre: Metre): void {
  const ramp = through(besides(RAMP.line, RAMP.half));
  const climb = c.createLinearGradient(RAMP.line[0][0], 0, RAMP.line[3][0], 0);
  climb.addColorStop(0, tone(INK.cobble, 0.86));
  climb.addColorStop(1, tone(INK.cobble, 1.12));
  c.fillStyle = climb;
  c.fill(ramp);
  c.save();
  c.clip(ramp);
  for (let x = -24.6; x < -10; x += 0.8) lined(c, [[x, -3], [x + 0.35, 6]], 0.06, 'rgba(70,50,24,.4)');
  c.restore();
  outlined(c, metre, ramp, 0.22, INK.cream);
  const gaps = [[STEPS.x - STEPS.half, STEPS.x + STEPS.half], [RAMP_GATE.x - RAMP_GATE.half, RAMP_GATE.x + RAMP_GATE.half]].sort(([one], [other]) => one - other);
  const [west, east] = [TERRACE[0][0], TERRACE[TERRACE.length - 1][0]];
  const runs: [number, number][] = [];
  let from: number = west;
  for (const [open, shut] of gaps) { runs.push([from, open]); from = shut; }
  runs.push([from, east]);
  for (const [a, b] of runs) {
    const line: Spot[] = [[a, terraceAt(a)], ...TERRACE.filter(([x]) => x > a && x < b), [b, terraceAt(b)]];
    standing(c, metre, through(besides(line, TERRACE_WALL.thick / 2)), INK.cream, 1.6);
    lined(c, line, 0.22, tone(INK.cream, 0.86));
  }
  steps(c, metre, STEPS.x - STEPS.half, STEPS.head - 0.3, STEPS.x + STEPS.half, STEPS_FOOT, 'z', STEPS.going);
  steps(c, metre, KEEP.x - FRONT.half, FRONT.edge, KEEP.x + FRONT.half, FRONT_FOOT, 'z', FRONT.going);
  c.fillStyle = INK.cream;
  c.fill(boxed(KEEP.x - FRONT.half, FRONT.wall, KEEP.x + FRONT.half, FRONT.edge));
  outlined(c, metre, boxed(KEEP.x - FRONT.half, FRONT.wall, KEEP.x + FRONT.half, FRONT.edge), 0.06);
  steps(c, metre, BACK.wall - BACK.out, BACK.z - BACK.half, BACK.wall, BACK_FOOT, 'z', BACK.going);
  c.fillStyle = INK.cream;
  c.fill(boxed(BACK.wall - BACK.out, BACK.z - BACK.half, BACK.wall, BACK.z + BACK.half));
  outlined(c, metre, boxed(BACK.wall - BACK.out, BACK.z - BACK.half, BACK.wall, BACK.z + BACK.half), 0.06);
  // (the flags before the garden's gate)
  c.fillStyle = INK.paleFlag;
  c.fill(boxed(POSTERN_AT.x - 4.4, POSTERN_AT.z - 1.2, POSTERN_AT.x + 4.2, POSTERN_AT.z + 1.2));
}

/** A line's own outline, `half` to each side. */
function besides(line: readonly Spot[], half: number): Spot[] {
  const side = (way: number): Spot[] => line.map(([x, z], k) => {
    const [[ax, az], [bx, bz]] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]], long = Math.hypot(bx - ax, bz - az);
    return [x - ((bz - az) / long) * half * way, z + ((bx - ax) / long) * half * way];
  });
  return [...side(1), ...side(-1).reverse()];
}

/** The timber steps up the inside of the walls. */
function flights(c: Ctx, metre: Metre): void {
  for (const flight of FLIGHTS) {
    const { nth, along } = flight, long = flightLong(flight);
    const { x, z, turn } = byWall(nth, along, FLIGHT.off);
    c.save();
    c.translate(x, z);
    c.rotate(-turn);
    // (its own +x goes back along the stretch)
    steps(c, metre, -long, -FLIGHT.half, 0, FLIGHT.half, 'x', FLIGHT.going * 2, '#b08650');
    standing(c, metre, boxed(-long - FLIGHT.landing, -FLIGHT.half, -long, FLIGHT.half), '#b08650', 2);
    c.restore();
  }
}
