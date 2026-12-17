// The village hall's portico. Each piece belongs to what carries it so the camera can open the roof,
// the beam and the wall independently. Local +z points out towards the square.
import { Color, DoubleSide, floats, type Geometry, LitMaterial, type Material, Mesh, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { bannerCloth, grunge, pbrMaterialMaps } from '../core/textures';
import { HALL, PORTICO, TERRACE } from '../data/village';
import { boxWithUV } from './propKit';

const GOLD = 0xf2b957, BRONZE = 0x986035, IVORY = 0xffe4a7, ENAMEL = 0x233952;
type Point = [number, number];

function placed(parent: Node, geo: Geometry, material: Material, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A low relief, its bevel catching the light under the eaves. */
function relief(points: Point[], depth: number, bevel = 0.012): Geometry {
  const path = new Outline();
  path.moveTo(...points[0]);
  for (const p of points.slice(1)) path.lineTo(...p);
  return shapes.extrude(path, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
}

function star(size: number): Geometry {
  const a = size * 0.24;
  return relief([[0, size], [a, a], [size, 0], [a, -a], [0, -size], [-a, -a], [-size, 0], [-a, a]], 0.035);
}

/** Keep the different finishes in one draw per cutaway group. */
function metalwork(parent: Node) {
  const metal = new LitMaterial({
    ...pbrMaterialMaps(grunge(), 1, 0.38), vertexColors: true, metalness: 0.36, roughness: 0.72,
  });
  return (shape: Geometry, tint: number, x: number, y: number, z: number): Mesh => {
    const geo = shape.toNonIndexed(), color = new Color(tint);
    const colors = floats(geo.attributes.position.count * 3, 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b);
    geo.setAttribute('color', colors);
    return placed(parent, geo, metal, x, y, z);
  };
}

function section(parent: Node, y: number, z: number): Node {
  const group = new Node();
  group.position.set(TERRACE.x, TERRACE.high + y, z);
  parent.add(group);
  return group;
}

/** The order's badge from the dais hangings, with a fan of flight feathers either side. */
function pediment(roof: Node, stone: Material, rise: number): void {
  const face = section(roof, HALL.wallHigh, HALL.beamZ + HALL.beamDeep / 2);
  const metal = metalwork(face), half = HALL.half;
  // Both slopes in one piece, meeting at a mitre under the ridge.
  const verge = (top: number, width: number, depth: number): Geometry => {
    const x = half * top / rise, end = half * (top - width) / rise;
    return relief([[-x, 0], [0, top], [x, 0], [end, 0], [0, top - width], [-end, 0]], depth);
  };
  placed(face, verge(rise - 0.04, 0.16, 0.22), stone, 0, 0, -0.025);
  metal(verge(rise - 0.26, 0.045, 0.08), GOLD, 0, 0, -0.015);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = 1.48 - i * 0.32, end = 2.16 + i * 0.66;
      const feather = relief([[0.49, y - 0.16], [1.15, y], [end, y - 0.13],
        [end - 0.32, y - 0.29], [1.16, y - 0.2], [0.49, y - 0.36]], 0.08, 0.022);
      metal(feather, i % 2 ? GOLD : IVORY, 0, 0, -0.012).scale.x = s;
    }
  }
  const cy = 1.23;
  metal(shapes.cylinder(1.025, 1.055, 0.18, 40).rotateX(Math.PI / 2), BRONZE, 0, cy, 0.08);
  metal(shapes.circle(0.95, 40), ENAMEL, 0, cy, 0.175);
  metal(shapes.torus(0.96, 0.06, 6, 40), GOLD, 0, cy, 0.185);
  metal(shapes.torus(0.74, 0.024, 5, 36), GOLD, 0, cy, 0.194);
  const moon = new Outline();
  moon.moveTo(-0.55, 0.06);
  moon.quadraticCurveTo(0, -0.61, 0.55, 0.06);
  moon.quadraticCurveTo(0, -0.99, -0.55, 0.06);
  metal(shapes.extrude(moon, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }), GOLD, 0, cy, 0.181);
  metal(relief([[-0.072, 0.38], [0.072, 0.38], [0.055, -0.53], [0, -0.82], [-0.055, -0.53]], 0.106),
    IVORY, 0, cy, 0.174);
  metal(shapes.box(0.075, 0.32, 0.09), GOLD, 0, cy + 0.52, 0.24);
  metal(relief([[-0.33, -0.055], [-0.26, 0.036], [0.26, 0.036], [0.33, -0.055], [0, -0.016]], 0.06),
    GOLD, 0, cy + 0.39, 0.26);
  metal(star(0.155), IVORY, 0, cy + 0.77, 0.262);
}

