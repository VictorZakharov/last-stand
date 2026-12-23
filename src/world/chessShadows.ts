// What the chess pieces shade (world/chessTable.ts, world/fourTray.ts). The room's lamps bake no moving thing's shadow,
// so the set has its own, one draw for the lot: a dark ring close round each foot, and one long soft shadow a lamp,
// laid away from the lamps that light the board most (the tavern's candle by the a-file and its chandelier overhead),
// as long as the piece is tall and the lamp is low. One round smudge under each before, the same way for all, left
// every piece standing on the board like a sticker.
import { CanvasTexture, Geometry, floats, type Node, PointLight, UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import { canvasOf, ctx2d } from '../core/textures';

/** A lamp by the board, in the board's own frame (m), and its strength. */
export interface Lamp { x: number; y: number; z: number; power: number }
/** A piece stood at (x, y, z) in the board's frame: how far out its foot is, how tall it is, and how far from its
 *  middle a shadow may run toward (dx, dz) before it leaves what it's cast on (m) */
export interface Stood { x: number; y: number; z: number; r: number; h: number; room: (dx: number, dz: number) => number }

/** how many lamps cast a shadow, and the light a lamp must have on the board, as a share of the brightest's */
const LAMPS = 2, DIMMEST = 0.2;
/** what the rest of the room adds to these lamps' light on the board, as a share of the brightest one's */
const REST = 0.45;
/** the atlas: a row for the ring round a foot, then a row a strength of the lamps' shadows; and their darkest */
const ROWS = 4, CELL = 64, DARK = [0.26, 0.44, 0.62] as const;
/** how far over what it lies on a shadow is (m), how wide it is to its foot, and the ring's own width */
const OVER = 0.00028, WIDE = 1.35, RING = 1.62;
/** a shadow is never drawn longer than this (m), nor for a lamp lower over the board than that times the piece */
const LONGEST = 0.16, LOWEST = 1.25;

const smooth = (from: number, to: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

let shade: UnlitMaterial | undefined;
/** The shadows' material: one small picture, painted once. */
export function shadeMaterial(): UnlitMaterial {
  if (shade) return shade;
  const canvas = canvasOf(CELL * 2, CELL * ROWS), ctx = ctx2d(canvas);
  const image = ctx.createImageData(CELL * 2, CELL * ROWS);
  for (let py = 0; py < CELL * ROWS; py++) for (let px = 0; px < CELL * 2; px++) {
    const row = Math.floor(py / CELL), across = ((py % CELL) + 0.5) / CELL * 2 - 1, along = (px + 0.5) / (CELL * 2);
    let dark: number;
    if (!row) {
      // (the foot covers its middle: 1 / RING of the way out)
      const out = Math.hypot(across, along * 2 - 1);
      dark = 0.78 * (1 - smooth(0.5, 1, out)) ** 1.6;
    } else {
      // a foot, a narrower stem and a head, blurring as they run out from what casts them
      const blur = 0.1 + 0.42 * along, half = 0.72 - 0.26 * smooth(0.05, 0.4, along) + 0.1 * smooth(0.5, 0.85, along);
      dark = DARK[row - 1] * (1 - smooth(half - blur, half + blur * 0.8, Math.abs(across))) * (1 - smooth(0.35, 1, along));
    }
    const at = (py * CELL * 2 + px) * 4;
    image.data[at] = 14;
    image.data[at + 1] = 6;
    image.data[at + 2] = 3;
    image.data[at + 3] = Math.round(255 * dark);
  }
  ctx.putImageData(image, 0, 0);
  return (shade = new UnlitMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }));
}

