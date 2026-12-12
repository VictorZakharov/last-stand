// The Mage's regalia. The clasp gathers the folds to a point in front. The same brass lozenge appears at
// the brow and in the braid. The braid is painted once and follows the existing skirt simulation.
import { DynamicDrawUsage, floats, Geometry, type Material, Mesh, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { TAU, clamp, lerp } from '../../util';
import { lod, scaleUV, TILE } from './armor';
import type { Sculpt } from './shapes';

const WIDTH = 1024, HEIGHT = 512;
let embroidery: ReturnType<typeof textureFromCanvas> | undefined;

/** Gold cord either side of a diamond chain. The vertical tapes lie inside two columns of the coat
 * either side of its opening, the back seam inside one. The bottom strip also trims the cowl and cuffs. */
export function braid() {
  if (embroidery) return embroidery;
  const canvas = canvasOf(WIDTH, HEIGHT), c = ctx2d(canvas);
  c.fillStyle = '#361a21';
  c.fillRect(0, 0, WIDTH, HEIGHT);
  const tape = (x: number, y: number, length: number, width: number, turn: number, count: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(length / count, width);
    c.fillStyle = '#32181c';
    c.fillRect(0, -0.5, count, 1);
    c.fillStyle = '#efb965';
    for (const edge of [-0.46, 0.36]) c.fillRect(0, edge, count, 0.1);
    c.lineWidth = 0.056;
    c.strokeStyle = '#da934c';
    for (let k = 0; k < count; k++) {
      c.beginPath();
      c.moveTo(k, 0);
      c.lineTo(k + 0.5, -0.3);
      c.lineTo(k + 1, 0);
      c.lineTo(k + 0.5, 0.3);
      c.closePath();
      c.stroke();
      c.fillRect(k + 0.44, -0.08, 0.12, 0.16);
    }
    c.restore();
  };
  for (const x of [14, WIDTH - 14]) tape(x, 0, HEIGHT - 14, 24, Math.PI / 2, 19);
  c.fillStyle = '#d29846';
  for (const x of [WIDTH / 2 - 5, WIDTH / 2 + 2]) c.fillRect(x, 0, 3, HEIGHT);
  tape(0, HEIGHT - 15, WIDTH, 27, 0, 30);
  embroidery = textureFromCanvas(canvas);
  return embroidery;
}

/** Use the skirt's existing triangles for the border. Two contiguous ranges keep the same draw count
 * as its original wool and hem. The reverse stays lined, including under the gold. */
export function faceSkirt(g: Geometry, columns: number, bodyRows: number, radius: number, length: number): void {
  const wool: number[] = [], trim: number[] = [], index = g.index!;
  for (let k = 0; k < index.count; k += 3) {
    const cell = Math.floor(k / 6), u = cell % columns;
    const edge = u < 2 || u >= columns - 2 || Math.abs(u + 0.5 - columns / 2) < 1 || cell >= columns * bodyRows;
    (edge ? trim : wool).push(index.getX(k), index.getX(k + 1), index.getX(k + 2));
  }
  g.setIndex(wool.concat(trim));
  g.clearGroups();
  g.addGroup(0, wool.length, 0);
  g.addGroup(wool.length, trim.length, 1);
  scaleUV(g, TILE / (TAU * radius), TILE / length);
  // Darken the valleys of the eight existing folds without changing how the cloth sits on the thighs.
  const uv = g.attributes.uv, shade = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (i >= bodyRows * (columns + 1) && v > 0) uv.setY(i, 0.058);
    const valley = 0.5 - 0.5 * Math.sin(u * TAU * 8);
    const light = 1.15 - 0.62 * valley ** 2 * (1 - 0.6 * v);
    shade.fill(light, 3 * i, 3 * i + 3);
  }
  g.setAttribute('color', floats(shade, 3));
}

/** A border on the capelet's last rows, in the very same moving grid. The wool repeats four times
 * across the original hood and twice down it. The woven hem samples the bottom strip of the braid. */
export function faceCape(mesh: Mesh, wool: Material, trim: Material): void {
  const g = mesh.geometry, uv = g.attributes.uv;
  const { across, down, rows } = g.userData.grid as { across: number; down: number; rows: number[] };
  let start = down - 2;
  while (start > 0 && rows[start] > 0.95) start--;
  const split = start * (across - 1) * 6;
  g.addGroup(0, split, 0);
  g.addGroup(split, g.index!.count - split, 1);
  for (let i = 0; i < uv.count; i++) {
    const row = Math.floor(i / across);
    const v = row >= start ? (1 - rows[row]) * 0.058 / (1 - rows[start]) : 1 - rows[row];
    uv.setXY(i, uv.getX(i) / 4, v);
  }
  mesh.material = [wool, trim];
}

/** A folded wrap resting on the capelet. Each successive ridge spreads farther over the shoulders.
 * The rolls dip farther down the back where they hang free of the clasp. */
