// Madder House. Keep the impressions and the relief on the block in one
// pattern, so the flower at the contact point is the one on the underside.
import { HOUSES } from '../data/houses';
import { LitMaterial, Node, mergeGeometries, type Geometry } from '../engine/api/index.ts';
import * as shape from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';
import { preparedFor, type Errand } from './neighbourDay';

const TOP = 0.835, PAD = -0.239, HIGH = 0.096, HOME_Z = 0.564;
export const STAMP_RADIUS = 0.013;
export const STAMP_LIFT = 1.06, PRESS_AT = 0.435;
const ease = (u: number) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const siteX = (i: number) => i % 2 ? 0.035 : -0.067;
const siteZ = (i: number) => i < 2 ? 0.615 : 0.522;
export const stampCount = (duration: number) => duration > 8 ? 4 : 2;
export const stampPeriod = (duration: number) => (duration - STAMP_LIFT * 2) / stampCount(duration);
export const drawLinen = (t: number) => ease((t - 1.04) / 1.53);
export const linenEdge = (t: number) => 0.617 - 0.157 * drawLinen(t);

function relief() {
  const petals: Geometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    petals.push(shape.sphere(1, 9, 6).scale(0.008, 0.0017, 0.013).translate(0, 0, 0.022).rotateY(a));
    petals.push(shape.cylinder(0.0029, 0.0029, 0.002, 6).translate(0, 0, 0.034).rotateY(a + Math.PI / 6));
  }
  petals.push(shape.cylinder(0.006, 0.006, 0.002, 12));
  return mergeGeometries(petals);
}

export function dyeBlock() {
  const root = new Node(), block = new Node();
  root.name = 'printing board';
  root.position.set(1.4 - HOUSES.dyehouse.half[0], TOP, 0);
  root.rotation.y = -Math.PI / 2;
  block.name = 'madder stamp';
  root.add(block);
  const red = new LitMaterial({ color: 0x981938, roughness: 0.88 });
  const oak = new LitMaterial({ color: 0x8f5226, roughness: 0.69 });
  const dye = new LitMaterial({ color: 0x641027, roughness: 0.29 });
  const flax = new LitMaterial({ color: 0xf5dbb1, roughness: 0.94 });
  const gold = new LitMaterial({ color: 0xda9936, metalness: 0.51, roughness: 0.42 });
  const flower = relief();
  // Two small selvedges, a double border, and the fringe at the near edge.
  part(shape.roundedBox(0.404, 0.009, 0.268, 2, 0.004), flax, root, 0.056, 0.0045, 0.594);
  const border: Geometry[] = [], fringe: Geometry[] = [];
  for (const s of [-1, 1]) for (const line of [0, 1]) {
    border.push(shape.box(0.403, 0.0014, line ? 0.003 : 0.008).translate(0.056, 0.009, 0.594 + s * (0.121 - 0.009 * line)));
  }
  for (let n = 0; n < 38; n++) {
    fringe.push(shape.cylinder(0.0021, 0.0026, 0.021 + 0.004 * Math.sin(n * 3), 6)
      .rotateX(Math.PI / 2).rotateY(0.118 * Math.sin(n)).translate(-0.138 + n * 0.0104, 0.004, 0.451));
  }
  part(mergeGeometries(fringe), flax, root);
  part(mergeGeometries(border), red, root);
  // Draw the next sheet over the previous print. Depth hides the old ink
  // gradually under the fabric. Only retire an impression once fully covered.
  const fresh = part(shape.box(0.402, 0.002, 1).translate(0, 0, -0.5), flax, root, 0.056, 0.013, 0.694);
  const fold = part(shape.cylinder(0.006, 0.006, 0.403, 10).rotateZ(Math.PI / 2), flax, root, 0.056, 0.013);
  fold.name = 'linen fold';
  const impressions = Array.from({ length: 4 }, (_, i) => {
    const ink = part(flower, red, root, siteX(i), 0.0096, siteZ(i));
    ink.name = 'printed flower ' + i;
    return ink;
  });
  part(shape.roundedBox(0.15, 0.021, 0.136, 3, 0.008), oak, root, PAD, 0.0105, HOME_Z);
  part(shape.roundedBox(0.125, 0.009, 0.114, 3, 0.004), dye, root, PAD, 0.0245, HOME_Z);
  part(shape.roundedBox(0.096, 0.023, 0.084, 2, 0.004), oak, block, 0, -HIGH + 0.015);
  part(flower, dye, block, 0, -HIGH + 0.002);
  part(shape.cylinder(STAMP_RADIUS, STAMP_RADIUS, 0.138, 15).rotateZ(Math.PI / 2), oak, block);
  for (const s of [-1, 1]) {
    part(shape.cylinder(0.008, 0.009, 0.076, 9), gold, block, s * 0.063, -0.035);
    part(shape.roundedBox(0.043, 0.011, 0.022, 2, 0.003), gold, block, s * 0.048, -0.069);
  }
  function update(e?: Errand, time = 0, hour = 12) {
    const active = e?.task === 'printCloth';
    const lay = e?.task === 'layCloth';
    const edge = lay ? linenEdge(e.at) : 0.46;
    const settle = lay ? ease((e.at - 2.57) / 0.3) : 1;
    const depth = 0.694 - Math.max(0.494, edge);
    fold.visible = fresh.visible = lay && settle < 1;
    if (fold.visible && lay) {
      fresh.scale.z = depth;
      const unfold = ease((e.at - 0.77) / 0.23);
      fresh.position.y = 0.013 - 0.006 * settle - 0.006 * (1 - unfold);
      fold.position.z = edge;
      fold.position.y = 0.013 - 0.014 * (settle + 1 - unfold);
    }
    // A short visit finishes the near row on a half-printed cloth.
    const cycle = active ? Math.max(0, e.at - STAMP_LIFT) / stampPeriod(e.duration) : 0;
    const count = active ? stampCount(e.duration) : 0;
    const index = Math.floor(cycle), site = 4 - count + index;
    const u = index < count ? cycle - index : 0;
    const reach = ease((u - 0.085) / 0.31) * ease((0.93 - u) / 0.31);
    const arc = ease(u / 0.173) * ease((PRESS_AT - u) / 0.165)
      + ease((u - 0.55) / 0.162) * ease((0.997 - u) / 0.17);
    block.position.set(PAD + (siteX(site) - PAD) * reach, HIGH + 0.029 - 0.02 * reach + 0.078 * arc,
      HOME_Z + (siteZ(site) - HOME_Z) * reach - 0.022 * arc);
    block.rotation.z = -0.053 * arc;
    const prepared = active ? 0 : preparedFor('dyehouse', time, hour);
    const blank = prepared ? stampCount(prepared) : 0;
    for (let i = 0; i < 4; i++) {
      const ink = impressions[i];
      ink.visible = active ? i < site || (i === site && u >= PRESS_AT) : i < 4 - blank || (lay && edge > siteZ(i) - 0.036);
      // A half-finished sheet has two red flowers on its upper face already.
      ink.position.y = 0.0096 + (lay && i < 4 - blank ? 0.005 * (1 - settle) * ease((siteZ(i) + 0.035 - edge) / 0.07) : 0);
    }
  }
  update();
  return { root, work: block, update };
}
