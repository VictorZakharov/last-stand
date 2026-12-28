// The cellars' roof (data/castleCellars.ts): a groined vault over each bay, two tunnels crossed, on ribs that spring from
// columns and from corbels in the walls. A tunnel's arch is half an ellipse, so bays of any width come to one crown, and
// each side of a bay is open to its full height in its middle, where the doorways are.
import { BAYS, COLUMNS, VAULTS } from '../../data/castleCellars';
import { INSIDE } from '../../data/castleKeep';
import { ARCHES, ARCHWAY, signsOf } from '../../data/castleStairs';
import { Geometry, Node, Vec2, Vec3, type LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { Laid } from './eased';
import { framed } from './joinery';
import { add, type Yard } from './kit';
import type { CastleMats } from './mats';
import { stood } from './place';
import { hidesNobody } from './roomed';
import { archLine, carvedRose, corbel, moulded, type Profile } from './stonework';
import { drumStones, put, TEXEL } from './wallwork';

/** facets of a tunnel's arch across a bay */
const ROUND = 14;
/** a rib across the vault's groins and one between two bays: how far off its arch's line, how far to a side (m) */
const GROIN: Profile = [[0.03, -0.09], [-0.05, -0.09], [-0.075, -0.05], [-0.13, -0.04], [-0.13, 0.04], [-0.075, 0.05], [-0.05, 0.09], [0.03, 0.09]];
const BETWEEN: Profile = [[0.03, -0.19], [-0.07, -0.19], [-0.07, -0.13], [-0.14, -0.1], [-0.14, 0.1], [-0.07, 0.13], [-0.07, 0.19], [0.03, 0.19]];
const COLUMN = { r: 0.31, base: 0.3, capital: 0.4 };

// The square corners at the two stairs are open passages. Spring the
// three ribs off the head of the diagonal arch instead of suspending a
// corbel in its middle. The opposite ends still meet their own brackets.
const stairs = ARCHES.cellars.map(({ corner }) => signsOf(corner));
function springAt(x: number, z: number): number {
  return stairs.some(({ sx, sz }) => Math.hypot(x - sx * INSIDE.x, z - sz * INSIDE.z) < 0.001)
    ? ARCHWAY.spring + ARCHWAY.half + 0.12 : VAULTS.spring;
}

/** the tunnel's height and its way in, at `turn` round its arch (0 to π) over a half width */
function tunnel(turn: number, half: number, spring: number): { t: number; y: number; across: number; down: number } {
  const rise = VAULTS.crown - spring;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [nx, ny] = [cos / half, sin / rise];
  const long = Math.hypot(nx, ny);
  return { t: cos, y: spring + sin * rise, across: -nx / long, down: -ny / long };
}

/** A bay's four webs, seen from under: each lies along its own tunnel from the groins out to its side of the bay. */
function webs(west: number, east: number, north: number, south: number): Geometry {
  const laid = new Laid();
  const middle = [(west + east) / 2, (north + south) / 2], halves = [(east - west) / 2, (south - north) / 2];
  for (const along of [0, 1]) for (const side of [-1, 1]) {
    const across = 1 - along;
    let before: [number, number] | null = null, run = 0, lastY = 0;
    const end = (sign: number) => springAt(middle[0] + (along ? sign : side) * halves[0], middle[1] + (along ? side : sign) * halves[1]);
    const start = end(1), finish = end(-1);
    for (let k = 0; k <= ROUND; k++) {
      const { t, y, across: outward, down } = tunnel((Math.PI * k) / ROUND, halves[across], k < ROUND / 2 ? start : finish);
      const way = along ? new Vec3(outward, down, 0) : new Vec3(0, down, outward);
      const at = (reach: number): Vec3 => {
        const spot = [0, 0];
        spot[along] = middle[along] + side * reach * halves[along];
        spot[across] = middle[across] + t * halves[across];
        return new Vec3(spot[0], y, spot[1]);
      };
      if (k) run += Math.hypot((t - Math.cos((Math.PI * (k - 1)) / ROUND)) * halves[across], y - lastY);
      lastY = y;
      const corners = [Math.abs(t), 1].map((reach) => laid.corner(at(reach), way, reach * halves[along] * TEXEL * 1.6, run * TEXEL * 1.6)) as [number, number];
      if (before) laid.quad(before[0], before[1], corners[1], corners[0], way);
      before = corners;
    }
  }
  return laid.geometry();
}

/** A rib along an arch `half` wide, its middle at (x, z), turned `turn`. */
function rib(node: Node, mats: CastleMats, half: number, profile: Profile, x: number, z: number, turn: number, wide = 1): void {
  const cut = profile.map(([off, side]) => [off, side * wide] as const);
  const end = (sign: number) => {
    const spring = springAt(x + sign * half * Math.cos(turn), z - sign * half * Math.sin(turn));
    return archLine(half, spring, VAULTS.crown - spring);
  };
  const start = end(-1), finish = end(1);
  add(framed(node, x, 0, z, turn), moulded(t => t < 0.5 ? start(t) : finish(t), cut, 16), mats.trim);
}

/** The vaults over every room, and the corbels they spring from in the walls. */
export function stoneVaults(ceiling: Node, mats: CastleMats, stone: LitMaterial): void {
  const isColumn = (x: number, z: number): boolean => COLUMNS.some(([cx, cz]) => cx === x && cz === z);
  // The square corner lies 19 cm behind the jamb. Seat the rib ends
  // on a stone bonded into the back of the arch, above its crown.
  for (const { sx, sz } of stairs) {
    const seat = framed(ceiling, sx * INSIDE.x, 0, sz * INSIDE.z, Math.atan2(-sx, -sz));
    put(seat, shapes.box(0.68, 0.24, 0.6), mats.trim, 0, ARCHWAY.spring + ARCHWAY.half + 0.13, 0.015);
  }
  for (const { x: xs, z: zs } of Object.values(BAYS)) {
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const [west, east, north, south] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
      const [x, z, halfX, halfZ] = [(west + east) / 2, (north + south) / 2, (east - west) / 2, (south - north) / 2];
      add(ceiling, webs(west, east, north, south), stone).castShadow = false;
      for (const side of [-1, 1]) rib(ceiling, mats, Math.hypot(halfX, halfZ), GROIN, x, z, side * Math.atan2(halfZ, halfX));
      // (a rose where they cross, looking down)
      const boss = framed(ceiling, x, VAULTS.crown - 0.13, z);
      boss.rotation.x = Math.PI / 2;
      carvedRose(boss, mats, 0.2, 0, 0);
      // (along the bay's north and west sides, and the room's last ones: every other one of a line a hair broader, as their feet
      // run into each other in one plane, and one against a wall narrower, or it's in the wall with the next room's)
      const broad = (nth: number, wall: boolean): number => (nth % 2 ? 1.025 : 1) * (wall ? 0.74 : 1);
      rib(ceiling, mats, halfX, BETWEEN, x, north, 0, broad(i, !j));
      rib(ceiling, mats, halfZ, BETWEEN, west, z, Math.PI / 2, broad(j, !i));
      if (j + 2 === zs.length) rib(ceiling, mats, halfX, BETWEEN, x, south, 0, broad(i, true));
      if (i + 2 === xs.length) rib(ceiling, mats, halfZ, BETWEEN, east, z, Math.PI / 2, broad(j, true));
    }
    for (const x of xs) for (const z of zs) if (!isColumn(x, z) && springAt(x, z) === VAULTS.spring) {
      corbel(framed(ceiling, x, 0, z), mats, 0, VAULTS.spring + 0.04, 0.24, 0.46);
    }
  }
}

