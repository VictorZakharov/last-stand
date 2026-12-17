// The hall's processional aisle and the three bays behind the heroes. The village and the selection
// stage have different scales but carry the same stonework around the class colours.
import { floats, type Geometry, LitMaterial, type Material, type Mesh, Node, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { limestone, pbrMaterialMaps } from '../core/textures';
import { HALL, TERRACE } from '../data/village';
import { BRONZE, GOLD, metalwork, placed, star } from './hallTrim';
import { boxWithUV } from './propKit';
import { mergeChildren } from './stillMerge';

/** A shallow blind arch with a pair of banded pilasters. The stone returns into the wall, clear of
 * the cloth and the heroes. Build and merge one bay before sharing its geometry across the row. */
export function bannerBays(wall: Node, xs: readonly number[], y: number, z: number, width: number, top: number): void {
  const bay = new Node();
  const metal = metalwork(bay);
  const stone = new LitMaterial({ ...pbrMaterialMaps(limestone(11), 2, 1.2), color: 0xd4c7ae });
  const spring = top - 0.18, r = width / 2;
  const jamb = (x: number, h: number, w: number, height: number, depth: number): void => {
    placed(bay, boxWithUV(w, height, depth), stone, x, h, depth / 2 - 0.01);
  };
  // A continuous cove with a lip of gold on the inside and a darker bead outside.
  const profile = [[r, 0], [r, 0.12], [r + 0.04, 0.16], [r + 0.15, 0.16], [r + 0.2, 0.11], [r + 0.2, 0]];
  const arch = shapes.lathe(profile.map(([x, depth]) => new Vec2(x, -depth)), 20, 0, Math.PI);
  arch.rotateX(-Math.PI / 2).rotateZ(Math.PI / 2);
  placed(bay, arch, stone, 0, spring, -0.008);
  metal(shapes.ring(r - 0.042, r + 0.015, 24, 1, 0, Math.PI), GOLD, 0, spring, 0.126);
  metal(shapes.ring(r + 0.202, r + 0.252, 24, 1, 0, Math.PI), BRONZE, 0, spring, 0.015);
  for (const s of [-1, 1]) {
    const x = s * (r + 0.1);
    jamb(x, spring / 2, 0.2, spring, 0.16);
    jamb(x, 0.23, 0.27, 0.46, 0.22);
    jamb(x, 0.51, 0.3, 0.11, 0.24);
    jamb(x, spring - 0.066, 0.28, 0.15, 0.235);
    metal(shapes.box(0.047, spring - 0.69, 0.04), GOLD, x, (spring + 0.4) / 2, 0.158);
    metal(shapes.box(0.29, 0.055, 0.21), BRONZE, x, spring - 0.19, 0.105);
  }
  jamb(0, 0.28, width + 0.07, 0.56, 0.1);
  metal(shapes.box(width, 0.05, 0.09), GOLD, 0, 0.59, 0.045);
  metal(star(0.18), GOLD, 0, spring + r + 0.07, 0.15);
  mergeChildren(bay);
  for (const x of xs) {
    for (const part of bay.children as Mesh<Geometry, Material>[]) {
      placed(wall, part.geometry, part.material, x, y, z);
    }
  }
}

/** One open shaft. A groove runs down each interval between ridges and dies into the neck and foot.
 * The hoop at torch height still sits outside the broadest flute. */
export function aisleShaft(height: number, radius: number): Geometry {
  const head = radius * 0.9, sides = 24;
  const profile = [
    [radius + 0.067, 0], [radius + 0.067, 0.1], [radius, 0.22], [radius, 0.31],
    [head, height - 0.33], [head, height - 0.22], [head + 0.085, height - 0.09], [head + 0.085, height],
  ];
  const geo = shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), sides);
  const { position, uv } = geo.attributes;
  const shade = floats(position.count * 3, 3);
  for (let i = 0; i < position.count; i++) {
    const k = i % profile.length, y = position.getY(i);
    const groove = (k === 3 || k === 4) && Math.round(uv.getX(i) * sides) % 2 !== 0;
    const band = k === 1 || k === 2 || k === 5 || k === 6;
    const light = groove ? 0.53 : k === 0 || k === profile.length - 1 ? 0.52 : 1;
    if (groove) position.setXYZ(i, position.getX(i) * 0.92, y, position.getZ(i) * 0.92);
    shade.setXYZ(i, light, light * (band ? 0.51 : 1), light * (band ? 0.15 : 1));
    uv.setXY(i, uv.getX(i), y / height);
  }
  geo.setAttribute('color', shade);
  geo.computeVertexNormals();
  return geo;
}

/** The braziers share the crypt's twelve-sided cup. Fit collars to the outside of the lip and stem
 * without shading the fire or casting bars across the platform from its light. */
function brazierBands(metal: ReturnType<typeof metalwork>, x: number, z: number): void {
  for (const s of [-1, 1]) {
    for (const [y, r, h] of [[1.758, 0.662, 0.056], [1.624, 0.609, 0.033], [1.29, 0.127, 0.052], [0.69, 0.135, 0.065]]) {
      metal(shapes.cylinder(r, r - 0.011, h, 12, 1, true), GOLD, s * x, y, z).castShadow = false;
    }
  }
}

/** Gilt edges at the steps and a narrow band on each granite plinth. */
export function daisInlay(scene: Node, braziers: { x: number; z: number }): void {
  const band = new Node(), metal = metalwork(band);
  brazierBands(metal, braziers.x, braziers.z);
  for (const x of HALL.plinths) {
    const w = HALL.plinthHalf * 2;
    metal(shapes.box(w + 0.024, 0.044, w + 0.024), GOLD, x, 0.175, HALL.plinthZ);
    metal(shapes.octahedron(0.098), GOLD, x, 0.145, HALL.plinthZ + HALL.plinthHalf).scale.z = 0.38;
  }
  metal(shapes.box(HALL.inHalf * 2 - 0.06, 0.038, 0.03), GOLD, 0, -0.205, HALL.daisZ);
  mergeChildren(band);
  band.position.set(TERRACE.x, TERRACE.high + HALL.daisHigh, 0);
  scene.add(band);
}

export function stageInlay(group: Node, y: number, braziers: { x: number; z: number }, spots: number[],
  row: number, radius: number): void {
  const band = new Node(), metal = metalwork(band);
  brazierBands(metal, braziers.x, braziers.z);
  for (const x of spots) metal(shapes.cylinder(radius, radius, 0.036, 40, 1, true), GOLD, x, 0.057, row).castShadow = false;
  mergeChildren(band);
  band.position.y = y;
  group.add(band);
}
