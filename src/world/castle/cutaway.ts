// What of the walls, the towers and the keep is left out as they come between the eye and him: each a convex outline up to its
// top (`Cut`, raising.ts), met by the sight lines to him and to either side of him. What he stands on stays, whatever's over
// him goes, and what's cut stays cut till it's well clear, so nothing blinks as he walks along it.
import type { Node, Vec3 } from '../../engine/api/index.ts';
import type { Cut } from './raising';

/** how far each side of him the sight is kept clear, more for what's cut already, and how high the lines to him end (m) */
const CLEAR = { shown: 1.1, cut: 1.7, high: 1.1 };
/** how far over his feet a part's top may be and he's on it, not under it (m) */
const STOOD_ON = 2.1;

/** A part's outline as its sides' planes: out along (nx, nz), its sides at `off`. */
interface Walls { cut: Cut; planes: Float64Array }

function planesOf({ outline }: Cut): Float64Array {
  const planes = new Float64Array(outline.length * 3);
  const [middleX, middleZ] = [0, 1].map((axis) => outline.reduce((sum, spot) => sum + spot[axis], 0) / outline.length);
  outline.forEach(([ax, az], k) => {
    const [bx, bz] = outline[(k + 1) % outline.length];
    let [nx, nz] = [bz - az, ax - bx];
    const long = Math.hypot(nx, nz) || 1;
    [nx, nz] = [nx / long, nz / long];
    if ((middleX - ax) * nx + (middleZ - az) * nz > 0) [nx, nz] = [-nx, -nz];
    planes.set([nx, nz, ax * nx + az * nz], k * 3);
  });
  return planes;
}

/** Whether (x, z) is inside `planes`, let out by `past`. */
function inside(planes: Float64Array, x: number, z: number, past: number): boolean {
  for (let k = 0; k < planes.length; k += 3) if (x * planes[k] + z * planes[k + 1] > planes[k + 2] + past) return false;
  return true;
}

/** Whether the line from (x, y, z) to the eye goes through what's inside `planes` under `top`. */
function crosses(planes: Float64Array, top: number, x: number, y: number, z: number, eye: Vec3): boolean {
  let [near, far] = [0, 1];
  const [dx, dy, dz] = [eye.x - x, eye.y - y, eye.z - z];
  for (let k = 0; k < planes.length; k += 3) {
    const from = x * planes[k] + z * planes[k + 1] - planes[k + 2], by = dx * planes[k] + dz * planes[k + 1];
    if (by === 0) { if (from > 0) return false; } else if (by > 0) far = Math.min(far, -from / by);
    else near = Math.max(near, -from / by);
  }
  // (under its top)
  if (dy > 0) far = Math.min(far, (top - y) / dy);
  else if (y > top) near = Math.max(near, (top - y) / dy);
  return far > near + 0.004;
}

/** The parts of the castle left out for him. */
export class CutAway {
  private readonly walls: readonly Walls[];

  constructor(cuts: readonly Cut[]) { this.walls = cuts.map((cut) => ({ cut, planes: planesOf(cut) })); }

  /** From where the eye is and where he stands: whether any came or went. */
  look(eye: Vec3, him: Vec3): boolean {
    const [dx, dz] = [eye.x - him.x, eye.z - him.z];
    const long = Math.hypot(dx, dz) || 1;
    let changed = false;
    for (const { cut, planes } of this.walls) {
      const shown = cut.node.visible;
      let hides = !!cut.on && !cut.on.visible;
      if (!hides && !(cut.top - him.y < STOOD_ON && inside(planes, him.x, him.z, 0.6))) {
        const wide = shown ? CLEAR.shown : CLEAR.cut;
        for (const side of [0, -1, 1]) {
          hides ||= crosses(planes, cut.top, him.x - (dz / long) * side * wide, him.y + (side ? 0.5 : CLEAR.high), him.z + (dx / long) * side * wide, eye);
        }
      }
      if (hides === shown) {
        cut.node.visible = !hides;
        changed = true;
      }
    }
    return changed;
  }

  /** All of it back, but for `open`. */
  whole(open: readonly Node[] = []): boolean {
    let changed = false;
    for (const { cut } of this.walls) {
      const shown = !open.includes(cut.node);
      changed ||= cut.node.visible !== shown;
      cut.node.visible = shown;
    }
    return changed;
  }

  /** Whether what stands at a spot, `y` up, stands on a part that's left out now. */
  gone(x: number, y: number, z: number): boolean {
    return this.walls.some(({ cut, planes }) => !cut.node.visible && cut.top > y - 1 && inside(planes, x, z, 0.1));
  }

  /** the names of what's left out now */
  now(): string[] { return this.walls.filter(({ cut }) => !cut.node.visible).map(({ cut }) => cut.name); }
}
