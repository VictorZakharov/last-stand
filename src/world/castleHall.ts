// The keep's hall as the castle's room shows it (world/castleKeep.ts lays its stones): its ceiling of timber, what
// its sky lights (the light cache's bake, engine/skylight.ts: the hall dark but for its door and windows, the
// courtyard's corners and the keep's foot shaded by what stands round them, the sunlit flags lighting the walls
// round them) and whether the hero's in it, for what's over it to be left out from above.
import { Color, LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { CASTLE } from '../data/houses/castle';
import type { Skylight } from '../engine/skylight';
import { HALL, HALL_HALF } from './castleKeep';
import { vaultAt, vaultWebs } from './castleVault';
import { KINDS, type Core, type Placed } from './castleLayout';

/** the vault's webs' colour: limewash gone a little grey */
const LIMEWASH = 0xe8e6e0;
/** what the sky's bake covers (m: the keep and the courtyard round it, up past the hall's ceiling) and its cells */
const SKY = { half: 15, low: -0.6, high: 12, cell: 0.25 };
/** the ground's colours as the bake has them, what each sends on: the meadow's grass and the bare earth at the keep's
 *  foot, as the ground's look (castleGround.ts) draws them on the mean (a grass at 0.4 of the drawn's, and no earth,
 *  sent the windows' light on dark and green) and how far out from the keep's face the earth reaches (m) */
const MEADOW = [0.19, 0.24, 0.08];
const EARTH = { colour: [0.22, 0.19, 0.14], out: 1.7 };
/** how far the eye opens in the dark in the castle: the hall, lit by its door and windows, read near the shade
 *  outdoors, as a photograph of a vaulted hall does */
const EYE = { most: 32, goal: 0.5 };

/** The vault's webs between its ribs (castleVault.ts), limewashed plaster. */
export function hallVault(): Mesh {
  const webs = new Mesh(vaultWebs(), new LitMaterial({ color: LIMEWASH, roughness: 0.95 }));
  webs.name = 'castle vault';
  webs.castShadow = true;
  webs.receiveShadow = true;
  return webs;
}

/** What the castle's sky lights: its stones in the volume (their kinds' boxes, turned and tinted as placed), its
 *  cores, the hall's ceiling and the meadow, in `stone`'s colour (the stones' own, before each one's tint). */
export function castleSky(stones: readonly Placed[], cores: readonly Core[], stone: Color): Skylight {
  const boxes: number[] = [];
  const within = (x: number, y: number, z: number, reach: number): boolean =>
    Math.abs(x) < SKY.half + reach && Math.abs(z) < SKY.half + reach && y < SKY.high + reach;
  const add = (x: number, y: number, z: number, hx: number, hy: number, hz: number, turn: number,
    rgb: readonly number[]): void => {
    if (within(x, y, z, Math.max(hx, hy, hz))) boxes.push(x, y, z, hx, hy, hz, turn, rgb[0], rgb[1], rgb[2]);
  };
  for (const placed of stones) {
    const kind = KINDS[placed.kind], [long, high, deep] = kind.size;
    const shade = placed.shade;
    const tint = [stone.r * shade * (1 + placed.warm), stone.g * shade, stone.b * shade * (1 - placed.warm)];
    if (kind.drum) {
      // (a column's drum, its depth its radius: as four squares turned round its axis)
      const r = deep * 0.9;
      for (let k = 0; k < 4; k++) add(placed.x, placed.y, placed.z, r, high / 2, r, k * Math.PI / 8, tint);
    } else if (placed.tilt) {
      // (an arch's stone tilted along its curve, as the box it stands in level, no deeper than its middle's)
      const c = Math.abs(Math.cos(placed.tilt)), s = Math.abs(Math.sin(placed.tilt));
      add(placed.x, placed.y, placed.z, long / 2 * c, high / 2 * c + long / 4 * s, deep / 2, placed.turn, tint);
    } else add(placed.x, placed.y, placed.z, long / 2, high / 2, deep / 2, placed.turn, tint);
  }
  const mortar = [stone.r * 0.9, stone.g * 0.9, stone.b * 0.9];
  for (const core of cores) {
    if ('box' in core) {
      const [x, y, z, w, h, d] = core.box;
      add(x, y, z, w / 2, h / 2, d / 2, 0, mortar);
    } else {
      // (a tower's core as four squares turned round it)
      const [x, y, z, r, h] = core.cylinder;
      for (let k = 0; k < 4; k++) add(x, y, z, r * 0.94, h / 2, r * 0.94, k * Math.PI / 8, mortar);
    }
  }
  // (over the vault's webs, filled up to the keep's solid over the hall: columns of its height in each cell, each
  // over the web's highest there and a little more, so no cell the web is lit in counts as solid)
  const lime = new Color(LIMEWASH), cells = 64, side = HALL_HALF * 2 / cells;
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
    const x = -HALL_HALF + (i + 0.5) * side, z = -HALL_HALF + (j + 0.5) * side;
    const low = SKY.cell * 0.5 + Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dz]) =>
      vaultAt(x + dx * side / 2, z + dz * side / 2)));
    if (low >= HALL.high) continue;
    add(x, (low + HALL.high) / 2, z, side / 2, (HALL.high - low) / 2, side / 2, 0, [lime.r, lime.g, lime.b]);
  }
  add(0, -0.5, 0, SKY.half + 1, 0.5, SKY.half + 1, 0, MEADOW);
  const foot = CASTLE.keep.half + EARTH.out;
  add(0, -0.5, 0, foot, 0.5, foot, 0, EARTH.colour);
  return {
    low: [-SKY.half, SKY.low, -SKY.half], high: [SKY.half, SKY.high, SKY.half], cell: SKY.cell,
    boxes: new Float32Array(boxes), eye: EYE,
  };
}

const local = new Vec3();
/** Whether `at` (the world's) stands in the hall or its doorway, in `room`'s frame. */
export function inHall(room: Node, at: Vec3): boolean {
  room.worldToLocal(local.copy(at));
  return Math.abs(local.x) < HALL_HALF + 0.2 && local.z < HALL_HALF + 0.2 && local.z > -CASTLE.keep.half - 0.6
    && local.y < HALL.high;
}