export function mantle(parent: Node, cloth: Material) {
  const sides = lod(48, 32);
  // Across a fold, from the turned-in top to the underside of the hem. Heights run down the wrap.
  const profile = [
    [0.14, -0.055], [0.035, -0.02], [0, 0], [0.05, 0.012], [0.14, 0.017], [0.22, 0.012], [0.28, 0],
    [0.29, -0.003], [0.33, 0.009], [0.43, 0.022], [0.54, 0.017], [0.6, 0.002],
    [0.61, -0.002], [0.67, 0.013], [0.76, 0.025], [0.84, 0.02], [0.9, 0.008], [1, 0.005], [1, -0.045],
  ];
  const points: number[] = [], uv: number[] = [], index: number[] = [];
  const pull: number[] = [];
  for (const [v, fold] of profile) {
    for (let k = 0; k <= sides; k++) {
      const u = k / sides, a = u * TAU, x = Math.sin(a), z = Math.cos(a);
      const side = Math.abs(x), back = Math.max(0, -z);
      const spread = Math.min(1, side * 1.65 + back);
      const top = 0.255 + spread * (0.065 + 0.011 * x + 0.024 * back);
      const drop = 0.044 + spread * (0.043 + 0.083 * back ** 3) + 0.016 * x * z;
      // Let the ridges converge at one shoulder, then die into the deeper diagonal
      // fold at the other. The lowest fold hangs clear of the embroidered edge.
      const slack = Math.sin(v * Math.PI) * back;
      const drape = v + slack * (0.13 * x - 0.079 * Math.sin(4 * a + v * 4));
      const y = top - drape * drop + fold * spread * 0.28 + 0.007 * Math.sin(3 * a + v * 4) * spread
        - 0.014 * back ** 4 * Math.sin(v * Math.PI) - 0.025 * back * (1 - v);
      const relief = fold < 0 ? fold : fold * (1 - back * (0.57 + 0.34 * Math.sin(3 * a - 6 * v)));
      const rx = lerp(0.144, 0.276, v) + fold;
      const rz = lerp(0.146, 0.156, v) + relief * (0.32 + spread * 0.68) + 0.027 * side + back * 0.014;
      points.push(rx * x, y, rz * z);
      pull.push((back + 0.18 * side) * (1 - v) ** 2);
      uv.push(u * 3, (1 - v) * 0.6 - fold * 2);
    }
  }
  const stride = sides + 1;
  for (let row = 1; row < profile.length; row++) {
    for (let k = 0; k < sides; k++) {
      const i = row * stride + k;
      index.push(i, i + 1, i - stride, i + 1, i + 1 - stride, i - stride);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(points, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new Mesh(g, cloth);
  mesh.name = 'Mage mantle';
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  const pos = g.attributes.position;
  pos.setUsage(DynamicDrawUsage);
  g.attributes.normal.setUsage(DynamicDrawUsage);
  // Shear the upper folds with the nape. The clasp, shoulders and hem carry
  // almost none of the motion. Keep a little slack on the compressed side.
  let turn = 0, bend = 0, lastTurn = 0, lastBend = 0;
  return (dt: number, yaw: number, pitch: number) => {
    const follow = dt ? 1 - Math.exp(-12 * dt) : 1;
    turn += (clamp(yaw, -1, 1) - turn) * follow;
    bend += (clamp(pitch, -0.6, 0.6) - bend) * follow;
    if (Math.abs(turn - lastTurn) + Math.abs(bend - lastBend) < 0.008) return;
    lastTurn = turn; lastBend = bend;
    for (let i = 0; i < pull.length; i++) {
      const x = points[i * 3], y = points[i * 3 + 1], z = points[i * 3 + 2], w = pull[i];
      const shift = turn * w;
      pos.setXYZ(i, x + z * shift * 0.25, y + x * shift * 0.17 + bend * w * 0.04,
        z - x * shift * 0.16 - Math.abs(shift) * 0.008);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  };
}

/** Stepped bezel, recessed dark line and four polished facets, facing +z. */
export function lozenge(size: number): Geometry {
  const points: number[] = [], shades: number[] = [];
  const section = [
    [0, -0.12, 0.38], [0.5, -0.08, 0.4], [0.5, 0.015, 0.78], [0.44, 0.08, 1.25],
    [0.38, 0.08, 0.87], [0.35, 0.035, 0.14], [0.31, 0.035, 0.09], [0.27, 0.09, 1], [0, 0.22, 1.34],
  ];
  const corner = (ring: number, k: number) => {
    const [r, z, shade] = section[ring];
    points.push(size * r * Math.sin(k * TAU / 4), size * r * Math.cos(k * TAU / 4), size * z);
    shades.push(shade, shade, shade);
  };
  for (let j = 1; j < section.length; j++) {
    for (let k = 0; k < 4; k++) {
      if (j > 1) { corner(j - 1, k); corner(j, k); corner(j - 1, k + 1); }
      if (j < section.length - 1) { corner(j, k); corner(j, k + 1); corner(j - 1, k + 1); }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(points, 3));
  g.setAttribute('color', floats(shades, 3));
  g.computeVertexNormals();
  return g;
}

/** An arrow-shaped buckle, bars meeting at the corners. */
export function clasp(sculpt: Sculpt, spine: Node, brass: Material): void {
  const corners = [[-0.042, -0.028], [0.019, -0.028], [0.043, 0], [0.019, 0.028], [-0.042, 0.028]];
  for (let k = 0; k < corners.length; k++) {
    const [x, y] = corners[k], [a, b] = corners[(k + 1) % corners.length];
    sculpt.add(shapes.box(Math.hypot(a - x, b - y) + 0.005, 0.008, 0.009), brass, spine,
      [(x + a) / 2, 0.02 + (y + b) / 2, 0.16], [0, 0, Math.atan2(b - y, a - x)]);
  }
}
