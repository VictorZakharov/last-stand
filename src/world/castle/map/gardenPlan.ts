// The Marshal's garden as the ward's map shows it, off its own plan (data/castleGarden.ts): its lawn in its hedge and its rail,
// its gravel walks, the four beds round the fountain, the rose arches, the rotunda and the trees in blossom.
import { ARCHES, BED, BEDS, byFountain, GARDEN, GARDEN_LINE, HEDGE_LINE, RAIL_LINE, ROTUNDA, TREES } from '../../../data/castleGarden';
import { RING, type Spot } from '../../../data/castlePlan';
import { disc, dome, tone } from '../../../ui/minimapPropKit';
import { mulberry, TAU } from '../../../util';
import { WALKS } from '../gardenGround';
import { boxed, circle, INK, lined, outlined, standing, stonesOf, through, type Ctx, type Metre } from './ink';
import { treesOf } from './wardBuilt';

/** what each bed is planted with, and the gravel's kerb */
const FLOWERS = [['#b8434a', '#d98a92'], ['#5b6fb8', '#a9b6e6'], ['#b8434a', '#e0a35a'], ['#8a5bb0', '#d6b8e8']] as const;

export function* paintGarden(c: Ctx, metre: Metre): Generator<void> {
  const whole = through(GARDEN_LINE);
  c.save();
  // (up to the castle's wall, not under it into the court)
  const beyond = through(RING);
  beyond.rect(-200, -200, 400, 400);
  c.clip(beyond, 'evenodd');
  // (the turf cut short round it)
  c.lineJoin = 'round';
  for (const wide of [3.4, 2.2]) {
    c.lineWidth = wide;
    c.strokeStyle = 'rgba(122,140,76,.34)';
    c.stroke(whole);
  }
  standing(c, metre, whole, INK.lawn, 2);
  yield;
  c.save();
  c.clip(whole);
  // (mown in bands)
  c.fillStyle = 'rgba(150,190,100,.13)';
  for (let x = GARDEN.x0 - 2; x < GARDEN.x1; x += 2.4) c.fillRect(x, GARDEN.z0, 1.2, GARDEN.z1 - GARDEN.z0);
  c.lineWidth = 0.3;
  c.strokeStyle = tone(INK.gravel, 0.7);
  for (const { outline, hole } of WALKS) c.stroke(through(outline, ...(hole ? [hole] : [])));
  c.fillStyle = INK.gravel;
  for (const { outline, hole } of WALKS) c.fill(through(outline, ...(hole ? [hole] : [])), 'evenodd');
  yield;
  const rng = mulberry(19);
  for (let k = 0; k < 900; k++) {
    const [x, z] = byFountain((rng() - 0.45) * 36, (rng() - 0.5) * 34);
    c.fillStyle = rng() < 0.5 ? 'rgba(255,240,200,.16)' : 'rgba(60,46,20,.14)';
    c.fillRect(x, z, 0.16, 0.16);
  }
  c.restore();
  yield;
  yield* beds(c, metre);
  borders(c, metre);
  yield;
  fountain(c, metre);
  rotunda(c, metre);
  for (const [east, south] of [[ARCHES.out, 0], [-ARCHES.out, 0], [0, ARCHES.out], [0, -ARCHES.out]]) {
    roseArch(c, metre, byFountain(east, south), east !== 0);
  }
  treesOf(c, metre, TREES.map(([east, south]) => byFountain(east, south)), 2.1, '#d79aac', TREES);
  yield;
  c.restore();
}

/** An arch over a walk, seen through: its roses thick on the uprights either side, and over the walk two bowed canes with the
 *  gravel between them. Whole across, it was a hedge shutting the way. */
function roseArch(c: Ctx, metre: Metre, [x, z]: readonly [number, number], alongZ: boolean): void {
  c.save();
  c.translate(x, z);
  if (alongZ) c.rotate(Math.PI / 2);
  const { half } = ARCHES;
  for (const side of [-0.3, 0.3]) {
    lined(c, [[-half, side], [half, side]], 0.16, 'rgba(24,40,16,.55)');
    lined(c, [[-half, side], [half, side]], 0.09, '#6f9a52');
  }
  for (const end of [-1, 1]) {
    standing(c, metre, circle(0.46, end * (half + 0.08), 0), '#4a7038', 2);
    for (const [left, top] of [[-0.18, -0.16], [0.2, 0.02], [-0.06, 0.2]]) disc(c, end * (half + 0.08) + left, top, 0.14, '#e79aa8');
  }
  c.restore();
}

