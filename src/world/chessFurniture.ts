// The chairs and board are permanent room furniture. The black chair slides in its own frame
// so Hollis can take it by the rail exactly as he does at his desk.
import { LitMaterial, Node } from '../engine/api/index.ts';
import { ring, roundedBox } from '../engine/api/shapes/index.ts';
import { pbrMaterialMaps, wood as grain } from '../core/textures';
import { part } from './decorKit';
import { TABLES } from '../chess/villagers';
import { box, drum, keepApart, type Build } from './rooms';
import { chairSeat } from './seatKit';
import { standing } from './solids';
import { joinParts, seatWoods } from './stool';
import { buildChessTable, type CarvedSet } from './chessTable';

/** the knobs on a chair's back posts, but the shop's chairs', whose crest runs over them (m) */
const KNOBS = { across: 0.204, high: 0.045 };

type TableRoom = Pick<Build, 'g' | 'obstacles' | 'seats'> & {
  M: Pick<Build['M'], 'oak' | 'timber' | 'pewter' | 'brass'>;
};

export function gamesTable(b: TableRoom, room: keyof typeof TABLES): void {
  for (const _ of gamesTableSteps(b, room)) { /* small houses finish in one step */ }
}

export function* gamesTableSteps(b: TableRoom, room: keyof typeof TABLES, carved?: CarvedSet): Generator<void> {
  const { M, obstacles } = b;
  // Only the pedestal is rigid. The chairs slide and the board batches its own pieces.
  const g = room === 'home' ? new Node() : b.g;
  if (g !== b.g) b.g.add(g);
  const { x, z, yaw } = TABLES[room];
  const { frame, seat: wood } = seatWoods(M);
  const topWood = new LitMaterial({ ...pbrMaterialMaps(grain(), 3, 0.12),
    color: room === 'home' ? 0xbd6742 : room === 'merchant' ? 0xaa5931 : 0xa27655, roughness: 0.56 });
  const merchant = room === 'merchant';
  const velvet = new LitMaterial({ color: merchant ? 0x164884 : room === 'castleKeep' ? 0x223e65 : room === 'library' || room === 'home' ? 0x721f24 : 0x483026, roughness: 0.84 });
  const trim = room === 'library' ? M.pewter : M.brass;
  const foot = { x, z, r: 0.425, h: 0.76, aloft: room === 'home' ? false : undefined };
  obstacles.push(foot);
  // Turned column on three bracket feet, a fluted skirt and a double brass string round the top.
  const profile = [
    [0.018, 0.15], [0.054, 0.16], [0.07, 0.14], [0.082, 0.14], [0.15, 0.075],
    [0.17, 0.09], [0.184, 0.09], [0.22, 0.058], [0.38, 0.049], [0.44, 0.074],
    [0.49, 0.079], [0.54, 0.052], [0.555, 0.067], [0.57, 0.067], [0.64, 0.19],
    [0.65, 0.37], [0.665, 0.38], [0.714, 0.38], [0.72, 0.42], [0.732, 0.43],
    [0.739, 0.43], [0.753, 0.43], [0.76, 0.421],
  ];
  for (let i = 1; i < profile.length; i++) {
    const [bottom, r] = profile[i - 1], [top, radius] = profile[i];
    drum(g, radius, r, top - bottom, x, bottom, z, [3, 6, 13, 16, 20].includes(i) ? trim : i >= 21 ? topWood : frame, i > 14 ? 64 : 24);
  }
  yield;
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18, dx = Math.sin(a), dz = Math.cos(a);
    box(g, 0.032, 0.041, 0.012, x + dx * 0.38, 0.67, z + dz * 0.38, wood).rotation.y = a;
    if (i % 12) continue;
    box(g, 0.078, 0.058, 0.24, x + dx * 0.17, 0.037, z + dz * 0.17, frame).rotation.y = a;
    drum(g, 0.05, 0.038, 0.04, x + dx * 0.25, 0, z + dz * 0.25, trim);
  }
  // Fine concentric lines surround an uninterrupted wood surface.
  for (const radius of [0.379, 0.387]) {
    part(g, ring(radius - 0.001, radius + 0.001, 96).rotateX(-Math.PI / 2), trim, [x, 0.7612, z]);
  }
  if (g !== b.g) keepApart(g, true);
  function* chair(turn: number) {
    const base = new Node(), slide = new Node();
    base.position.set(x - 0.67 * Math.sin(turn), 0, z - 0.67 * Math.cos(turn));
    base.rotation.y = turn;
    b.g.add(base);
    base.add(slide);
    keepApart(base);
    slide.name = 'chess chair';
    // The uprights end at z=-.199. Keep the upholstery in front of them. Each
    // course has its own height, especially the brass welt on the shop chairs.
    const cushion = part(slide, roundedBox(0.464, 0.045, 0.406, 2, 0.014), velvet, [0, 0.4375, 0.01]);
    part(slide, roundedBox(0.49, 0.04, 0.42, 1, 0.006), wood, [0, 0.385, 0.01]);
    part(slide, roundedBox(0.482, 0.01, 0.414, 1, 0.003), merchant ? trim : frame, [0, 0.41, 0.01]);
    box(slide, 0.364, 0.104, 0.038, 0, 0.365, -0.218, frame);
    for (const s of [-1, 1]) {
      for (const far of [-0.222, 0.18]) {
        box(slide, 0.046, (far < 0 ? (merchant ? 0.96 : 1.11) : 0.365) - 0.027, 0.046, s * 0.204, 0.027, far, frame);
        part(slide, roundedBox(0.052, 0.027, 0.052, 1, 0.003), trim, [s * 0.204, 0.0135, far]);
      }
      box(slide, 0.034, 0.055, 0.36, s * 0.204, 0.31, -0.021, frame);
      box(slide, 0.028, 0.032, 0.36, s * 0.204, 0.135, -0.021, wood);
      box(slide, 0.366, 0.055, 0.038, 0, 0.31, s * 0.201 - 0.021, frame);
      if (!merchant) drum(slide, 0.012, 0.038, KNOBS.high, s * KNOBS.across, 1.136, -0.22, trim);
    }
    yield;
    if (merchant) {
      // A padded back with brass beading and a peaked crest, detailed on the aisle side too.
      box(slide, 0.366, 0.39, 0.04, 0, 0.56, -0.222, frame);
      for (const s of [-1, 1]) {
        const z = -0.222 + s * 0.026;
        box(slide, 0.36, 0.346, 0.014, 0, 0.584, z, trim);
        part(slide, roundedBox(0.342, 0.328, 0.026, 2, 0.011), velvet, [0, 0.757, z]);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
          const size = i || j ? 0.017 : 0.043;
          box(slide, size, size, 0.009, i * 0.109, 0.757 + j * 0.105 - size / 2, z + s * 0.015, trim).rotation.z = Math.PI / 4;
        }
        box(slide, 0.24, 0.057, 0.066, s * 0.12, 0.954, -0.222, wood).rotation.z = -s * 0.32;
        box(slide, 0.24, 0.008, 0.068, s * 0.12, 0.985, -0.222, trim).rotation.z = -s * 0.32;
      }
      box(slide, 0.079, 0.079, 0.073, 0, 0.978, -0.222, trim).rotation.z = Math.PI / 4;
      box(slide, 0.054, 0.054, 0.076, 0, 0.99, -0.222, velvet).rotation.z = Math.PI / 4;
    } else {
      for (let k = -2; k <= 2; k++) box(slide, 0.041, 0.61, 0.024, k * 0.073, 0.46, -0.223, wood);
      box(slide, 0.5, 0.095, 0.06, 0, 1.042, -0.22, frame);
      box(slide, 0.46, 0.009, 0.062, 0, 1.057, -0.22, trim);
      box(slide, 0.085, 0.085, 0.012, 0, 1.05, -0.188, trim).rotation.z = Math.PI / 4;
    }
    if (room === 'home') {
      // An open lozenge rail on the aisle side, a padded back facing the board.
      part(slide, roundedBox(.329, .292, .034, 1, .015), velvet, [0, .862, -.199]);
      for (const s of [-1, 1]) {
        box(slide, .322, .009, .01, 0, .857 + s * .125, -.18, trim);
        box(slide, .008, .246, .01, s * .154, .736, -.18, trim);
        box(slide, .007, .53, .008, s * .204, .49, -.245, trim);
        box(slide, .48, .009, .007, 0, .407, .211 * s + .01, trim);
        for (const k of [-1, 1]) {
          box(slide, .018, .184, .012, s * .062, .862 + k * .067 - .092, -.244, trim).rotation.z = s * k * .745;
        }
      }
      for (const z of [-.251, -.177]) box(slide, .05, .05, .009, 0, .837, z, trim).rotation.z = .785;
    }
    yield;
    joinParts(slide, [cushion], new Map());
    // (one circle round it as drawn: 26 cm round its base's middle left its back legs and its seat's corners 10 cm
    // out of it, `lab solids`)
    const [at] = standing(slide, b.g, obstacles, { one: true });
    at.aloft = foot.aloft;
    const seat = chairSeat(at, turn, -0.014, 0, [cushion], [{ root: slide }]);
    if (room === 'castleKeep') seat.floor = b.g.position.y;
    seat.entry = { x: at.x, z: at.z + (room === 'home' ? 0.91 : -0.77), slide, rail: merchant ? 0.96 : 1.137, knobs: merchant ? undefined : KNOBS };
    // The aisle under the stair fits a hero, but the path grid's extra clearance
    // cuts off the far chair. Approach it from the open end beside the board.
    if (room === 'home' && at.x > x) seat.entry.via = TABLES.home.stand;
    seat.circles.push(foot);
    b.seats.push(seat);
    return seat;
  }
  yield;
  const w = yield* chair(yaw + Math.PI);
  yield;
  const pair = { w, b: yield* chair(yaw) };
  const wings = room === 'home' ? [yield* chair(Math.PI), yield* chair(0)] : undefined;
  yield;
  buildChessTable(b.g, x, z, 0.76, Math.PI / 2 - yaw, pair, room, wings, carved);
}
