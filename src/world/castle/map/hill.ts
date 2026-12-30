// The hill Highwarden stands on, as its maps show it, read from the land itself (../pass/lie.ts): the meadow on its level top, the
// ditch dug before its gate, dry and of bare earth, the crag that falls sheer on the north and the west, and the roads. Its map had
// a dark band all round the walls for a moat, which there isn't: no one took it for water, and east of it was nothing at all.
import { GATE, type Spot } from '../../../data/castlePlan';
import { canvasOf, readCtx2d } from '../../../core/textures';
import { faceted, tone, type Point } from '../../../ui/minimapPropKit';
import { mulberry, TAU } from '../../../util';
import { BRIDGE } from '../gate';
import { DITCH, dugAt, fallenAt, landHigh, northRoad, passRoad, ROAD, roadBy } from '../pass/lie';
import { eased, noiseAt } from '../pass/noise';
import { boxed, INK, lined, standing, stonesOf, type Ctx, type Metre } from './ink';

type Reach = { x: number; z: number; r: number };
type Rgb = readonly [number, number, number];

/** how far apart the land is asked about (m), and how many spots of its picture lie between two of those */
const APART = 1, FINE = 6;
/** how much of its picture is laid a step (its own px) */
const STRIP = 60;
/** its colours: the meadow, in its hollows and where the sun is on it, turned earth and the ditch's floor, the crag's rock and the
 *  dark between its beds, the valley far under it */
const MEADOW: Rgb = [88, 107, 58], RICH: Rgb = [66, 88, 48], DRY: Rgb = [118, 122, 70];
const EARTH: Rgb = [132, 110, 78], FLOOR: Rgb = [84, 69, 50];
const ROCK: Rgb = [140, 131, 112], BEDS: Rgb = [92, 84, 71], VALLEY: Rgb = [70, 80, 58];
/** the slope the crag is bare rock from, and is rock alone (a rise over its run) */
const BARE = { from: 0.62, all: 1.15 };
/** where the sun stands: up from the top left, as every map's props have it */
const SUN = { x: -0.5, z: -0.5, up: 0.71 };

/** What's known of the land every `APART` m of a square: its height, how lit it is, how rocky, how dug, how far fallen and how lush. */
interface Lie { side: number; high: Float32Array; lit: Float32Array; rock: Float32Array; dug: Float32Array; fallen: Float32Array; lush: Float32Array }

/** The land asked about over `all`. */
function* lieOf({ x, z, r }: Reach): Generator<void, Lie> {
  const side = Math.ceil((r * 2) / APART) + 1, count = side * side;
  const [high, lit, rock, dug, fallen, lush] = Array.from({ length: 6 }, () => new Float32Array(count));
  for (let row = 0; row < side; row++) {
    for (let k = 0; k < side; k++) {
      const [atX, atZ] = [x - r + k * APART, z - r + row * APART], to = row * side + k;
      high[to] = landHigh(atX, atZ);
      fallen[to] = fallenAt(atX, atZ);
      // (its ends have gone down with the crag)
      dug[to] = dugAt(atX, atZ) * (1 - eased(fallen[to] / 0.3));
      lush[to] = noiseAt(atX * 0.09, atZ * 0.09, 301) + noiseAt(atX * 0.31, atZ * 0.31, 302) * 0.5;
    }
    if (row % 6 === 5) yield;
  }
  for (let row = 0; row < side; row++) {
    for (let k = 0; k < side; k++) {
      const at = row * side + k, [west, east] = [Math.max(0, k - 1), Math.min(side - 1, k + 1)];
      const [north, south] = [Math.max(0, row - 1), Math.min(side - 1, row + 1)];
      const dx = (high[row * side + east] - high[row * side + west]) / ((east - west) * APART);
      const dz = (high[south * side + k] - high[north * side + k]) / ((south - north) * APART);
      lit[at] = (SUN.up - dx * SUN.x - dz * SUN.z) / Math.hypot(1, dx, dz) / SUN.up;
      rock[at] = eased((Math.hypot(dx, dz) - BARE.from) / (BARE.all - BARE.from)) * (1 - dug[at]);
    }
  }
  yield;
  return { side, high, lit, rock, dug, fallen, lush };
}

