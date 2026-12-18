// The village hall's portico. Each piece belongs to what carries it so the camera can open the roof,
// the beam and the wall independently. Local +z points out towards the square.
import { DoubleSide, floats, type Geometry, LitMaterial, type Material, mergeVertices, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { bannerCloth } from '../core/textures';
import { HALL, PORTICO, TERRACE } from '../data/village';
import { BRONZE, ENAMEL, GOLD, IVORY, chasedBrass, metalwork, placed, relief, star, type Point } from './hallTrim';
import { boxWithUV } from './propKit';

function section(parent: Node, y: number, z: number): Node {
  const group = new Node();
  group.position.set(TERRACE.x, TERRACE.high + y, z);
  parent.add(group);
  return group;
}

/** The order's badge from the dais hangings, with a fan of flight feathers either side. */
function pediment(roof: Node, rise: number): void {
  const face = section(roof, HALL.wallHigh, HALL.beamZ + HALL.beamDeep / 2);
  const metal = metalwork(face), half = HALL.half;
  // Both slopes in one piece, meeting at a mitre under the ridge.
  const verge = (top: number, width: number, depth: number): Geometry => {
    const x = half * top / rise, end = half * (top - width) / rise;
    return relief([[-x, 0], [0, top], [x, 0], [end, 0], [0, top - width], [-end, 0]], depth);
  };
  metal(verge(rise - 0.04, 0.16, 0.22), 0xab9271, 0, 0, -0.025);
  metal(verge(rise - 0.26, 0.045, 0.08), GOLD, 0, 0, -0.015);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      // Each quill sweeps up into a point, with a raised spine along the vane.
      const y = 1.44 - i * 0.31, end = 2.02 + i * 0.69;
      const vane = relief([[0.47, y - 0.16], [1.1, y], [end - 0.36, y - 0.053], [end, y + 0.018],
        [end - 0.19, y - 0.16], [end - 0.46, y - 0.235], [1.16, y - 0.208], [0.47, y - 0.366]], 0.08, 0.016);
      metal(vane, i % 2 ? 0xd89943 : 0xeeb960, 0, 0, -0.012).scale.x = s;
      const spine = relief([[0.7, y - 0.18], [1.11, y - 0.055], [end - 0.27, y - 0.093],
        [1.13, y - 0.12]], 0.018, 0.004);
      metal(spine, IVORY, 0, 0, 0.08).scale.x = s;
    }
  }
  const cy = 1.23;
  metal(shapes.cylinder(1.025, 1.055, 0.18, 40).rotateX(Math.PI / 2), BRONZE, 0, cy, 0.08);
  metal(shapes.circle(0.95, 40), ENAMEL, 0, cy, 0.175);
  metal(shapes.torus(0.975, 0.046, 6, 40), GOLD, 0, cy, 0.185);
  metal(shapes.torus(0.735, 0.021, 4, 36), GOLD, 0, cy, 0.194);
  metal(shapes.ring(0.8, 0.925, 40), BRONZE, 0, cy, 0.182);
  for (let i = 0; i < 24; i++) {
    const a = Math.PI * i / 12;
    metal(shapes.octahedron(i % 3 ? 0.036 : 0.061), GOLD, Math.sin(a) * 0.86, cy + Math.cos(a) * 0.86, 0.184)
      .rotation.z = -a;
  }
  const moon = new Outline();
  moon.moveTo(-0.55, 0.06);
  moon.quadraticCurveTo(0, -0.61, 0.55, 0.06);
  moon.quadraticCurveTo(0, -0.99, -0.55, 0.06);
  metal(shapes.extrude(moon, { depth: 0.05, bevelEnabled: false, curveSegments: 14 }), GOLD, 0, cy, 0.181);
  metal(relief([[-0.072, 0.38], [0.072, 0.38], [0.055, -0.53], [0, -0.82], [-0.055, -0.53]], 0.106),
    IVORY, 0, cy, 0.174);
  metal(shapes.box(0.018, 0.77, 0.012), BRONZE, 0, cy - 0.082, 0.293);
  metal(shapes.box(0.075, 0.32, 0.09), GOLD, 0, cy + 0.52, 0.24);
  metal(relief([[-0.33, -0.055], [-0.26, 0.036], [0.26, 0.036], [0.33, -0.055], [0, -0.016]], 0.06),
    GOLD, 0, cy + 0.39, 0.26);
  metal(star(0.155), IVORY, 0, cy + 0.77, 0.262);
}

