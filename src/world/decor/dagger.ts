// The Ornate Dagger (data/decor.ts): a dagger shown as a cutler shows one, its flat to the room on a velvet board
// leaning back on a walnut base, its blade's lower edge resting on two brass pegs out of the board: a broad polished
// blade with a raised midrib to its point, a gilt guard swept into curls, a grip bound in leather and gold wire, a gold
// pommel set with a garnet. (Laid flat across two forked rests, its 4 mm blade read from above as a stick across a box.)
import { Node, Outline, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the base (m), and the board on it: its size, how far back of the base's middle its foot stands, its lean (rad) */
const BASE = { w: 0.27, h: 0.02, d: 0.08 };
const BOARD = { w: 0.25, h: 0.115, thick: 0.01, back: 0.016, lean: 0.44 };
/** the velvet on the board's face, and the dagger's middle line in the board's frame (up its face, out from it) */
const VELVET = 0.003;
const AXIS = { up: 0.046, out: VELVET + 0.0085 };
/** the blade: where it starts and ends along the dagger (x), its half width at the guard and near the point, its
 *  thickness; the grip's radius */
const BLADE = { from: -0.03, to: 0.135, half: 0.016, halfNear: 0.012, near: 0.1, thick: 0.005 };
const GRIP = 0.0085;
/** how far the blade's bevelled edge stands past its outline (m) */
const BEVEL = 0.002;
/** where the pegs stand along the board (x): each under the blade's lower edge */
const PEGS = [0.005, 0.085];

/** The blade's half width at `x` along it (its edges straight to near the point, then in to it). */
function halfAt(x: number): number {
  const t = (x - BLADE.from) / (BLADE.near - BLADE.from);
  return BLADE.half + (BLADE.halfNear - BLADE.half) * Math.min(1, Math.max(0, t));
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, BASE.w, BASE.h, BASE.d, [0, 0, 0], F.walnut);
  slab(g, BASE.w + 0.006, 0.004, BASE.d + 0.006, [0, 0, 0], F.brass);
  // (the board's frame: its foot on the base, x along it, y up its face, z out of it toward the room)
  const board = new Node();
  board.position.set(0, BASE.h, -BOARD.back);
  board.rotation.x = -BOARD.lean;
  g.add(board);
  part(board, shapes.box(BOARD.w, BOARD.h, BOARD.thick), F.walnut, [0, BOARD.h / 2, -BOARD.thick / 2]);
  part(board, shapes.box(BOARD.w - 0.012, BOARD.h - 0.012, VELVET), F.velvetGreen,
    [0, BOARD.h / 2, VELVET / 2]);
  // (the pegs, each up to the blade's lower edge there)
  for (const x of PEGS) {
    const top = AXIS.up - halfAt(x) - BEVEL;
    part(board, shapes.cylinder(0.003, 0.003, 0.016, 8).rotateX(Math.PI / 2), F.brass,
      [x, top - 0.003, VELVET + 0.008]);
  }
  // (the dagger along x, its flat to the room, its grip toward -x)
  const dagger = new Node();
  dagger.position.set(0, AXIS.up, AXIS.out);
  board.add(dagger);
  const shape = new Outline();
  shape.moveTo(BLADE.from, -BLADE.half);
  shape.lineTo(BLADE.near, -BLADE.halfNear);
  shape.lineTo(BLADE.to, 0);
  shape.lineTo(BLADE.near, BLADE.halfNear);
  shape.lineTo(BLADE.from, BLADE.half);
  shape.lineTo(BLADE.from, -BLADE.half);
  const blade = shapes.extrude(shape, { depth: BLADE.thick, bevelEnabled: true, bevelSize: BEVEL,
    bevelThickness: 0.0015, bevelSegments: 1 }).translate(0, 0, -BLADE.thick / 2);
  part(dagger, blade, F.steel);
  // (the midrib: a ridge down the blade's face to near its point)
  const rib = shapes.cylinder(0.0022, 0.0012, BLADE.near - BLADE.from, 6).rotateZ(Math.PI / 2);
  part(dagger, rib, F.steel, [(BLADE.near + BLADE.from) / 2, 0, BLADE.thick / 2 + 0.0008]);
  // (the guard across the blade's foot, its quillons swept toward the point and curled)
  part(dagger, shapes.box(0.009, 0.058, 0.012), F.gold, [BLADE.from - 0.004, 0, 0]);
  for (const side of [-1, 1]) {
    part(dagger, shapes.torus(0.007, 0.0026, 6, 14, Math.PI * 1.4), F.gold, [BLADE.from + 0.002, side * 0.032, 0],
      [0, 0, side > 0 ? -0.6 : Math.PI + 0.6]);
  }
  setStone(dagger, 0.0045, new Vec3(BLADE.from - 0.004, 0, 0.006), new Vec3(0, 0, 1), F.ruby, F.gold);
  // (the grip bound in leather, gold wire round it, a collar at each end; the pommel)
  const gripFrom = BLADE.from - 0.008, gripTo = gripFrom - 0.068;
  part(dagger, shapes.cylinder(GRIP, GRIP * 0.92, gripFrom - gripTo, 12).rotateZ(Math.PI / 2), F.leather,
    [(gripFrom + gripTo) / 2, 0, 0]);
  for (let k = 0; k < 7; k++) {
    part(dagger, shapes.torus(GRIP + 0.0004, 0.0009, 4, 14).rotateY(Math.PI / 2), F.gold,
      [gripTo + 0.006 + k * 0.009, 0, 0]);
  }
  for (const x of [gripFrom, gripTo]) {
    part(dagger, shapes.cylinder(GRIP + 0.0015, GRIP + 0.0015, 0.005, 12).rotateZ(Math.PI / 2), F.gold, [x, 0, 0]);
  }
  part(dagger, shapes.sphere(0.0115, 16, 12), F.gold, [gripTo - 0.01, 0, 0]);
  setStone(dagger, 0.0055, new Vec3(gripTo - 0.01, 0, 0.0105), new Vec3(0, 0, 1), F.garnet, F.gold);
}
