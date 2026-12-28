// What of the walls, the towers and the keep is seen through as they come between the eye and him: each a convex outline up to
// its top (`Cut`, raising.ts), met by the sight lines to him and to either side of him. What he stands on stays whole, whatever's
// over him thins, and what's thin stays so till it's well clear, so nothing blinks as he walks along it. A part is thinned to a
// ghost of its nearest face, as the village's houses are, never taken away: cut to its foot, the keep was a paved floor in a
// field, a lean-to a bare patch and a turret's stair hung in the air (from the owner: "this roof should be thinned according to
// our village rules, but it just disappears", "we need better indication that its a keep").
import type { Material, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import { cutFadesHeld, fadeTwin, Fading } from '../../core/cutFade';
import { openRoundHim, opensRoundHim } from './openedRound';
import type { Cut } from './raising';

/** How much of a part is left as it's seen through, if it doesn't say (`Cut.left`; the village's houses leave about a third). The
 *  slates of the keep's roof, all there is of it, say more: at a third they read as gone. */
const LEFT = 0.3;
/** and of what's gone with something opened round him, which thins it with itself (`openedRound.ts`): all but whole, so it's
 *  still drawn as a ghost */
const WITH_IT = 0.999;

/** how far each side of him the sight is kept clear, more for what's cut already, and how high the lines to him end (m) */
const CLEAR = { shown: 1.1, cut: 1.7, high: 1.1 };
/** how far over his feet a part's top may be and he's on it, not under it (m) */
const STOOD_ON = 2.1;

/** How long a part is in the way before it thins, and out of it before it comes back (s): the wall by a turret was in the way for
 *  a step or two of his climb, and blinked. (The sight's kept clear a metre either side of him, which he takes as long to cross.) */
const HOLD = { before: 0.12, after: 0.6 };

/** Something of the castle's that thins, and comes back: its own meshes while it's whole, blended ones over the way there. */
class Thinned {
  /** it's seen through now, or on its way to be */
  out = false;
  /** it's in the way now, and for how long it's been otherwise than it's shown (s) */
  private inWay = false;
  private waited = 0;
  private fade: Fading | null = null;

  /** it went with what it stands on, not by itself */
  withIt = false;

  /** `opens`: round him, not alike all over, and what stands on it with it: 'itself', or 'with' it. */
  constructor(readonly node: Node, private left = LEFT, readonly opens: 'itself' | 'with' | null = null) {}

  /** How much of it is left while it's seen through. */
  leave(left: number): void {
    if (left === this.left) return;
    this.left = left;
    if (this.out) this.fade?.want(left);
    this.show();
  }
  get leaves(): number { return this.left; }

  private show(): void {
    this.fade?.show();
    if (this.fade && this.opens === 'itself') openRoundHim((1 - this.fade.shown) / (1 - this.left));
  }

  /** Its blended meshes made, once its own are merged; their root. */
  prepare(): Node {
    const twin = fadeTwin(this.node);
    twin.visible = false;
    if (this.opens) opensRoundHim(twin);
    // (the boards under slates: in the gaps of a ghost they're orange bars. Of what opens round him the walls and slates alone are left:
    //  its pale courses, sills and window frames lay over the yard as kerbs)
    twin.traverse((node) => {
      const told = ((node as Mesh).material as Material | undefined)?.userData;
      if (told && (told.under || (this.opens && !told.bulk))) node.visible = false;
    });
    this.fade = new Fading([this.node], twin);
    this.fade.thinnedElsewhere = this.opens === 'itself';
    this.turn(this.out);
    return twin;
  }

  /** Thinned or brought back once it's been `out` of its present state for a while (`HOLD`). */
  ask(out: boolean): boolean {
    this.inWay = out;
    if (out === this.out) this.waited = 0;
    else if (cutFadesHeld() || this.waited >= (out ? HOLD.before : HOLD.after)) return this.turn(out);
    return false;
  }

  turn(out: boolean): boolean {
    const changed = out !== this.out;
    this.out = this.inWay = out;
    this.waited = 0;
    this.fade?.want(out ? this.left : 1);
    this.show();
    return changed;
  }

  ease(dt: number): void {
    if (this.inWay !== this.out) this.waited += dt;
    this.fade?.step(dt);
    this.show();
  }
}

/** A part's outline as its sides' planes: out along (nx, nz), its sides at `off`; and what it stands on. */
interface Walls { cut: Cut; planes: Float64Array; part: Thinned; on: Thinned | null }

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

/** The parts of the castle seen through for him. */
export class CutAway {
  private readonly walls: readonly Walls[];
  private readonly parts: Thinned[];
  private ready = false;

  /** `cuts`: by where he stands; `others`: by what's asked of them (`thin`). */
  constructor(cuts: readonly Cut[], others: readonly Node[] = []) {
    const of = new Map(others.map((node) => [node, new Thinned(node)]));
    const opened = new Set(cuts.filter(({ opens }) => opens).map(({ node }) => node));
    for (const { node, left, on, goes } of cuts) {
      of.set(node, new Thinned(node, left, opened.has(node) ? 'itself' : on && opened.has(on) && !goes ? 'with' : null));
    }
    this.parts = [...of.values()];
    this.walls = cuts.map((cut) => ({ cut, planes: planesOf(cut), part: of.get(cut.node)!, on: cut.on ? of.get(cut.on) ?? null : null }));
  }

  /** Every part's blended meshes made, once the place is merged, each handed to `made`. */
  *prepare(made: (twin: Node, meshes: Mesh[]) => void = () => {}): Generator<void> {
    if (this.ready) return;
    this.ready = true;
    for (const part of this.parts) {
      const twin = part.prepare(), meshes: Mesh[] = [];
      twin.traverse((node) => { if ((node as Mesh).isMesh) meshes.push(node as Mesh); });
      made(twin, meshes);
      yield;
    }
  }

  ease(dt: number): void { for (const part of this.parts) part.ease(dt); }

  /** From where the eye is and where he stands: whether any thinned or came back. */
  look(eye: Vec3, him: Vec3): boolean {
    const [dx, dz] = [eye.x - him.x, eye.z - him.z];
    const long = Math.hypot(dx, dz) || 1;
    let changed = false;
    for (const { cut, planes, part, on } of this.walls) {
      let hides = !!on?.out;
      if (hides) part.withIt = true;
      if (!hides && !(cut.top - him.y < STOOD_ON && inside(planes, him.x, him.z, 0.6))) {
        const wide = part.out ? CLEAR.cut : CLEAR.shown;
        for (const side of [0, -1, 1]) {
          hides ||= crosses(planes, cut.top, him.x - (dz / long) * side * wide, him.y + (side ? 0.5 : CLEAR.high), him.z + (dx / long) * side * wide, eye);
        }
        if (hides) part.withIt = false;
      }
      // (gone with what it stands on, it's as faint as that, till it's whole again)
      const own = cut.left ?? LEFT;
      part.leave(!part.withIt ? own : cut.goes ? 0 : part.opens ? WITH_IT : Math.min(on!.leaves, own));
      changed = part.ask(hides) || changed;
    }
    return changed;
  }

  /** All of it back, but for `open`. */
  whole(open: readonly Node[] = []): boolean {
    let changed = false;
    for (const { cut, part } of this.walls) changed = part.turn(open.includes(cut.node)) || changed;
    return changed;
  }

  /** `node`, one of the `others`, seen through or whole. */
  thin(node: Node, out: boolean): void { this.parts.find((part) => part.node === node)?.turn(out); }

  /** the names of what's seen through now */
  now(): string[] { return this.walls.filter(({ part }) => part.out).map(({ cut }) => cut.name); }
}
