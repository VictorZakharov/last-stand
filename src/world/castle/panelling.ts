// The keep's walls as its joiners left them: oak panelling to a man's waist, each panel carved, with a carved rail and a
// cap over it; and the plate the joists stand on, carved under its cornice. Each stretch is one mesh of a few triangles a
// panel, its carving off the one sheet (core/carving.ts).
import { Node, Vec3 } from '../../engine/api/index.ts';
import { CARVED, RUNNING, type Carved } from '../../core/carving';
import { Laid, moulding, type Patch } from './eased';
import { fine, patchOf, PLAIN, SECTIONS } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** the panelling (m): how high it is in all, under the lowest an inner wall's cut from above (keep.ts `LEFT`), its skirting,
 *  its panels' foot and head, its carved rail's head; how far its frame and its panels stand off the wall; a stile's width,
 *  and about how far apart two are */
export const WAINSCOT = { high: 0.98, foot: 0.13, low: 0.15, head: 0.79, rail: 0.92, off: 0.036, sunk: 0.014, stile: 0.07, pitch: 0.41 };
/** the plate under a ceiling's joists (m): how high it is and how far out */
export const PLATE = { high: 0.25, frieze: 0.13, off: 0.05 };

const OUT = new Vec3(0, 0, 1), UP = new Vec3(0, 1, 0), DOWN = new Vec3(0, -1, 0), LEFT = new Vec3(-1, 0, 0), RIGHT = new Vec3(1, 0, 0);

/** Faces gathered for one stretch of wall, its face at z = 0 and the room to +z. */
class Stretch {
  readonly laid = new Laid();

  /** a face to the room from (x0, y0) to (x1, y1), `off` the wall */
  front(x0: number, y0: number, x1: number, y1: number, off: number, { u0, v0, u1, v1 }: Patch): void {
    const { laid } = this;
    laid.quad(laid.corner(new Vec3(x0, y0, off), OUT, u0, v0), laid.corner(new Vec3(x1, y0, off), OUT, u1, v0),
      laid.corner(new Vec3(x1, y1, off), OUT, u1, v1), laid.corner(new Vec3(x0, y1, off), OUT, u0, v1), OUT);
  }

  /** a face to one side at x, from y0 to y1, between two depths */
  beside(x: number, y0: number, y1: number, back: number, off: number, way: Vec3): void {
    const { laid } = this;
    const { u0, v0, u1, v1 } = PLAIN;
    laid.quad(laid.corner(new Vec3(x, y0, back), way, u0, v0), laid.corner(new Vec3(x, y0, off), way, u1, v0),
      laid.corner(new Vec3(x, y1, off), way, u1, v1), laid.corner(new Vec3(x, y1, back), way, u0, v1), way);
  }

  /** a face up or down at y, from x0 to x1, between two depths */
  level(y: number, x0: number, x1: number, back: number, off: number, way: Vec3): void {
    const { laid } = this;
    const { u0, v0, u1, v1 } = PLAIN;
    laid.quad(laid.corner(new Vec3(x0, y, back), way, u0, v0), laid.corner(new Vec3(x1, y, back), way, u1, v0),
      laid.corner(new Vec3(x1, y, off), way, u1, v1), laid.corner(new Vec3(x0, y, off), way, u0, v1), way);
  }

  /** a running carving from x0 to x1, as many whole repeats of it as fit */
  running(name: Carved, x0: number, x1: number, y0: number, y1: number, off: number): void {
    const [, , wide, tall] = CARVED[name];
    const most = RUNNING[name] ?? 1;
    const repeats = Math.max(1, Math.round(((x1 - x0) / (y1 - y0)) * (tall / wide) * most));
    for (let done = 0; done < repeats; done += most) {
      const shown = Math.min(most, repeats - done);
      const from = x0 + ((x1 - x0) * done) / repeats;
      this.front(from, y0, from + ((x1 - x0) * shown) / repeats, y1, off, patchOf(name, 0, shown / most));
    }
  }
}

/** A stretch of panelling on a wall's face (z = 0, the room to +z) from `from` to `to`, standing on y0. */
export function wainscot(node: Node, mats: CastleMats, from: number, to: number, y0: number, panel: Carved, rail: Carved = 'vine'): void {
  const long = to - from;
  if (long < WAINSCOT.pitch * 0.7) return;
  const { low, head, off, sunk, stile } = WAINSCOT;
  const count = Math.max(1, Math.round((long - stile) / WAINSCOT.pitch));
  const pitch = (long - stile) / count;
  const cut = new Stretch();
  for (let k = 0; k <= count; k++) {
    const x = from + k * pitch;
    cut.front(x, low, x + stile, head, off, PLAIN);
    if (k > 0) cut.beside(x, low, head, sunk, off, LEFT);
    else cut.beside(x, 0, WAINSCOT.rail, 0, off, LEFT);
    if (k < count) cut.beside(x + stile, low, head, sunk, off, RIGHT);
    else cut.beside(x + stile, 0, WAINSCOT.rail, 0, off, RIGHT);
    if (k < count) cut.front(x + stile, low, x + pitch, head, sunk, patchOf(panel));
  }
  // (the carved rail over the panels, its underside, and the ledge at their feet)
  cut.running(rail, from, to, head, WAINSCOT.rail, off);
  cut.level(head, from, to, sunk, off, DOWN);
  cut.level(low, from, to, sunk, off, UP);
  add(node, cut.laid.geometry(), mats.carved, 0, y0, 0).castShadow = false;
  const middle = (from + to) / 2;
  fine(add(node, moulding(long - 0.03, off, SECTIONS.foot, 0.024, low), mats.timber, middle, y0, off / 2));
  fine(add(node, moulding(long - 0.04, off, SECTIONS.rail, 0.03, WAINSCOT.high - WAINSCOT.rail), mats.timber, middle, y0 + WAINSCOT.rail, off / 2));
  const cap = new Stretch();
  cap.level(WAINSCOT.high, from, to, 0, off + 0.014, UP);
  fine(add(node, cap.laid.geometry(), mats.carved, 0, y0, 0));
}

/** The plate along a wall's head from `from` to `to`, its top at y: a carved frieze and a cornice over it. */
export function wallPlate(node: Node, mats: CastleMats, from: number, to: number, y: number, name: Carved = 'palmette'): void {
  const { high, frieze, off } = PLATE;
  const foot = y - high;
  const cut = new Stretch();
  cut.running(name, from, to, foot + 0.03, foot + 0.03 + frieze, off);
  cut.front(from, foot, to, foot + 0.03, off, PLAIN);
  cut.level(foot, from, to, 0, off, DOWN);
  add(node, cut.laid.geometry(), mats.carved).castShadow = false;
  fine(add(node, moulding(to - from, off, SECTIONS.cornice, 0.09, high - frieze - 0.03), mats.timber, (from + to) / 2, foot + 0.03 + frieze, off / 2));
}
