// Carved stonework on the village side of the Crypt. The gate itself is shared with the arena.
// Here +z faces back down the path, with the pillars centred on z = 0.
import { Geometry, Material, Mesh, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { flameGeometry } from './candleKit';
import { boxWithUV, GATE_W } from './props';
import type { WayMats } from './villageWays';
import type { Wall } from './wall';

function put(g: Node, geo: Geometry, m: Material, x: number, y: number, z: number, shadows = true): Mesh {
  // Give the reliefs the same index layout as the village's blocks so mergeStill can batch them together.
  if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
  const mesh = new Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = shadows;
  g.add(mesh);
  return mesh;
}

/** The same four-pointed star on each memorial and on the two gateposts. */
function star(g: Node, m: Material, x: number, y: number, z: number, r: number): void {
  const face = new Outline().moveTo(0, r * 1.6);
  for (const [u, v] of [[0.24, 0.26], [1, 0], [0.22, -0.26], [0, -1.6], [-0.22, -0.26], [-1, 0], [-0.24, 0.26]]) {
    face.lineTo(u * r, v * r);
  }
  put(g, shapes.extrude(face, { depth: 0.025, bevelEnabled: false }), m, x, y, z);
}

/** Votives of different ages, the flames part of the same glow as the porch's, without more lamps. */
function votives(g: Node, M: WayMats, x: number, y: number, z: number, side: number): void {
  for (const [dx, dz, h] of [[-0.12, 0, 0.23], [0.03, -0.02, 0.32], [0.12, 0.08, 0.14]]) {
    const at = x + side * dx;
    put(g, shapes.cylinder(0.05, 0.055, h, 8), M.wax, at, y + h / 2, z + dz);
    put(g, flameGeometry(0.027, 0.115, 0.014, 4, 6), M.glass, at, y + h, z + dz, false);
  }
}

/** A leaning marker set into a level plinth with candles left on its ledge. */
export function memorial(g: Node, wall: Wall, M: WayMats, x: number, z: number, near: boolean): void {
  const side = Math.sign(x);
  const base = put(g, boxWithUV(0.9, 0.15, 0.62), M.freeCoping, x, 0.075, z);
  const slab = new Node();
  slab.position.set(x, 0.08, z - 0.09);
  slab.rotation.set(-0.05, -side * (near ? 0.26 : 0.08), side * (near ? 0.11 : -0.06));
  g.add(slab);
  const shoulder = near ? 0.68 : 0.85;
  function panel(r: number, foot: number, depth: number): Geometry {
    const face = new Outline().moveTo(-r, foot).lineTo(r, foot).lineTo(r, shoulder)
      .absarc(0, shoulder, r, 0, Math.PI, false).lineTo(-r, foot);
    return shapes.extrude(face, { depth, bevelEnabled: false, curveSegments: 7 });
  }
  const body = put(slab, panel(0.35, 0, 0.2), M.freeCoping, 0, 0, -0.1);
  put(slab, panel(0.28, 0.14, 0.03), M.iron, 0, 0, 0.081);
  star(slab, M.column, 0, shoulder, 0.11, 0.14);
  for (let i = 0; i < 3; i++) {
    put(slab, shapes.box([0.37, 0.31, 0.22][i], 0.024, 0.012), M.freeBrass, 0, shoulder - 0.28 - i * 0.065, 0.115);
  }
  wall.add(base, true, 'wall', true);
  wall.add(body, true, 'wall', true);
  votives(g, M, x + side * (near ? -0.24 : 0.16), 0.15, z + 0.16, side);
}

/** where the crest's wings and its skull's disc stand (m out): the wings before the ledges behind them (1.11), the disc
 *  before the wings. At one depth with both, they flickered through each other and the top feather was half buried. */
const WINGS_AT = 0.98, DISC_AT = 1.2;

/** A winged skull over the portcullis. Each feather steps forward over the one above it. */
function crest(g: Node, M: WayMats): void {
  const bone = M.column;
  put(g, shapes.cylinder(0.57, 0.57, 0.22, 20).rotateX(Math.PI / 2), M.iron, 0, 5.15, DISC_AT);
  put(g, shapes.torus(0.52, 0.055, 6, 20), M.freeBrass, 0, 5.15, DISC_AT + 0.11);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const tip = s * (2.04 - i * 0.3);
      const feather = new Outline().moveTo(s * 0.36, 0).lineTo(s * 0.76, 0.22)
        .lineTo(tip, 0.35 - i * 0.07).lineTo(tip * 0.84, 0.13 - i * 0.07)
        .lineTo(s * 0.67, -0.05).lineTo(s * 0.38, -0.16);
      put(g, shapes.extrude(feather, { depth: 0.16, bevelEnabled: false }), i === 0 ? M.freeBrass : M.freeCoping,
        0, 5.2 - i * 0.13, WINGS_AT + i * 0.046);
    }
    const socket = new Outline().moveTo(-0.096, 0.035).lineTo(0.07, 0.098).lineTo(0.11, 0.04)
      .lineTo(0.082, -0.058).lineTo(-0.02, -0.086).lineTo(-0.083, -0.054);
    const eye = put(g, shapes.extrude(socket, { depth: 0.095, bevelEnabled: false }), M.iron, s * 0.11, 5.16, DISC_AT + 0.267);
    eye.scale.x = s;
    eye.rotation.y = s * 0.32;
    put(g, shapes.sphere(1, 7, 4).scale(0.12, 0.09, 0.1), bone, s * 0.18, 5.035, DISC_AT + 0.21);
  }
  put(g, shapes.sphere(1, 12, 8).scale(0.335, 0.32, 0.26), bone, 0, 5.22, DISC_AT + 0.1);
  put(g, shapes.octahedron().scale(0.05, 0.08, 0.04), M.iron, 0, 5.035, DISC_AT + 0.31);
  for (let i = -2; i <= 2; i++) {
    put(g, shapes.box(0.063, 0.14, 0.14), bone, i * 0.069, 4.965 + i * i * 0.007, DISC_AT + 0.195 - i * i * 0.009);
  }
}