/** The ground's picture: each spot the colour of what lies there, lit as it slopes. What's one thing or another ends in a ragged
 *  edge: blended, the crag's foot and the ditch's lip were smears. */
function* ground(c: Ctx, { x, z, r }: Reach, { side, high, lit, rock, dug, fallen, lush }: Lie): Generator<void> {
  const wide = (side - 1) * FINE, rng = mulberry(311);
  const land = readCtx2d(canvasOf(wide)), spots = land.createImageData(wide, wide), { data } = spots;
  yield;
  // (what lies between four of the land's spots)
  let [at, far, low] = [0, 0, 0];
  const between = (of: Float32Array): number => (of[at] * (1 - far) + of[at + 1] * far) * (1 - low)
    + (of[at + side] * (1 - far) + of[at + side + 1] * far) * low;
  const rgb = [0, 0, 0];
  const over = (ink: Rgb, share: number): void => {
    if (share > 0) for (let k = 0; k < 3; k++) rgb[k] += (ink[k] - rgb[k]) * Math.min(1, share);
  };
  for (let row = 0; row < wide; row++) {
    const down = Math.floor(row / FINE), atZ = z - r + (row / FINE) * APART;
    low = row / FINE - down;
    for (let k = 0; k < wide; k++) {
      const across = Math.floor(k / FINE), atX = x - r + (k / FINE) * APART, stray = rng() - 0.5;
      far = k / FINE - across;
      at = down * side + across;
      for (let part = 0; part < 3; part++) rgb[part] = MEADOW[part];
      const green = between(lush), deep = between(fallen), stone = between(rock), spade = between(dug);
      over(green > 0 ? RICH : DRY, Math.abs(green) * 0.9);
      over(VALLEY, deep * 0.95);
      const ragged = stone > 0 || spade > 0 ? noiseAt(atX * 0.55, atZ * 0.55, 303) * 0.34 + stray * 0.12 : 0;
      const bare = eased((stone + ragged - 0.42) / 0.12);
      if (bare > 0) {
        // (its beds, one over another down its face)
        const bed = (between(high) + noiseAt(atX * 0.2, atZ * 0.2, 304) * 1.2) / 1.5, into = bed - Math.floor(bed);
        over(ROCK, bare);
        over(BEDS, bare * (into < 0.3 ? 0.85 : 0.15 + stray * 0.3));
        over(VALLEY, bare * deep * 0.5);
      }
      const turned = eased((spade + ragged * 0.8 - 0.4) / 0.14);
      over(EARTH, turned * 0.96);
      if (turned > 0) over(FLOOR, turned * eased((-between(high) - 1.7) / 1.6) * 0.9);
      // (a dug bank never as dark as the crag: the ditch's round end, its back to the sun, was a hole in the sheet)
      const light = Math.max(0.42 + turned * 0.22, Math.min(1.42, 0.2 + between(lit) * 0.8)) * (1 + stray * 0.1), to = (row * wide + k) * 4;
      for (let part = 0; part < 3; part++) data[to + part] = rgb[part] * light;
      data[to + 3] = 255;
    }
    if (row % 12 === 11) yield;
  }
  land.putImageData(spots, 0, 0);
  yield;
  // (laid a strip a step, each a little over the next)
  c.imageSmoothingQuality = 'low';
  for (let row = 0; row < wide; row += STRIP) {
    const deep = Math.min(wide - row, STRIP + 2);
    c.drawImage(land.canvas, 0, row, wide, deep, x - r, z - r + (row / FINE) * APART, (side - 1) * APART, (deep / FINE) * APART);
    yield;
  }
}

/** A stroke down a slope, broad at its head and drawn out to nothing: how a plan says that the ground falls. */
function stroke(path: Path2D, x: number, z: number, [dx, dz]: Spot, long: number, wide: number): void {
  path.moveTo(x - dz * wide, z + dx * wide);
  path.lineTo(x + dx * long, z + dz * long);
  path.lineTo(x + dz * wide, z - dx * wide);
  path.closePath();
}

/** The lip of the ditch `off` m to one side of its line, and the way down from it at each corner: carried along the line with its
 *  corners mitred. Walked a stretch at a time, it stopped short round the outside of each bend and its strokes crossed inside. */