/** A pointed hem below the embroidered border. The pleats relax towards the foot. */
function hanging(): Geometry {
  const geo = shapes.plane(1.24, 3.32, 20, 5);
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
  // The gilding follows the grain of the stone. Bake both colours into one mesh for the beam's fade.
  const finish = (stone as LitMaterial).clone();
  const limestone = finish.color.clone();
  finish.color.set(0xffffff);
  finish.vertexColors = true;
  const carving = (w: number, h: number, d: number): Geometry => {
    const geo = boxWithUV(w, h, d).toNonIndexed();
    const colors = floats(geo.attributes.position.count * 3, 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, limestone.r, limestone.g, limestone.b);
    return geo.setAttribute('color', colors);
  };
  const metal = metalwork(front, finish), span = HALL.half * 2, height = HALL.wallHigh - HALL.beamFoot;
  placed(front, carving(span, height, HALL.beamDeep), finish, 0, height / 2, -HALL.beamDeep / 2);
  placed(front, carving(span + 0.3, 0.135, 0.36), finish, 0, height, 0.04);
  placed(front, carving(span + 0.12, 0.09, 0.19), finish, 0, 0.04, 0.01);
  metal(shapes.box(span + 0.05, 0.035, 0.12), GOLD, 0, height - 0.1, 0.03);
  const tooth = carving(0.15, 0.18, 0.14);
  for (let i = -21; i <= 21; i++) {
    const x = i * 0.29;
    if (!PORTICO.x.some((axis) => Math.abs(Math.abs(x) - axis) < 0.34)) {
      placed(front, tooth, finish, x, 0.305, 0.052);
    }
  }

  const velvet = new LitMaterial({ map: bannerCloth(192, 448, [148, 24, 38]), side: DoubleSide, roughness: 0.95 });
  const cloth = hanging();
  const bay = (PORTICO.x[0] + PORTICO.x[1]) / 2;
  for (const s of [-1, 1]) {
    for (const axis of PORTICO.x) {
      placed(front, carving(0.52, 0.38, 0.18), finish, s * axis, 0.27, 0.055);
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
function doorway(wall: Node, stone: Material, brass: LitMaterial, frame: number, inside: boolean): void {
  const door = section(wall, HALL.doorHigh, inside ? HALL.inFront : HALL.door);
  if (inside) door.rotation.y = Math.PI;
  const metal = metalwork(door, brass), span = HALL.doorHalf + frame;
  for (const s of [-1, 1]) {
    const x = s * (span - frame / 2 - 0.02);
    if (inside) {
      placed(door, boxWithUV(frame, HALL.doorHigh, 0.072), stone, x, -HALL.doorHigh / 2, 0.025);
      continue;
    }
    placed(door, boxWithUV(frame + 0.16, 0.12, 0.32), stone, x, -0.066, 0.145);
    placed(door, boxWithUV(frame + 0.09, 0.08, 0.28), stone, x, -0.17, 0.125);
    placed(door, boxWithUV(0.105, 2.64, 0.09), stone, x, -1.52, 0.166);
    metal(shapes.box(0.032, 2.61, 0.04), BRONZE, x, -1.52, 0.204);
  }
  if (inside) placed(door, boxWithUV(span * 2 + 0.2, frame, 0.18), stone, 0, frame / 2, 0.08);
  placed(door, boxWithUV(span * 2 + 0.45, 0.12, 0.4), stone, 0, frame + 0.05, 0.16);
  const base = frame + 0.1;
  metal(shapes.circle(1.045, 32, 0, Math.PI), ENAMEL, 0, base, 0.012);
  metal(shapes.ring(1.39, 1.49, 36, 1, 0, Math.PI), BRONZE, 0, base, 0.018);
  metal(shapes.ring(1.431, 1.481, 32, 1, 0, Math.PI), GOLD, 0, base, 0.034);
  const point = (r: number, a: number): Point => [r * Math.cos(a), base + r * Math.sin(a)];
  for (let i = 0; i < 11; i++) {
    const a = i * Math.PI / 11 + 0.019, b = (i + 1) * Math.PI / 11 - 0.019;
    const key = i === 5, inner = key ? 0.94 : 1.05, outer = key ? 1.54 : 1.4;
    const block = relief([point(inner, a), point(outer, a), point(outer, b), point(inner, b)], key ? 0.31 : 0.23);
    // Index the cut stones so they batch with the lintel and jambs.
    placed(door, mergeVertices(block), stone, 0, 0, -0.02);
    const angle = (a + b) / 2;
    // Broaden each loop at its outer end to make a petal of the fanlight.
    const tracery = shapes.ring(0.74, 1, 16);
    const { position } = tracery.attributes;
    for (let v = 0; v < position.count; v++) {
      const t = position.getY(v);
      position.setXY(v, position.getX(v) * (0.084 + 0.037 * t), 0.68 + t * 0.31);
    }
    metal(tracery, GOLD, 0, base, 0.046).rotation.z = angle - Math.PI / 2;
    metal(shapes.octahedron(key ? 0.119 : 0.064), key ? GOLD : BRONZE, ...point(1.22, angle), key ? 0.303 : 0.223)
      .rotation.z = angle;
    metal(shapes.octahedron(0.043), GOLD, ...point(0.755, angle), 0.018);
  }
  metal(shapes.torus(0.98, 0.032, 4, 22, Math.PI), BRONZE, 0, base, 0.024);
  metal(shapes.cylinder(0.405, 0.41, 0.36, 8).rotateX(Math.PI / 2), BRONZE, 0, base, 0.23);
  metal(shapes.circle(0.34, 8), ENAMEL, 0, base, 0.416);
  metal(shapes.torus(0.33, 0.021, 4, 20), GOLD, 0, base, 0.422);
  metal(star(0.215), BRONZE, 0, base, 0.417).rotation.z = Math.PI / 4;
  metal(star(0.27), GOLD, 0, base, 0.46);
  metal(shapes.octahedron(0.061), IVORY, 0, base, 0.51);
}

export function dressHallFront(roof: Node, beam: Node, wall: Node, stone: Material, rise: number, frame: number): void {
  pediment(roof, rise);
  colonnade(beam, stone);
  const brass = chasedBrass();
  doorway(wall, stone, brass, frame, false);
  doorway(wall, stone, brass, frame, true);
}
