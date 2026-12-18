// Raised brass and stone details shared by the hall's entrance and the heroes' banner surrounds.
import { Color, floats, type Geometry, LitMaterial, type Material, Mesh, type Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { grunge, hammered, pbrMaterialMaps } from '../core/textures';

export const GOLD = 0xf2b957, BRONZE = 0x986035, IVORY = 0xffe4a7, ENAMEL = 0x233952;
export type Point = [number, number];

export function placed(parent: Node, geo: Geometry, material: Material, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A low relief, its bevel catching the light under the eaves. */
export function relief(points: Point[], depth: number, bevel = 0.012): Geometry {
  const path = new Outline();
  path.moveTo(...points[0]);
  for (const p of points.slice(1)) path.lineTo(...p);
  return shapes.extrude(path, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
}

export function star(size: number): Geometry {
  const a = size * 0.24;
  return relief([[0, size], [a, a], [size, 0], [a, -a], [0, -size], [-a, -a], [-size, 0], [-a, a]], 0.035);
}

/** Keep the different finishes in one draw per cutaway group. */
export function chasedBrass(): LitMaterial {
  return new LitMaterial({
    ...pbrMaterialMaps(hammered(), 1, 0.16), map: pbrMaterialMaps(grunge(), 1).map,
    vertexColors: true, metalness: 0.4, roughness: 1.16,
  });
}

export function metalwork(parent: Node, metal = chasedBrass()) {
  return (shape: Geometry, tint: number, x: number, y: number, z: number): Mesh => {
    const geo = shape.toNonIndexed(), color = new Color(tint);
    const colors = floats(geo.attributes.position.count * 3, 3);
    // The edges are burnished. Darken the returns where the brass meets the masonry.
    const { normal, position, uv } = geo.attributes;
    for (let i = 0; i < colors.count; i++) {
      const nz = Math.abs(normal.getZ(i)), light = nz > 0.96 ? 0.93 : nz > 0.35 ? 1.2 : 0.51;
      colors.setXYZ(i, color.r * light, color.g * light, color.b * light);
      if (nz > 0.96) uv.setXY(i, position.getX(i) + x, position.getY(i) + y);
    }
    geo.setAttribute('color', colors);
    return placed(parent, geo, metal, x, y, z);
  };
}