function lipBeside(off: number): { at: Spot; down: Spot }[] {
  const across = DITCH.line.slice(1).map(([x1, z1], nth): Spot => {
    const [x0, z0] = DITCH.line[nth], long = Math.hypot(x1 - x0, z1 - z0);
    return [-(z1 - z0) / long, (x1 - x0) / long];
  });
  return DITCH.line.map(([x, z], nth) => {
    const [before, after] = [across[Math.max(0, nth - 1)], across[Math.min(across.length - 1, nth)]];
    const [midX, midZ] = [before[0] + after[0], before[1] + after[1]], long = Math.hypot(midX, midZ);
    const [dx, dz] = [midX / long, midZ / long], out = off / (dx * after[0] + dz * after[1]);
    return { at: [x + dx * out, z + dz * out], down: [-dx * Math.sign(off), -dz * Math.sign(off)] };
  });
}

/** how far apart the strokes down the ditch's banks are, and each one's length, a long one and a short in turn (m) */
const DOWN = { apart: 0.95, long: 3, short: 1.6 };
/** The strokes down both banks of the ditch, and its lip. */
function banks(c: Ctx, metre: Metre): void {
  const rng = mulberry(23), dark = new Path2D(), lip = new Path2D();
  for (const side of [-1, 1]) {
    const brink = lipBeside(side * (DITCH.half - 0.2));
    let [k, along] = [0, rng() * 0.5];
    brink.slice(1).forEach(({ at: [x1, z1], down: next }, nth) => {
      const { at: [x0, z0], down } = brink[nth], long = Math.hypot(x1 - x0, z1 - z0), [dx, dz] = [(x1 - x0) / long, (z1 - z0) / long];
      for (; along < long; k++, along += DOWN.apart * (0.85 + rng() * 0.3)) {
        // (the way down turned from one corner's to the next's as it goes, so none crosses another)
        const share = along / long, [wayX, wayZ] = [down[0] + (next[0] - down[0]) * share, down[1] + (next[1] - down[1]) * share];
        const way = Math.hypot(wayX, wayZ), in_ = rng() * 0.3 - 0.15;
        const [x, z] = [x0 + dx * along + (wayX / way) * in_, z0 + dz * along + (wayZ / way) * in_];
        // (none where the bank has fallen away with the crag, or over a road)
        if (fallenAt(x, z) > 0.2 || Math.abs(roadBy(x, z).off) < ROAD.half + 0.4) continue;
        stroke(dark, x, z, [wayX / way, wayZ / way], (k % 2 ? DOWN.long : DOWN.short) * (0.85 + rng() * 0.3), 0.13);
        lip.moveTo(x - dx * 0.55, z - dz * 0.55);
        lip.lineTo(x + dx * 0.55, z + dz * 0.55);
      }
      along -= long;
    });
  }
  // (round its west end, dug out short of the crag: with none there it stopped at nothing)
  const [[endX, endZ], [onX, onZ]] = DITCH.line, back = Math.atan2(endZ - onZ, endX - onX);
  for (let k = 0, round = -Math.PI / 2; round < Math.PI / 2; k++, round += DOWN.apart / DITCH.half) {
    const [ax, az] = [Math.cos(back + round), Math.sin(back + round)], out = DITCH.half - 0.35 + rng() * 0.3;
    const [x, z] = [endX + ax * out, endZ + az * out];
    if (fallenAt(x, z) > 0.2) continue;
    stroke(dark, x, z, [-ax, -az], (k % 2 ? DOWN.long : DOWN.short) * (0.85 + rng() * 0.3), 0.13);
    lip.moveTo(x + az * 0.55, z - ax * 0.55);
    lip.lineTo(x - az * 0.55, z + ax * 0.55);
  }
  c.fillStyle = 'rgba(44,30,16,.62)';
  c.fill(dark);
  c.lineWidth = Math.max(0.14, 1 / metre);
  c.strokeStyle = 'rgba(44,30,16,.5)';
  c.stroke(lip);
}

