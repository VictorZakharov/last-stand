// The village's ground: a disk lying flat, `radius` m round the middle, with rectangular holes cut in it where
// something goes down under the ground (the ruins' sunken stair, world/places/ruins.ts, built in its hole). Its uvs
// are the plain disk's (`shapes.circle`'s, laid flat: a share of the disk across x and -z), so its maps lie as they did.
import { Mesh, type Geometry, type Material, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';

/** a hole: x0, z0, x1, z1 (m, x0 < x1, z0 < z1) */
export type GroundHole = readonly [number, number, number, number];
type Cut = readonly (readonly [number, number])[];

function boundary(points: Cut) {
  const shape = new shapes.Outline();
  shape.moveTo(points[0][0], -points[0][1]);
  for (const [x, z] of points.slice(1)) shape.lineTo(x, -z);
  shape.lineTo(points[0][0], -points[0][1]);
  return shape;
}

function flat(shape: shapes.Outline, radius: number): Geometry {
  const g = shapes.flat(shape);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (radius * 2) + 0.5, p.getY(i) / (radius * 2) + 0.5);
  return g.rotateX(-Math.PI / 2);
}

/** The ground's disk, `segments` round its rim, with `holes` cut out of it, lying flat (its normals up). */
export function groundDisk(radius: number, segments: number, holes: readonly GroundHole[], cut?: Cut): Geometry {
  const rim = new shapes.Outline();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    if (i === 0) rim.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
    else rim.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  // (in the outline's plane y is the world's -z, as the disk is laid flat by a turn about x)
  for (const [x0, z0, x1, z1] of holes) {
    const hole = new shapes.Path();
    hole.moveTo(x0, -z0);
    hole.lineTo(x0, -z1);
    hole.lineTo(x1, -z1);
    hole.lineTo(x1, -z0);
    hole.lineTo(x0, -z0);
    rim.holes.push(hole);
  }
  if (cut) rim.holes.push(boundary(cut));
  return flat(rim, radius);
}

/** The meadow covers the view beyond the arch until the adjoining forest
 * is drawn. At that point the forest supplies the entire missing piece. */
export function villageFloor(scene: Node, earth: Material, stair: GroundHole, road?: Cut): void {
  const radius = 220;
  const ground = new Mesh(groundDisk(radius, 96, [stair], road), earth);
  ground.receiveShadow = true;
  scene.add(ground);
  if (!road) return;
  const fill = new Mesh(flat(boundary(road), radius), earth);
  fill.name = 'Meadow beyond the arch';
  fill.receiveShadow = true;
  fill.userData.noMerge = true;
  scene.add(fill);
  scene.userData.joinedRoad = (shown: boolean) => { fill.visible = !shown; };
}
