// A climbing ladder as its data has it (entities/climbPose.ts `Ladder`): poles a little out of true, rungs let into
// them, each rung where a climber's hands and feet meet it. Drawn from `from` to `to` along it, so a ladder through a
// hatch is drawn in each of the two scenes it passes.
import { Mesh, Node, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { RUNG } from '../data/ladders';
import type { Ladder } from '../entities/climbPose';

export function ladder(into: Node, l: Ladder, M: { pole: Material; rung: Material; iron: Material }, from: number, to: number): Node {
  const g = new Node();
  g.name = 'ladder';
  g.position.set(l.x, l.y, l.z);
  // (its own frame: +y up the rails, +z the way its climber faces)
  g.rotation.order = 'YXZ';
  g.rotation.set(l.lean, l.facing, 0);
  into.add(g);
  const put = (geo: ConstructorParameters<typeof Mesh>[0], mat: Material, x: number, y: number, z: number): Mesh => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const long = to - from;
  for (const side of [-1, 1]) {
    put(shapes.cylinder(0.034, 0.04, long, 10), M.pole, side * l.rail, from + long / 2, 0.012);
    for (let at = from + 0.18; at < to; at += 1.65) {
      put(shapes.cylinder(0.044, 0.044, 0.07, 12), M.iron, side * l.rail, at, 0.012);
    }
  }
  for (let at = l.first; at < Math.min(to, l.top - 0.1); at += l.rung) {
    if (at < from) continue;
    const rung = put(shapes.cylinder(RUNG, RUNG, l.rail * 2 + 0.05, 10), M.rung, 0, at, 0);
    rung.rotation.z = Math.PI / 2;
    // (each pinned through its pole)
    for (const side of [-1, 1]) put(shapes.sphere(0.011, 6, 5), M.iron, side * l.rail, at, -0.028);
  }
  return g;
}