/** how far apart the strokes down the crag are dealt (m), and how far down it they go (a share of its fall) */
const CLIFF = { apart: 1.25, least: 0.02, most: 0.7 };
/** The strokes down the crag's face, longest at its brink, and the rocks that stand out along that. */
function* crag(c: Ctx, metre: Metre, { x, z, r }: Reach, { side, high, rock, fallen }: Lie): Generator<void> {
  const rng = mulberry(77), [brink, face] = [new Path2D(), new Path2D()], rocks: [number, number, number][] = [];
  const cells = Math.floor((r * 2) / CLIFF.apart);
  for (let nth = 0; nth < cells * cells; nth++) {
    const [atX, atZ] = [((nth % cells) + rng()) * CLIFF.apart, (Math.floor(nth / cells) + rng()) * CLIFF.apart], [long, pick, size] = [rng(), rng(), rng()];
    const [k, row] = [Math.min(side - 2, Math.max(1, Math.round(atX / APART))), Math.min(side - 2, Math.max(1, Math.round(atZ / APART)))];
    const at = row * side + k;
    if (rock[at] < 0.35 || fallen[at] < CLIFF.least || fallen[at] > CLIFF.most) continue;
    const [dx, dz] = [high[at - 1] - high[at + 1], high[at - side] - high[at + side]], steep = Math.hypot(dx, dz);
    const near = fallen[at] < 0.3;
    stroke(near ? brink : face, x - r + atX, z - r + atZ, [dx / steep, dz / steep], (near ? 1.9 : 1.2) * (0.7 + long * 0.6), near ? 0.15 : 0.1);
    if (near && pick < 0.14) rocks.push([x - r + atX, z - r + atZ, 0.45 + size * 0.75]);
  }
  yield;
  c.fillStyle = 'rgba(34,28,22,.5)';
  c.fill(brink);
  yield;
  c.fillStyle = 'rgba(30,30,26,.34)';
  c.fill(face);
  yield;
  for (const [nth, [atX, atZ, size]] of rocks.entries()) {
    boulder(c, metre, atX, atZ, size, rng);
    if (nth % 12 === 11) yield;
  }
}

const GREYS = ['#8f8674', '#a0967f', '#7d7566'];
/** A split rock from above. */
function boulder(c: Ctx, metre: Metre, x: number, z: number, r: number, rng: () => number): void {
  const count = 5 + Math.floor(rng() * 3), turned = rng() * TAU;
  const rim: Point[] = Array.from({ length: count }, (_, k) => {
    const way = turned + ((k + rng() * 0.5) / count) * TAU, out = r * (0.75 + rng() * 0.3);
    return { x: Math.cos(way) * out, z: Math.sin(way) * out * 0.85 };
  });
  c.fillStyle = 'rgba(0,0,0,.3)';
  c.beginPath();
  c.ellipse(x + r * 0.2, z + r * 0.24, r, r * 0.85, 0, 0, TAU);
  c.fill();
  c.save();
  c.translate(x, z);
  faceted(c, 1 / metre, GREYS[Math.floor(rng() * GREYS.length)], rim, rng);
  c.restore();
}

/** how far down the crag the woods in the valley begin (a share of its fall), and how many trees a square metre has of them */
const UNDER = { from: 0.72, trees: 0.09 };
/** The tops of the woods in the valley, small and far down: bare, its floor was the sea. */
function* woods(c: Ctx, { x, z, r }: Reach, { side, rock, fallen }: Lie): Generator<void> {
  const rng = mulberry(41), count = r * r * 4 * UNDER.trees, [shade, tops, lit] = [new Path2D(), new Path2D(), new Path2D()];
  for (let nth = 0; nth < count; nth++) {
    const [atX, atZ, size] = [rng() * r * 2, rng() * r * 2, 0.55 + rng() * 0.6];
    const at = Math.min(side - 1, Math.round(atZ / APART)) * side + Math.min(side - 1, Math.round(atX / APART));
    if (fallen[at] < UNDER.from || rock[at] > 0.3 || noiseAt((x + atX) * 0.07, (z + atZ) * 0.07, 306) < -0.1) continue;
    for (const [path, off, share] of [[shade, 0.3, 1.05], [tops, 0, 1], [lit, -0.24, 0.55]] as const) {
      const [midX, midZ, round] = [x - r + atX + off * size, z - r + atZ + off * size, size * share];
      path.moveTo(midX + round, midZ);
      path.arc(midX, midZ, round, 0, TAU);
    }
    if (nth % 400 === 399) yield;
  }
  for (const [path, ink] of [[shade, 'rgba(22,28,18,.4)'], [tops, 'rgba(56,70,42,.9)'], [lit, 'rgba(92,106,62,.7)']] as const) {
    c.fillStyle = ink;
    c.fill(path);
    yield;
  }
}