/** A column: its foot moulded, its shaft of drums, a bell for a capital. */
function column(node: Node, mats: CastleMats): void {
  const { r, base, capital } = COLUMN;
  const lathe = (outline: readonly (readonly [number, number])[]): Geometry => shapes.lathe(outline.map(([out, y]) => new Vec2(out, y)), 20);
  add(node, lathe([[r + 0.17, 0], [r + 0.17, 0.1], [r + 0.12, 0.13], [r + 0.13, 0.17], [r + 0.11, 0.21], [r + 0.05, 0.23], [r + 0.03, base - 0.02], [r - 0.01, base]]), mats.trim);
  const high = VAULTS.spring - base - capital;
  put(node, drumStones(r, r, high, 20, true), mats.trim, 0, base + high / 2, 0);
  const foot = VAULTS.spring - capital;
  add(node, lathe([[r - 0.01, foot], [r + 0.035, foot + 0.02], [r + 0.035, foot + 0.055], [r + 0.005, foot + 0.075], [r + 0.02, foot + 0.16], [r + 0.09, foot + 0.26],
    [r + 0.17, foot + 0.3], [r + 0.17, foot + 0.37], [r + 0.14, foot + capital], [0, foot + capital]]), mats.trim);
}

/** The columns stood on the floor. */
export function vaultColumns(yard: Yard): void {
  for (const [x, z] of COLUMNS) stood(yard, 'a column', x, z, 0, (node) => {
    column(node, yard.mats);
    hidesNobody(node);
  }, { one: true });
}