/** The lamps that light `board` most, of those in its room: the brightest first. */
export function lampsBy(board: Node): Lamp[] {
  let room = board;
  while (room.parent?.parent) room = room.parent;
  room.updateWorldMatrix(true, true);
  const at = new Vec3(), found: Lamp[] = [];
  room.traverse((one) => {
    if (!(one instanceof PointLight) || !one.intensity) return;
    board.worldToLocal(one.getWorldPosition(at));
    if (at.y < 0.1 || (one.distance && at.length() > one.distance)) return;
    const { r, g, b } = one.color;
    found.push({ x: at.x, y: at.y, z: at.z, power: one.intensity * (r * 0.21 + g * 0.72 + b * 0.07) });
  });
  found.sort((a, b) => lightOf(b, 0, 0) - lightOf(a, 0, 0));
  return found.slice(0, LAMPS).filter((lamp) => lightOf(lamp, 0, 0) > lightOf(found[0], 0, 0) * DIMMEST);
}
/** `lamp`'s light on the board at (x, z) */
function lightOf(lamp: Lamp, x: number, z: number): number {
  const far = (lamp.x - x) ** 2 + lamp.y ** 2 + (lamp.z - z) ** 2;
  return (lamp.power / (far + 0.05)) * (lamp.y / Math.sqrt(far));
}

/** how many corners the shadows of a set of `count` pieces have at the most */
export const shadowCorners = (count: number): number => count * (LAMPS + 1) * 4;

/** Each of `pieces`' shadows written from corner 0 by `corner` (its place in the board's frame and its uv), four a
 *  shadow; how many were. */
export function layShadows(pieces: Iterable<Stood>, lamps: readonly Lamp[],
  corner: (i: number, x: number, y: number, z: number, u: number, v: number) => void): number {
  let n = 0;
  const lay = (row: number, y: number, points: readonly (readonly [number, number])[], end: number): void => {
    const top = 1 - (row + 0.02) / ROWS, foot = 1 - (row + 0.98) / ROWS;
    const uv = [[0.004, top], [end, top], [end, foot], [0.004, foot]] as const;
    points.forEach(([x, z], i) => corner(n++, x, y + OVER, z, uv[i][0], uv[i][1]));
  };
  for (const { x, y, z, r, h, room } of pieces) {
    const ring = r * RING;
    if (r <= 0) continue;
    lay(0, y, [[x - ring, z - ring], [x + ring, z - ring], [x + ring, z + ring], [x - ring, z + ring]], 0.996);
    const lights = lamps.map((lamp) => lightOf(lamp, x, z));
    const whole = lights.reduce((sum, light) => sum + light, 0) + Math.max(0, ...lights) * REST;
    lamps.forEach((lamp, k) => {
      let dx = x - lamp.x, dz = z - lamp.z;
      const off = Math.hypot(dx, dz) || 1, high = Math.max(lamp.y - y, h * LOWEST);
      dx /= off;
      dz /= off;
      const all = r + Math.min(LONGEST, (h * off) / (high - h * 0.8)), long = Math.min(all, room(dx, dz));
      if (long <= r) return;
      const row = 1 + Math.min(DARK.length - 1, Math.floor((lights[k] / whole) * 5)), w = r * WIDE;
      lay(row, y, [[x + dz * w, z - dx * w], [x + dx * long + dz * w, z + dz * long - dx * w],
        [x + dx * long - dz * w, z + dz * long + dx * w], [x - dz * w, z + dx * w]], 0.996 * long / all);
    });
  }
  return n;
}

/** The shadows of `pieces` as a mesh's geometry (for a set that stands). */
export function shadowGeometry(pieces: readonly Stood[], lamps: readonly Lamp[]): Geometry {
  const pos: number[] = [], uvs: number[] = [], normal: number[] = [], index: number[] = [];
  layShadows(pieces, lamps, (_i, x, y, z, u, v) => {
    pos.push(x, y, z);
    normal.push(0, 1, 0);
    uvs.push(u, v);
  });
  for (let i = 0; i < pos.length / 3; i += 4) index.push(i, i + 2, i + 1, i, i + 3, i + 2);
  const geo = new Geometry();
  geo.setAttribute('position', floats(pos, 3));
  geo.setAttribute('normal', floats(normal, 3));
  geo.setAttribute('uv', floats(uvs, 2));
  geo.setIndex(index);
  return geo;
}