/** how many tufts the meadow has to a square metre */
const TUFTS = 0.5;
/** The meadow's grass: blades in twos and threes, so it's grass and not paint. */
function* tufts(c: Ctx, metre: Metre, { x, z, r }: Reach, { side, rock, dug, fallen }: Lie): Generator<void> {
  const rng = mulberry(9), count = r * r * 4 * TUFTS;
  let inks = [new Path2D(), new Path2D()];
  c.lineWidth = Math.max(0.08, 0.9 / metre);
  const drawn = (): void => {
    c.strokeStyle = 'rgba(36,50,22,.5)';
    c.stroke(inks[0]);
    c.strokeStyle = 'rgba(166,178,104,.42)';
    c.stroke(inks[1]);
    inks = [new Path2D(), new Path2D()];
  };
  for (let nth = 0; nth < count; nth++) {
    const [atX, atZ, blades] = [rng() * r * 2, rng() * r * 2, 2 + Math.floor(rng() * 2)];
    const at = Math.min(side - 1, Math.round(atZ / APART)) * side + Math.min(side - 1, Math.round(atX / APART));
    if (rock[at] > 0.2 || dug[at] > 0.1 || fallen[at] > 0.5 || noiseAt((x + atX) * 0.12, (z + atZ) * 0.12, 305) < -0.12) continue;
    const ink = inks[nth % 2];
    for (let k = 0; k < blades; k++) {
      const lean = (k - (blades - 1) / 2) * 0.22;
      ink.moveTo(x - r + atX + lean * 0.4, z - r + atZ);
      ink.lineTo(x - r + atX + lean * 1.6, z - r + atZ - 0.34 - rng() * 0.26);
    }
    // (drawn as they go: every one in one stroke was 14 ms)
    if (nth % 400 !== 399) continue;
    drawn();
    yield;
  }
  drawn();
  yield;
}

/** how far apart a road's spots are taken (m) */
const STEP = 2;
/** The two roads as far as `all` shows them, worn by wheels; and the bridge the way in goes over the ditch by. */
function* roads(c: Ctx, metre: Metre, { x, z, r }: Reach): Generator<void> {
  const lines = [northRoad, passRoad].map((road) => {
    const line: Spot[] = [];
    for (let along = 0; along < road.long; along += STEP) {
      const at = road.at(along);
      if (Math.abs(at.x - x) < r + 4 && Math.abs(at.z - z) < r + 4) line.push([at.x, at.z]);
    }
    return line;
  });
  c.lineCap = c.lineJoin = 'round';
  for (const [wide, ink] of [[ROAD.half * 2 + 0.7, tone(INK.road, 0.66)], [ROAD.half * 2, INK.road], [ROAD.half * 1.35, tone(INK.road, 0.86)], [ROAD.half * 0.75, tone(INK.road, 1.12)]] as const) {
    for (const line of lines) lined(c, line, wide, ink);
  }
  yield;
  c.lineCap = 'butt';
  const [west, east] = [GATE.x - BRIDGE.width / 2, GATE.x + BRIDGE.width / 2], [north, south] = [BRIDGE.centre - BRIDGE.span / 2, BRIDGE.centre + BRIDGE.span / 2];
  standing(c, metre, boxed(west, north, east, south), stonesOf(c, metre, INK.walk, 0.6, { seed: 41 }), 3);
  for (const side of [west, east]) lined(c, [[side, north], [side, south]], 0.45, INK.cream);
}

/** The hill, all of it within `all`. */
export function* paintHill(c: Ctx, metre: Metre, all: Reach): Generator<void> {
  const lie = yield* lieOf(all);
  yield* ground(c, all, lie);
  yield* woods(c, all, lie);
  yield* tufts(c, metre, all, lie);
  yield* crag(c, metre, all, lie);
  banks(c, metre);
  yield;
  yield* roads(c, metre, all);
  yield;
}
