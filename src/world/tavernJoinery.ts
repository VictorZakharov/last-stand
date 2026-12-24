// The Ember & Oak's cabinet work. All heights measured from the finished surface, so the
// candle sockets, the boards and the keeper's resting mugs share the same plane.
import { LitMaterial, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { granite, pbrMaterialMaps } from '../core/textures';
import { part, turned } from './decorKit';
import { box, type Mats } from './rooms';

/** Carved shelf brackets, with the lip below the keeper's wiping hand. */
export function shelfTrim(g: Node, M: Mats, x: number, y: number, deep: number): void {
  const brace = new Outline();
  brace.moveTo(0, 0); brace.lineTo(deep - 0.03, 0); brace.lineTo(deep - 0.03, -0.035);
  brace.quadraticCurveTo(0.085, -0.047, 0.054, -0.195); brace.lineTo(0, -0.195);
  box(g, 2.62, 0.022, 0.024, x, y - 0.026, deep + 0.01, M.panel);
  box(g, 2.6, 0.007, 0.01, x, y - 0.039, deep + 0.004, M.brass);
  for (const sx of [-1, 1]) {
    const dx = x + sx * 1.2;
    part(g, shapes.extrude(brace, { depth: 0.06, bevelEnabled: false, curveSegments: 5 }),
      M.panel, [dx + 0.03, y - 0.05, 0], [0, -Math.PI / 2, 0]);
    box(g, 0.036, 0.056, 0.026, dx, y - 0.057, deep + 0.016, M.iron);
    part(g, shapes.sphere(0.01, 8, 5), M.brass, [dx, y - 0.029, deep + 0.029]);
  }
}

/** Dressed stone jambs and a shallow, wedge-jointed lintel in front of the original
 * chimney breast. Leave the fire, poker lane and shelf's bearing surface untouched. */
export function fireside(g: Node, M: Mats, x: number, z: number): void {
  const h = new Node();
  h.position.set(x, 0, z);
  g.add(h);
  const stone = new LitMaterial({ ...pbrMaterialMaps(granite(7), 2, 0.8), color: 0xaaa292, roughnessMap: null, roughness: 0.96 });
  function block(bottom: number, top: number, y: number, high: number, back: number, front: number, offset: number, lean = 0): void {
    const face = new Outline();
    face.moveTo(-bottom / 2, 0); face.lineTo(bottom / 2, 0);
    face.lineTo(lean + top / 2, high); face.lineTo(lean - top / 2, high);
    const bevel = 0.009;
    part(h, shapes.extrude(face, { depth: front - back, bevelEnabled: true,
      bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }), stone, [offset, y, back]);
  }
  for (const s of [-1, 1]) {
    const dx = s * 0.8;
    block(0.44, 0.405, 0.07, 0.124, 0.741, 0.881, dx);
    for (let i = 0; i < 3; i++) block(0.376, 0.376, 0.219 + 0.225 * i, 0.201, 0.741, 0.815 + (i % 2) * 0.012, dx);
    block(0.384, 0.444, 0.894, 0.094, 0.741, 0.865, dx);
  }
  for (let i = -3; i <= 3; i++) {
    const key = i === 0;
    block(0.245, 0.256, key ? 0.969 : 1.014, key ? 0.363 : 0.318, 0.628, key ? 0.881 : 0.817, i * 0.27, i * 0.011);
  }
  // An ember set into the keystone, repeated on a smaller scale along the mantel.
  part(h, shapes.box(0.133, 0.133, 0.014), M.iron, [0, 1.16, 0.895], [0, 0, Math.PI / 4]);
  part(h, shapes.box(0.099, 0.099, 0.016), M.brass, [0, 1.16, 0.906], [0, 0, Math.PI / 4]);
  part(h, shapes.sphere(0.038, 10, 6), M.panel, [0, 1.16, 0.912]).scale.z = 0.48;
  box(h, 2.32, 0.025, 0.033, 0, 1.409, 0.982, M.oak);
  box(h, 2.28, 0.009, 0.018, 0, 1.368, 0.977, M.brass);
  for (let i = -4; i <= 4; i++) {
    part(h, shapes.box(0.029, 0.029, 0.012), M.brass, [i * 0.266, 1.392, 0.975], [0, 0, Math.PI / 4]);
  }
}

/** Unattended cups stay distinct from the hero's drink. A rolled rim, a dark hollow
 * and two hoops instead of a solid plug, all merged into the room's static meshes. */
export function houseCup(g: Node, M: Mats, x: number, y: number, z: number, metal: boolean): void {
  const hoop = metal ? M.brass : M.pewter;
  part(g, turned([[0.048, 0], [0.044, 0.126], [0.043, 0.13], [0.039, 0.13], [0.038, 0.125],
    [0.04, 0.025], [0, 0.025]], 16), metal ? M.pewter : M.oak, [x, y, z]).castShadow = false;
  for (const [r, dy] of [[0.048, 0.01], [0.045, 0.11]]) {
    part(g, turned([[r - 0.002, 0], [r + 0.002, 0.002], [r + 0.002, 0.011], [r - 0.002, 0.013]], 16),
      hoop, [x, y + dy, z]).castShadow = false;
  }
  part(g, shapes.torus(0.036, 0.008, 6, 12, Math.PI), hoop,
    [x + 0.043, y + 0.066, z], [0, 0, -Math.PI / 2]).castShadow = false;
}
