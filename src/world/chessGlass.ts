// Hollis's lampwork. Profiles in mm, measured before the set's common scale.
import { Node, Vec3, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { part, turned } from './decorKit';
import type { Kind } from '../chess/rules';

export function glassPiece(at: Node, kind: Kind, clear: Material, stain: Material): void {
  const turn = (mat: Material, profile: number[][]) =>
    part(at, turned(profile.map(([r, h]) => [r / 1000, h / 1000]), 24), mat);
  const bead = (mat: Material, y: number, r: number, height = r, z = 0) =>
    part(at, shapes.sphere(r / 1000, 18, 12).scale(1, height / r, 1), mat, [0, y / 1000, z / 1000]);
  const h = { p: 32, r: 39, n: 37, b: 45, q: 51, k: 56 }[kind];
  turn(clear, [[0, 0], [13, 0], [14, 0.7], [14, 2.3], [13, 3], [0, 3]]);
  turn(stain, [[0, 3], [11, 3], [12, 4], [11, 5.4], [9, 6.5], [5, 7], [4, 8], [7, 9], [7.5, 10], [6, 11], [0, 11]]);
  const stem = [[0, 11], [3, 11], [5.6, 12], [7.3, 14], [8, 17], [7.8, 20], [6.5, 23],
    [4.8, 26], [3.4, 30], [3, 33], [4, 35], [0, 35]];
  turn(clear, stem.map(([r, y]) => [r, 11 + (y - 11) * (h - 11) / 24]));
  bead(clear, h, 6.3, 2.7);
  // A second thread of coloured glass at the collar reads from overhead.
  turn(stain, [[4, h - 2], [6.5, h - 1.6], [6.9, h - 0.7], [6.4, h], [4, h]]);
  if (kind === 'p') {
    bead(clear, h + 8, 7.5);
    bead(stain, h + 2, 4, 1.1);
    bead(stain, h + 8, 3.7);
  } else if (kind === 'n') {
    // A swan on a glass knop, its long S neck drawn up from the breast.
    bead(clear, h + 5, 7, 6);
    bead(stain, h + 12, 9, 6).scale.z = 1.45;
    const path = [[0, 12], [8, 15], [10, 22], [6, 30], [8, 36], [12, 36]];
    part(at, shapes.tube(new shapes.CatmullRom3(path.map(([z, y]) => new Vec3(0, (h + y) / 1000, z / 1000))),
      22, 0.0024, 10), clear);
    bead(stain, h + 36, 3.6, 3.4, 12);
    bead(clear, h + 35, 1.6, 1.2, 16.5).scale.z = 2.1;
    for (const s of [-1, 1]) {
      bead(clear, h + 36.9, 0.9, 0.9, 13.4).position.x = s * 0.003;
      const wing = bead(clear, h + 15, 3.5, 5.4, -3);
      wing.position.x = s * 0.006;
      wing.scale.z = 3.4;
      wing.rotation.x = 0.38;
      // Trails of coloured glass combed through the raised wing.
      for (let i = 0; i < 3; i++) {
        const plume = bead(stain, h + 13.5 + 2.4 * i, 1.25, 1.15, -5 - i);
        plume.position.x = s * (0.0089 - i * 0.00045);
        plume.scale.z = 7;
        plume.rotation.x = 0.25 + 0.17 * i;
      }
    }
  } else if (kind === 'r') {
    turn(clear, [[0, h], [7, h], [9, h + 2], [11, h + 10], [10, h + 13], [8, h + 14], [0, h + 14]]);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      part(at, shapes.box(0.007, 0.005, 0.005), stain,
        [0.007 * Math.sin(a), (h + 15) / 1000, 0.007 * Math.cos(a)], [0, a, 0]);
    }
  } else {
    bead(clear, h + 5, 10, 4);
    turn(stain, [[0, h + 7], [5, h + 8], [7, h + 11], [7, h + 14], [4, h + 20], [2, h + 26], [0, h + 27]]);
    bead(stain, h + 27, 3.4);
    if (kind === 'k') {
      bead(stain, h + 31, 2.4, 7);
      bead(stain, h + 32, 2.3).scale.x = 3.6;
    } else if (kind === 'q') {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        bead(stain, h + 12, 2, 5, 8 * Math.cos(a)).position.x = 0.008 * Math.sin(a);
      }
    }
  }
}
