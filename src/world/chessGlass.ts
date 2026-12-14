// Hollis's lampwork. Profiles in mm, measured before the set's common scale.
import { Node, Vec3, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { part, turned } from './decorKit';
import type { Kind } from '../chess/rules';

export function glassPiece(at: Node, kind: Kind, clear: Material, stain: Material): void {
  const turn = (mat: Material, profile: number[][]) =>
    part(at, turned(profile.map(([r, h]) => [r / 1000, h / 1000]), 24), mat);
  const bead = (mat: Material, y: number, r: number, height = r, z = 0) =>
    part(at, shapes.sphere(r / 1000, r < 3 ? 10 : 18, r < 3 ? 6 : 12).scale(1, height / r, 1), mat, [0, y / 1000, z / 1000]);
  const thread = (mat: Material, y: number, radius: number, thick: number) =>
    part(at, shapes.torus(radius / 1000, thick / 1000, 6, 28), mat, [0, y / 1000, 0], [Math.PI / 2, 0, 0]);
  const h = { p: 32, r: 33, n: 37, b: 45, q: 51, k: 56 }[kind];
  turn(clear, [[0, 0], [13, 0], [14, 0.7], [14, 2.3], [13, 3], [0, 3]]);
  turn(stain, [[0, 3], [11, 3], [12, 4], [11, 5.4], [9, 6.5], [5, 7], [4, 8], [7, 9], [7.5, 10], [6, 11], [0, 11]]);
  thread(stain, 1.6, 13.8, 0.48);
  thread(clear, 6.3, 9.4, 0.65);
  const stem = [[0, 11], [3, 11], [5.6, 12], [7.3, 14], [8, 17], [7.8, 20], [6.5, 23],
    [4.8, 26], [3.4, 30], [3, 33], [4, 35], [0, 35]];
  turn(clear, stem.map(([r, y]) => [r, 11 + (y - 11) * (h - 11) / 24]));
  // Two coloured canes fused to the surface of the stem. A twist buried
  // inside the glass almost disappears on the shorter pawns and rooks.
  for (const side of [-1, 1]) {
    const points = stem.slice(1, -1).map(([r, y]) => {
      const a = (y - 11) * Math.PI / 18, radius = side * (r - 0.08) / 1000;
      return new Vec3(radius * Math.sin(a), (11 + (y - 11) * (h - 11) / 24) / 1000, radius * Math.cos(a));
    });
    part(at, shapes.tube(new shapes.CatmullRom3(points), 22, 0.00069, 6), stain);
  }
  bead(clear, h, 6.3, 2.7);
  // A second thread of coloured glass at the collar reads from overhead.
  turn(stain, [[4, h - 2], [6.5, h - 1.6], [6.9, h - 0.7], [6.4, h], [4, h]]);
  if (kind === 'p') {
    bead(clear, h + 8, 7.5);
    bead(stain, h + 2, 4, 1.1);
    bead(stain, h + 8, 4.4, 5.1);
    thread(stain, h + 4.3, 6.35, 0.62);
  } else if (kind === 'n') {
    // A swan on a glass knop, its long S neck drawn up from the breast.
    bead(clear, h + 5, 7, 6);
    bead(stain, h + 12, 9, 6).scale.z = 1.45;
    const path = [[0, 12], [8, 15], [10, 22], [6, 30], [8, 36], [12, 36]];
    part(at, shapes.tube(new shapes.CatmullRom3(path.map(([z, y]) => new Vec3(0, (h + y) / 1000, z / 1000))),
      22, 0.0024, 10), clear);
    bead(stain, h + 36, 3.6, 3.4, 12);
    thread(stain, h + 5, 6.9, 0.63);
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
    // Flared gallery around a recessed well, with a clear lip catching
    // light in the notches between the six rounded battlements.
    turn(clear, [[0, h], [7, h], [10.5, h + 2], [11, h + 3], [9, h + 5], [8.8, h + 13],
      [11.7, h + 15], [12.5, h + 17], [12, h + 19], [8, h + 19], [7.2, h + 18], [7.2, h + 15], [0, h + 15]]);
    thread(stain, h + 3, 10.6, 0.82);
    thread(stain, h + 14, 10.4, 0.85);
    thread(stain, h + 17, 12.3, 0.72);
    bead(stain, h + 15, 7.6, 1.25);
    thread(clear, h + 16, 5.2, 0.66);
    const block = shapes.roundedBox(0.0067, 0.0069, 0.0046, 1, 0.00092);
    // Bend each battlement around the gallery, bevels included. Match the
    // indexed glass meshes so the whole tower batches with its stem.
    const pos = block.getAttribute('position');
    for (let j = 0; j < pos.count; j++) {
      const a = pos.getX(j) / 0.0099, r = 0.0099 + pos.getZ(j);
      pos.setXYZ(j, r * Math.sin(a), pos.getY(j), r * Math.cos(a) - 0.0099);
    }
    block.setIndex(Array.from({ length: pos.count }, (_, j) => j));
    block.computeVertexNormals();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, x = Math.sin(a), z = Math.cos(a);
      part(at, block, stain, [0.0099 * x, (h + 21.5) / 1000, 0.0099 * z], [0, a, 0]);
      // Domed clear cabochons over each tall, pointed window.
      bead(clear, h + 21.5, 1.23, 1.48, 12.1 * z).position.x = 0.0121 * x;
      const pane = turn(stain, [[0, h + 5], [1.65, h + 5], [1.65, h + 10], [1.3, h + 11], [0, h + 12.8]]);
      pane.position.set(0.00845 * x, 0, 0.00845 * z);
    }
  } else {
    bead(clear, h + 5, 10, 4);
    thread(stain, h + 4, 9.6, 0.62);
    if (kind === 'k') {
      turn(stain, [[0, h + 7], [6, h + 7], [9, h + 10], [9.5, h + 14], [8.5, h + 17],
        [5, h + 21], [3, h + 22], [2, h + 26], [0, h + 26]]);
      thread(clear, h + 12, 9.4, 1);
      thread(clear, h + 22, 3.7, 0.96);
      bead(stain, h + 30, 2.1, 7.8);
      bead(stain, h + 31, 2).scale.x = 4.1;
      for (const s of [-1, 1]) {
        bead(clear, h + 31, 2.7, 2.7, s * 1.1);
        bead(stain, h + 31, 2, 2.55).position.x = s * 0.0073;
      }
      bead(stain, h + 36, 2.56, 2.1);
    } else if (kind === 'q') {
      turn(stain, [[0, h + 7], [6, h + 7], [9, h + 11], [10, h + 14], [8, h + 15], [0, h + 14]]);
      bead(clear, h + 16, 7.7, 9.6);
      bead(stain, h + 26, 3.5);
      thread(clear, h + 12, 9.4, 0.8);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, x = Math.sin(a), z = Math.cos(a);
        const point = turn(stain, [[0, 0], [2.6, 0], [2.2, 3], [0.8, 8.8], [0, 9]]);
        point.position.set(0.008 * x, (h + 13) / 1000, 0.008 * z);
        point.rotation.set(0.31, a, 0, 'YXZ');
        bead(clear, h + 21.6, 1.65, 1.65, 10.7 * z).position.x = 0.0107 * x;
      }
    } else {
      turn(stain, [[0, h + 7], [5, h + 8], [7.5, h + 11], [7.9, h + 14], [7.2, h + 17],
        [5.5, h + 20], [2, h + 25], [0, h + 26]]);
      thread(clear, h + 14, 7.85, 1.05).rotation.set(Math.PI / 2, 0, 0.62, 'ZXY');
      bead(clear, h + 26.6, 3.25);
      bead(stain, h + 26.6, 2.25);
    }
  }
}
