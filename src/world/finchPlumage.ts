// Pip faces +z. Section dimensions and feather positions are in millimetres.
// The same loft as the carved chess pieces keeps one continuous skin through
// the breast and shoulders. Each moving part merges into one coloured mesh.
import { Color, floats, type Geometry, LitMaterial, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { featherCoat, layCoat } from './finchCoat';
import { carving } from './carving';
import { part } from './decorKit';
import { keepApart } from './rooms';

type XYZ = [number, number, number];
const ink = 0x112032, deep = 0x103956, teal = 0x057e89, lagoon = 0x1fbcb1;
const pearl = 0xffedbb, honey = 0xec8c25;

function joint(parent: Node, name: string, x = 0, y = 0, z = 0): Node {
  const node = new Node();
  node.name = name;
  node.position.set(x / 1000, y / 1000, z / 1000);
  parent.add(node);
  return node;
}

export function plumage(cage: Node, perch: number) {
  const paint = new LitMaterial({ vertexColors: true, roughness: 0.78 });
  function skin(node: Node, geo: Geometry, shade: number | ((x: number, y: number, z: number, i: number) => number),
    at: XYZ = [0, 0, 0], rot: XYZ = [0, 0, 0]): void {
    const pos = geo.getAttribute('position'), colors = floats(pos.count * 3, 3), c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) * 1000, y = pos.getY(i) * 1000, z = pos.getZ(i) * 1000;
      c.setHex(typeof shade === 'number' ? shade : shade(x, y, z, i));
      const fleck = 1 + 0.058 * Math.sin(3 * y + 0.9 * z + 1.1 * x);
      colors.setXYZ(i, c.r * fleck, c.g * fleck, c.b * fleck);
    }
    geo.setAttribute('color', colors);
    const mesh = part(node, geo, paint, [at[0] / 1000, at[1] / 1000, at[2] / 1000], rot);
    mesh.castShadow = false; // The room's baked light would keep a bird at its old position.
  }
  function spot(node: Node, shade: number, at: XYZ, radii: XYZ, yaw = 0): void {
    skin(node, shapes.sphere(0.001, 12, 8).scale(...radii), shade, at, [0, yaw, 0]);
  }
  function curve(node: Node, shade: number, r: number, path: XYZ[]): void {
    const arc = new shapes.CatmullRom3(path.map(p => new Vec3(...p).multiplyScalar(0.001)));
    skin(node, shapes.tube(arc, path.length + 1, r * 0.001, 5), shade);
  }
  // Closed, cambered vanes. Taper both edges to the same point and carry a
  // lighter edge down one flag. The rachis curves back towards the tip.
  function vane(node: Node, at: XYZ, length: number, width: number, rot: XYZ, base: number, edge: number,
    tip = edge, bow = 0.05): void {
    const steps = [1, 0.91, 0.76, 0.52, 0.24, 0];
    const geo = carving(steps.map((u, i) => [0, length * bow * u * u, -length * u,
      width * [0.012, 0.56, 0.86, 1, 0.83, 0.19][i], width * (0.235 - 0.21 * u)]), 8, Math.PI / 2);
    skin(node, geo, (x, _y, _z, i) => i < 16 ? tip : x > width * 0.62 ? edge : base, at, rot);
  }

  const feet = joint(cage, 'Pip', 0, perch * 1000 + 13);
  const body = joint(feet, 'finch breast', 0, 38);
  const head = joint(body, 'finch head', 0, 113, 41);
  const eyes = joint(head, 'finch eyes', 0, 13, 0);
  const bill = joint(head, 'finch bill', 0, 0, 48);
  const tail = joint(body, 'finch tail', 0, 37, -89);
  const crest = joint(head, 'finch crest', 0, 48, -4);
  const coat = featherCoat();
  part(body, layCoat(carving([
    [0, -8, -13, 0, 0], [0, -4, -10, 23, 41], [0, 6, -11, 42, 70],
    [0, 22, -18, 54, 93], [0, 37, -21, 62, 107], [0, 54, -12, 66, 103],
    [0, 72, 1, 64, 92], [0, 89, 16, 58, 74], [0, 103, 26, 51, 59],
    [0, 118, 34, 43, 44], [0, 133, 35, 26, 29], [0, 138, 34, 0, 0],
  ], 32), 32, false), coat).castShadow = false;
  // A pale eyebrow, dark eye stripe and cream cheek follow the surface of the skull.
  part(head, layCoat(carving([
    [0, -37, 1, 0, 0], [0, -29, 5, 35, 39], [0, -19, 6, 45, 47],
    [0, -10, 6, 50, 53], [0, -5, 5, 52, 55], [0, 3, 4, 53, 56],
    [0, 14, 1, 54, 57], [0, 20, 0, 53, 56], [0, 25, -2, 52, 53],
    [0, 30, -3, 49, 51], [0, 36, -6, 46, 47], [0, 45, -9, 39, 39],
    [0, 52, -11, 27, 26], [0, 56, -12, 14, 16], [0, 57, -12, 0, 0],
  ], 36), 36, true), coat).castShadow = false;
  // Upper mandible arches over a shorter lower jaw. The hinge stays at the gape.
  skin(head, carving([[0, 4, 44, 18, 11], [0, 5, 56, 17, 10], [0, 4, 67, 12, 7],
    [0, 1, 78, 6, 4], [0, -4, 86, 0, 0]], 12, Math.PI / 2),
    (_x, y) => y < 0 ? 0x462c20 : y < 7 ? 0xbc7036 : 0xffca6d);
  skin(bill, carving([[0, -4, 0, 15, 7], [0, -6, 11, 14, 6],
    [0, -5, 24, 9, 4], [0, -4, 36, 0, 0]], 12, Math.PI / 2), 0xcf7629);
  for (let k = -2; k <= 2; k++) {
    vane(crest, [k * 6, -4, 6], 75 - 9 * Math.abs(k), 12,
      [0.88 - 0.12 * Math.abs(k), k * 0.137, 0], k === 0 ? honey : teal, lagoon, k === 0 ? 0xffbb37 : deep, -0.21);
    vane(tail, [k * 6, -Math.abs(k) * 1.8, 0], 155 - Math.abs(k) * 15, 11,
      [0, k * 0.073, 0], deep, teal, k === 0 ? pearl : lagoon);
  }
  const wings = [-1, 1].map(s => {
    // Glints sit in front of the iris, the entire eye closes at the lid line.
    const yaw = s * 0.87;
    spot(eyes, 0xbc893e, [s * 40, 0, 37], [11, 11, 3.5], yaw);
    spot(eyes, 0x060c14, [s * 41.7, 0, 38.6], [9.7, 9.7, 4.4], yaw);
    spot(eyes, 0xfff9de, [s * 43.2, 3.3, 43.6], [2.5, 2.5, 1.2], yaw);
    spot(head, 0x462415, [s * 11.5, 8, 66], [1.6, 1.3, 2.3]);
    const foot = s * 23;
    curve(feet, 0x94513a, 3.3, [[foot, 0, 0], [foot, 17, -9], [foot, 28, -6], [foot, 46, 7]]);
    for (const d of [-1, 0, 1]) {
      curve(feet, 0xc47b46, 1.85, [[foot, 4, -3], [foot + d * 6, 2, 4],
        [foot + d * 9, -4, 12], [foot + d * 10, -13, 14]]);
      curve(feet, 0x48261c, 1.15, [[foot + d * 10, -13, 14], [foot + d * 10, -18, 13], [foot + d * 10, -21, 10]]);
    }
    curve(feet, 0x9a603c, 2, [[foot, 3, 0], [foot - s * 6, -2, -11], [foot - s * 7, -14, -14]]);
    const wing = joint(body, 'finch wing', s * 51, 83, 18);
    const fan = joint(wing, 'finch primaries');
    // Fill the leading edge between the shoulder and first long feather.
    skin(fan, carving([[0, -18, -101, 0, 0], [s * 8, -23, -66, 11, 19],
      [s * 11, -19, -35, 15, 31], [s * 8, -11, -5, 16, 27],
      [0, -6, 10, 9, 18], [0, -4, 19, 0, 0]], 14, Math.PI / 2), deep);
    // The outer primaries sweep away from the wrist in flight. Shorter rows of
    // scalloped coverts shingle over their roots on the folded wing.
    for (let j = 0; j < 8; j++) {
      const length = 173 - j * 10;
      vane(fan, [s * 10, -j * 3, -5], length, 11, [-0.136 - j * 0.066, -0.04 * s, s * 1.37],
        ink, j < 4 ? 0x397e92 : deep, j < 3 ? 0x52c6bd : 0x326080);
    }
    for (let row = 0; row < 3; row++) for (let j = 0; j < 6 - row; j++) {
      vane(wing, [s * (21 + 2 * row), 3 - j * 4, 2 + row * 6], 103 - 21 * row - j * 5, 12,
        [-0.08 - j * 0.126, -s * 0.026, s * 1.42], row ? teal : deep, lagoon, row === 1 ? pearl : teal);
    }
    return { wing, fan };
  });
  for (const node of [feet, body, head, eyes, bill, tail, crest, ...wings.flatMap(w => [w.wing, w.fan])]) keepApart(node, true);
  return { feet, body, head, eyes, bill, tail, crest, wings };
}