/** Stepped bases, pointed recesses and capitals fitted to buildGate's two 1.3 × 1.9 m piers. */
export function trimCryptGate(court: Node, wall: Wall, M: WayMats, out: number): void {
  const g = new Node();
  g.position.z = -out;
  court.add(g);
  const stone = M.freeCoping, brass = M.freeBrass;
  for (const s of [-1, 1]) {
    const x = s * (GATE_W / 2 + 0.5);
    const foot = put(g, boxWithUV(1.54, 0.26, 2.54), stone, x, 0.13, 0.2);
    wall.add(foot, true, 'wall', true);
    put(g, boxWithUV(1.43, 0.38, 2.14), stone, x, 0.45, 0.05);
    put(g, boxWithUV(1.55, 0.13, 2.31), stone, x, 0.705, 0.055);
    put(g, boxWithUV(1.42, 0.12, 2.04), brass, x, 0.83, 0);
    votives(g, M, x - s * 0.36, 0.26, 1.29, s);
    for (const edge of [-1, 1]) {
      put(g, shapes.cylinder(0.1, 0.13, 3.65, 8), stone, x + edge * 0.52, 2.7, 0.965);
    }
    const lancet = (r: number, bottom: number) => new Outline().moveTo(-r, bottom).lineTo(r, bottom)
      .lineTo(r, 3.4).lineTo(0.75 * r, 3.4 + r).lineTo(0, 3.4 + 1.78 * r)
      .lineTo(-0.75 * r, 3.4 + r).lineTo(-r, 3.4);
    put(g, shapes.extrude(lancet(0.44, 1.02), { depth: 0.12, bevelEnabled: false }), stone, x, 0, 0.936);
    put(g, shapes.extrude(lancet(0.36, 1.1), { depth: 0.03, bevelEnabled: false }), M.iron, x, 0, 1.04);
    put(g, shapes.octahedron().scale(0.083, 1.22, 0.07), brass, x, 2.53, 1.073);
    put(g, shapes.torus(0.253, 0.028, 5, 16), brass, x, 2.86, 1.082);
    star(g, M.column, x, 2.86, 1.115, 0.32);
    put(g, shapes.octahedron().scale(0.058, 0.134, 0.05), M.glass, x, 2.86, 1.149, false);
    put(g, boxWithUV(1.42, 0.12, 2.08), brass, x, 4.38, 0);
    put(g, boxWithUV(1.55, 0.23, 2.28), stone, x, 4.555, 0);
    put(g, boxWithUV(1.44, 0.17, 2.12), stone, x, 5.38, 0);
  }
  put(g, boxWithUV(6.73, 0.12, 2.16), stone, 0, 4.735, 0);
  put(g, boxWithUV(6.83, 0.14, 2.22), stone, 0, 5.31, 0);
  crest(g, M);
}