/** A pointed hem below the embroidered border. The pleats relax towards the foot. */
function hanging(): Geometry {
  const geo = shapes.plane(1.24, 3.32, 24, 10);
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), down = 1 - uv.getY(i);
    const tip = Math.max(0, (down - 0.8) * 5);
    const fold = Math.sin(u * 19) + 0.4 * Math.sin(u * 35);
    position.setY(i, -3.32 * down + 0.55 * tip * Math.abs(2 * u - 1));
    position.setZ(i, (0.043 - 0.02 * down) * fold * Math.min(1, down * 8) + 0.08 * down * down);
  }
  geo.computeVertexNormals();
  return geo;
}

function colonnade(beam: Node, stone: Material): void {
  const front = section(beam, HALL.beamFoot, HALL.beamZ + HALL.beamDeep / 2);
  const metal = metalwork(front), span = HALL.half * 2, height = HALL.wallHigh - HALL.beamFoot;
  placed(front, boxWithUV(span + 0.3, 0.135, 0.36), stone, 0, height, 0.04);
  placed(front, boxWithUV(span + 0.12, 0.09, 0.19), stone, 0, 0.04, 0.01);
  metal(shapes.box(span + 0.05, 0.035, 0.12), GOLD, 0, height - 0.1, 0.03);
  const tooth = boxWithUV(0.15, 0.18, 0.14);
  for (let i = -21; i <= 21; i++) {
    const x = i * 0.29;
    if (!PORTICO.x.some((axis) => Math.abs(Math.abs(x) - axis) < 0.34)) {
      placed(front, tooth, stone, x, 0.305, 0.052);
    }
  }

  const velvet = new LitMaterial({ map: bannerCloth(192, 448, [148, 24, 38]), side: DoubleSide, roughness: 0.95 });
  const cloth = hanging();
  const bay = (PORTICO.x[0] + PORTICO.x[1]) / 2;
  for (const s of [-1, 1]) {
    for (const axis of PORTICO.x) {
      placed(front, boxWithUV(0.52, 0.38, 0.18), stone, s * axis, 0.27, 0.055);
      metal(star(0.16), GOLD, s * axis, 0.27, 0.14);
    }
    const x = s * bay;
    for (const end of [-1, 1]) {
      metal(shapes.box(0.05, 0.26, 0.05), BRONZE, x + end * 0.7, -0.1, -0.32);
      metal(shapes.octahedron(0.09), GOLD, x + end * 0.8, -0.21, -0.32);
    }
    metal(shapes.cylinder(0.045, 0.045, 1.6, 8).rotateZ(Math.PI / 2), GOLD, x, -0.21, -0.32);
    placed(front, cloth, velvet, x, -0.21, -0.32);
  }
}

/** A fan of cut stones over the lintel, its joints left open to the masonry. */
function doorway(wall: Node, stone: Material, frame: number): void {
  const door = section(wall, HALL.doorHigh, HALL.door);
  const metal = metalwork(door), span = HALL.doorHalf + frame;
  for (const s of [-1, 1]) {
    const x = s * (span - frame / 2 - 0.02);
    placed(door, boxWithUV(frame + 0.16, 0.12, 0.32), stone, x, -0.066, 0.145);
    placed(door, boxWithUV(frame + 0.09, 0.08, 0.28), stone, x, -0.17, 0.125);
    placed(door, boxWithUV(0.105, 2.64, 0.09), stone, x, -1.52, 0.166);
    metal(shapes.box(0.032, 2.64, 0.04), BRONZE, x, -1.52, 0.204);
  }
  placed(door, boxWithUV(span * 2 + 0.45, 0.12, 0.4), stone, 0, frame + 0.05, 0.16);
  const base = frame + 0.1;
  metal(shapes.circle(1.04, 32, 0, Math.PI), ENAMEL, 0, base, 0.012);
  const point = (r: number, a: number): Point => [r * Math.cos(a), base + r * Math.sin(a)];
  for (let i = 0; i < 11; i++) {
    const a = i * Math.PI / 11 + 0.019, b = (i + 1) * Math.PI / 11 - 0.019;
    const key = i === 5, inner = key ? 0.94 : 1.05, outer = key ? 1.54 : 1.4;
    placed(door, relief([point(inner, a), point(outer, a), point(outer, b), point(inner, b)], key ? 0.31 : 0.23),
      stone, 0, 0, -0.02);
    const angle = (a + b) / 2;
    metal(shapes.box(0.038, 0.71, 0.1), GOLD, ...point(0.63, angle), 0.046).rotation.z = angle - Math.PI / 2;
  }
  metal(shapes.torus(0.98, 0.032, 6, 32, Math.PI), BRONZE, 0, base, 0.024);
  metal(shapes.cylinder(0.405, 0.45, 0.36, 8).rotateX(Math.PI / 2), BRONZE, 0, base, 0.23);
  metal(shapes.circle(0.34, 8), ENAMEL, 0, base, 0.416);
  metal(star(0.3), GOLD, 0, base, 0.414);
}

export function dressHallFront(roof: Node, beam: Node, wall: Node, stone: Material, rise: number, frame: number): void {
  pediment(roof, stone, rise);
  colonnade(beam, stone);
  doorway(wall, stone, frame);
}
