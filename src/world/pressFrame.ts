// Static parts in workbench coordinates. The moving screw and handle
// are built by applePress on the opposite side of the table.
import { Mesh, type Node } from '../engine/api/index.ts';
import { cylinder, torus } from '../engine/api/shapes/index.ts';
import { box, drum, type Mats } from './rooms';

/** Russet House's staved basket and the timber frame carrying the screw. */
export function pressFrame(table: Node, M: Pick<Mats, 'panel' | 'timber' | 'oak' | 'iron' | 'brass'>) {
  const top = 0.835;
  for (const side of [-1, 1]) {
    const x = 0.38 * side;
    box(table, 0.086, 1.17, 0.11, x, top, -0.08, M.timber);
    box(table, 0.112, 0.069, 0.25, x, top, -0.08, M.oak);
    box(table, 0.055, 0.285, 0.084, x - side * 0.094, 1.59, -0.08, M.panel).rotation.z = -side * 0.71;
    for (const y of [0.91, 1.894]) {
      box(table, 0.102, 0.063, 0.151, x, y - 0.031, -0.08, M.iron);
      drum(table, 0.022, 0.022, 0.014, x, y - 0.007, -0.001, M.brass, 6).rotation.x = Math.PI / 2;
    }
  }
  box(table, 1.04, 0.125, 0.14, 0, 1.84, -0.08, M.oak);
  drum(table, 0.081, 0.069, 0.043, 0, 1.797, -0.08, M.iron, 16);
  drum(table, 0.069, 0.076, 0.019, 0, 1.965, -0.08, M.brass, 16);
  drum(table, 0.269, 0.276, 0.041, 0, top, -0.08, M.oak, 36);
  for (let n = 0; n < 18; n++) {
    const a = n * Math.PI / 9, x = Math.sin(a), z = Math.cos(a);
    box(table, 0.089, 0.43, 0.035, 0.265 * x, top, 0.265 * z - 0.08, n % 3 ? M.panel : M.oak).rotation.y = a;
    if (n % 2 === 0) for (const y of [0.897, 1.197]) {
      const stud = new Mesh(cylinder(0.008, 0.01, 0.011, 6), M.brass);
      stud.position.set(0.298 * x, y, 0.298 * z - 0.08);
      stud.rotation.set(Math.PI / 2, a, 0, 'YXZ');
      table.add(stud);
    }
  }
  // Hollow hoops leave the centre free when the lid passes the upper band.
  for (const y of [0.897, 1.197]) {
    const hoop = new Mesh(torus(0.282, 0.012, 8, 36), M.iron);
    hoop.position.set(0, y, -0.08);
    hoop.rotation.x = Math.PI / 2;
    hoop.scale.z = 1.58;
    hoop.castShadow = hoop.receiveShadow = true;
    table.add(hoop);
  }
}