/** The four beds, each in its low box edging, planted in drifts. */
function* beds(c: Ctx, metre: Metre): Generator<void> {
  for (const [k, line] of BEDS.entries()) {
    const shape = through(line.map(([east, south]) => byFountain(east, south))), rng = mulberry(70 + k);
    standing(c, metre, shape, '#3b2a1a', 0.5);
    c.save();
    c.clip(shape);
    const quarter = Math.atan2(line[0][1], line[0][0]);
    for (let n = 0; n < 620; n++) {
      const way = quarter + (rng() - 0.5) * 3, r = BED.from + 0.3 + rng() * (BED.to - BED.from - 0.6);
      const [x, z] = byFountain(Math.cos(way) * r, Math.sin(way) * r), row = Math.floor((r - BED.from) / 0.85);
      disc(c, x, z, 0.12 + rng() * 0.1, n % 4 === 0 ? '#5f8a44' : tone(FLOWERS[k][row % 2], 0.8 + rng() * 0.4));
    }
    c.restore();
    outlined(c, metre, shape, 0.34, INK.hedge);
    outlined(c, metre, shape, 0.14, tone(INK.hedge, 1.7));
    yield;
  }
}

/** Its hedge, clipped square, and the stone rail over the hills. */
function borders(c: Ctx, metre: Metre): void {
  const placed = (line: readonly Spot[]): Spot[] => line.map(([east, south]) => byFountain(east, south));
  const [hedge, rail] = [placed(HEDGE_LINE), placed(RAIL_LINE)];
  lined(c, hedge.map(([x, z]) => [x + 0.35, z + 0.4]), 1.3, 'rgba(0,0,0,.4)');
  lined(c, hedge, 1.35, tone(INK.hedge, 0.6));
  lined(c, hedge, 1.1, INK.hedge);
  lined(c, hedge.map(([x, z]) => [x - 0.14, z - 0.16]), 0.5, tone(INK.hedge, 1.45));
  lined(c, rail, 0.62, INK.edge);
  lined(c, rail, 0.48, INK.cream);
  rail.forEach(([x, z], k) => { if (k % 2 === 0) standing(c, metre, boxed(x - 0.34, z - 0.34, x + 0.34, z + 0.34), INK.cream, 0.8); });
}

function fountain(c: Ctx, metre: Metre): void {
  c.save();
  c.translate(GARDEN.x, GARDEN.z);
  const eight = (r: number): Path2D => through(Array.from({ length: 8 }, (_, k): Spot => [Math.cos(((k + 0.5) / 8) * TAU) * r, Math.sin(((k + 0.5) / 8) * TAU) * r]));
  standing(c, metre, eight(3.1), INK.cream, 0.8);
  c.fillStyle = dome(c, INK.water, 2.6, 0, 0, 1.35, 0.7);
  c.fill(eight(2.6));
  for (const r of [2.1, 1.7]) outlined(c, metre, circle(r), 0.06, 'rgba(235,248,255,.4)');
  standing(c, metre, circle(1.25), INK.cream, 0.8);
  disc(c, 0, 0, 1, tone(INK.water, 1.15));
  standing(c, metre, circle(0.45), INK.cream, 0.8);
  disc(c, 0, 0, 0.26, '#eef8ff');
  c.restore();
}

function rotunda(c: Ctx, metre: Metre): void {
  const [x, z] = byFountain(ROTUNDA.east, 0), r = ROTUNDA.r + 0.35;
  standing(c, metre, circle(r + 0.3, x, z), stonesOf(c, metre, INK.cream, 0.5), 0.6);
  standing(c, metre, circle(r, x, z), dome(c, '#6d90b4', r, x, z, 1.5, 0.6), 2.4);
  c.save();
  c.translate(x, z);
  for (let k = 0; k < 6; k++) lined(c, [[0, 0], [Math.cos((k / 6) * TAU) * r, Math.sin((k / 6) * TAU) * r]], 0.06, 'rgba(24,38,58,.45)');
  c.restore();
  disc(c, x, z, 0.24, '#e8c878');
}
