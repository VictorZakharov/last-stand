// Where the sheep and the cows past the palisade graze (`grazer` in land.ts puts each down with what stands round it):
// each flock, the ground it has to itself and how that lies, for the life it leads there (game/farFlock.ts). What stands
// on that ground is read off the stones, walls, fences and trees as they're laid, so none walks through a wall built
// after this was written.
import { Mat4, type Node, Vec3 } from '../../engine/api/index.ts';
import { VISTA_TREES, VISTAS, inVista } from '../../data/vistas';
import { TOWERS } from '../../data/watchtowers';
import { inRiver } from '../villageLand';
import { insidePalisade } from '../villagePlan';

/** One put down to graze: where, which way it looks, and which of its kind's coats it has (0..1). */
export interface PutDown { x: number; z: number; turn: number; big: boolean; coat: number }
type Lies = (x: number, z: number) => number;
/** What a view laid (pile.ts): who grazes in it, its solids' corners, where it stands and how its ground lies. */
interface Laid { herd: readonly PutDown[]; at: readonly number[]; solids: readonly (readonly [number, number])[]; frame: Mat4; lies?: Lies }
export interface Pasture {
  kind: 'cow' | 'sheep';
  each: { x: number; z: number; facing: number; coat: number }[];
  /** whether (x, z) is its ground, and clear */
  open: (x: number, z: number) => boolean;
  /** how high the ground is there (m) */
  lies: Lies;
}

const laid: Laid[] = [];
/** What's been laid at `node`, told to the flocks that graze by it. */
export function laysDown(node: Node, herd: readonly PutDown[], at: readonly number[], solids: readonly (readonly [number, number])[], lies?: Lies): void {
  const frame = new Mat4();
  for (let on: Node | null = node; on; on = on.parent) { on.updateMatrix(); frame.premultiply(on.matrix); }
  laid.push({ herd, at, solids, frame, lies });
}

/** how far from where one of them was put down its flock's ground goes (m), how fine the ground is read (m), how wide of
 *  what stands there they keep (m: a sheep, a cow), and how high over the ground a thing is that's over their heads */
const ROAM = 7, CELL = 0.5, WIDE = { sheep: 0.75, cow: 1.25 }, OVER = 1.9, LINKED = 9;

let made: Pasture[] = [];
/** The flocks out there, their ground read once all of it's laid. */
export function readPastures(): void {
  made = [];
  const p = new Vec3(), beasts = laid.flatMap(({ herd, frame, lies }) => {
    const back = frame.clone().invert(), e = frame.elements, turned = Math.atan2(e[8], e[10]), ground: Lies = (x, z) => { if (!lies) return 0; p.set(x, 0, z).applyMatrix4(back); return lies(p.x, p.z); };
    return herd.map(({ x, z, turn, big, coat }) => { p.set(x, 0, z).applyMatrix4(frame); return { x: p.x, z: p.z, facing: turn + turned, coat, big, ground }; });
  });
  // (those near each other are one flock)
  const flocks: (typeof beasts)[] = [];
  for (const one of beasts) {
    const near = flocks.filter((flock) => flock.some((other) => other.big === one.big && Math.hypot(other.x - one.x, other.z - one.z) < LINKED));
    for (const flock of near) flocks.splice(flocks.indexOf(flock), 1);
    flocks.push([...near.flat(), one]);
  }
  for (const flock of flocks) {
    const kind = flock[0].big ? 'cow' : 'sheep', wide = WIDE[kind], { ground } = flock[0], out = ROAM + wide + 1;
    const x0 = Math.min(...flock.map(({ x }) => x)) - out, x1 = Math.max(...flock.map(({ x }) => x)) + out, z0 = Math.min(...flock.map(({ z }) => z)) - out, z1 = Math.max(...flock.map(({ z }) => z)) + out;
    const across = Math.ceil((x1 - x0) / CELL), deep = Math.ceil((z1 - z0) / CELL), taken = new Uint8Array(across * deep), pad = Math.ceil(wide / CELL);
    const takes = (x: number, z: number): void => {
      const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
      for (let a = -pad; a <= pad; a++) for (let b = -pad; b <= pad; b++) if (Math.hypot(a, b) * CELL <= wide && i + a >= 0 && j + b >= 0 && i + a < across && j + b < deep) taken[(j + b) * across + i + a] = 1;
    };
    const A = new Vec3(), B = new Vec3(), C = new Vec3(), corner = new Vec3();
    for (const { at, solids, frame } of laid) for (const [from, to] of solids) {
      // (one corner told of the rest: what's put down whole is a few metres across)
      corner.set(at[from], at[from + 1], at[from + 2]).applyMatrix4(frame);
      if (corner.x < x0 - 12 || corner.x > x1 + 12 || corner.z < z0 - 12 || corner.z > z1 + 12) continue;
      for (let k = from; k + 8 < to; k += 9) {
        A.set(at[k], at[k + 1], at[k + 2]).applyMatrix4(frame);
        B.set(at[k + 3], at[k + 4], at[k + 5]).applyMatrix4(frame);
        C.set(at[k + 6], at[k + 7], at[k + 8]).applyMatrix4(frame);
        if (Math.max(A.x, B.x, C.x) < x0 || Math.min(A.x, B.x, C.x) > x1 || Math.max(A.z, B.z, C.z) < z0 || Math.min(A.z, B.z, C.z) > z1) continue;
        const n = Math.min(40, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / CELL));
        for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) {
          const a = u / n, b = w / n, c = 1 - a - b, x = A.x * a + B.x * b + C.x * c, y = A.y * a + B.y * b + C.y * c, z = A.z * a + B.z * b + C.z * c, high = y - ground(x, z);
          if (high > 0.18 && high < OVER) takes(x, z);
        }
      }
    }
    for (const tower of TOWERS) for (const [tx, tz] of VISTA_TREES[VISTAS[tower.id].what]) { const [x, z] = inVista(tower, [tx, tz]); if (x > x0 && x < x1 && z > z0 && z < z1) { takes(x, z); takes(x + 0.5, z); takes(x - 0.5, z); takes(x, z + 0.5); takes(x, z - 0.5); } }
    const open = (x: number, z: number): boolean => {
      const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
      return i >= 0 && j >= 0 && i < across && j < deep && !taken[j * across + i] && !inRiver(x, z, wide + 0.3) && !insidePalisade(x, z, -2) && flock.some((one) => Math.hypot(one.x - x, one.z - z) < ROAM)
        // (nor up a bank too steep to graze on)
        && Math.hypot(ground(x + 0.4, z) - ground(x - 0.4, z), ground(x, z + 0.4) - ground(x, z - 0.4)) / 0.8 < 0.3;
    };
    made.push({ kind, open, lies: ground, each: flock.map(({ x, z, facing, coat }) => ({ x, z, facing, coat })) });
  }
  laid.length = 0;
}
export const pastures = (): readonly Pasture[] => made;
