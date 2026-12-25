import { Geometry, LitMaterial, Mesh, Node, Outline, mergeGeometries } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { ARENA } from '../data/balance';

/** The same casting on each stone of a dais. Its raised rim and luminous strokes
 *  share the stone's destructible group, even when the camera fades it. */
export function standingSigil(kind: 'crypt' | 'desert' | 'forest', light: LitMaterial) {
  const tree = kind === 'forest', sun = kind === 'desert';
  const metal = seeThrough(new LitMaterial({ color: 0xbb955e, metalness: 0.59, roughness: 0.43 }), 'prop');
  const face = seeThrough(new LitMaterial({ color: tree ? 0x29423b : sun ? 0x5a3420 : 0x363442, roughness: 0.68 }), 'prop');
  function plaque(w: number, h: number, depth: number) {
    const shape = new Outline();
    shape.moveTo(0, h);
    shape.lineTo(w, h - 0.31); shape.lineTo(w, 0.24); shape.lineTo(w + 0.045, 0);
    shape.lineTo(w, -0.24); shape.lineTo(w, 0.31 - h); shape.lineTo(0, -h);
    shape.lineTo(-w, 0.31 - h); shape.lineTo(-w, -0.24); shape.lineTo(-w - 0.045, 0);
    shape.lineTo(-w, 0.24); shape.lineTo(-w, h - 0.31);
    return shapes.extrude(shape, { depth, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 1 });
  }
  const back = plaque(0.236, 1.07, tree ? 0.26 : 0.1);
  back.translate(0, 0, tree ? -0.26 : -0.1);
  const field = plaque(0.196, 0.968, 0.024);
  const strokes: Geometry[] = [];
  function line(x: number, y: number, u: number, v: number) {
    strokes.push(shapes.box(Math.hypot(x - u, y - v) + 0.019, 0.038, 0.016)
      .rotateZ(Math.atan2(v - y, u - x)).translate((x + u) / 2, (y + v) / 2, 0.044));
  }
  for (const side of [-1, 1]) {
    const x = side * 0.144;
    if (tree) {
      line(0, 0.14, x, 0.37); line(x, 0.37, 0, 0.68);
      line(0, -0.14, x, 0.1); line(0, -0.39, x, -0.59);
    } else if (sun) {
      // (a sun's lozenge over its rays falling)
      line(0, 0.62, x, 0.42); line(x, 0.42, 0, 0.22);
      line(x, 0.1, x, -0.3); line(x, -0.44, x, -0.56);
    } else {
      line(0, 0.36, x, 0); line(x, 0, 0, -0.36);
      line(0, 0.47, x, 0.62); line(0, -0.47, x, -0.62);
    }
  }
  if (tree) line(0, -0.72, 0, 0.36);
  else if (sun) { line(0, 0.1, 0, -0.72); line(0, 0.46, 0, 0.38); line(0, 0.7, 0, 0.8); }
  else { line(0, 0.36, 0, 0.76); line(0, -0.36, 0, -0.76); line(0, -0.105, 0, 0.105); }
  const rune = mergeGeometries(strokes);
  return (parent: Node, x: number, z: number, yaw: number) => {
    const mount = new Node();
    mount.position.set(x, ARENA.daisHeight + 2.14, z);
    mount.rotation.y = yaw;
    mount.translateZ(tree ? 0.55 : sun ? 0.39 : 0.485);
    mount.rotateX(tree ? -0.06 : -0.037);
    mount.add(new Mesh(back, metal), new Mesh(field, face), new Mesh(rune, light));
    parent.add(mount);
  };
}
