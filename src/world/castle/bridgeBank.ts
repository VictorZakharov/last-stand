// Gravel, tufted sedges and brown reed heads in the shelter of the bridge. A single vertex-coloured
// batch. On the steep banks a small stone sitting at the analytic height can miss the drawn slope.
import { GATE } from '../../data/castlePlan';
import { floats, type Mesh, type Node, Vec3 } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { waterRows } from './bridgeWater';
import { Laid } from './eased';

/** Altitude on the actual triangles by the piers. The clipped and original sheets share this bank. */
export function bankFloor(group: Node, joined = false) {
  const faces: number[][] = [];
  for (const part of group.children) {
    if (part.name !== 'land' || part.userData.roadPart === !joined) continue;
    for (const child of part.children) {
      const { attributes, index } = (child as Mesh).geometry;
      const p = attributes.position, ids = index!.array;
      for (let i = 0; i < ids.length; i += 3) {
        const a = ids[i], b = ids[i + 1], c = ids[i + 2];
        const x = p.getX(a), z = p.getZ(a);
        if (Math.abs(x - GATE.x) > 15 || z < 27 || z > 49) continue;
        const bx = p.getX(b) - x, bz = p.getZ(b) - z, cx = p.getX(c) - x, cz = p.getZ(c) - z;
        const area = bx * cz - bz * cx;
        if (Math.abs(area) < 1e-8) continue;
        faces.push([x, z, bx, bz, cx, cz, 1 / area, p.getY(a), p.getY(b), p.getY(c)]);
      }
    }
  }
  return (x: number, z: number) => {
    for (const f of faces) {
      const u = x - f[0], v = z - f[1];
      const b = (u * f[5] - v * f[4]) * f[6], c = (v * f[2] - u * f[3]) * f[6];
      if (b >= -1e-6 && c >= -1e-6 && b + c <= 1.000001) return f[7] * (1 - b - c) + f[8] * b + f[9] * c;
    }
    return NaN;
  };
}

type Floor = ReturnType<typeof bankFloor>;
type Tint = readonly [number, number, number];
const up = new Vec3(0, 1, 0);

/** Wet pebbles below the high-water line and larger stones with moss on their exposed faces. */
export function bridgeBank(floor: Floor) {
  const laid = new Laid(), tones: number[] = [], random = mulberry(51824);
  function put(p: Vec3, n: Vec3, tint: Tint, light = 1) {
    tones.push(tint[0] * light, tint[1] * light, tint[2] * light);
    return laid.corner(p, n, 0, 0);
  }
  function stone(x: number, z: number, r: number, water: number) {
    const y = floor(x, z);
    if (!Number.isFinite(y) || y < water - r * 0.45 || Math.abs(x - GATE.x) < 3.2 + r) return;
    const turn = random() * TAU, lift = (0.29 + random() * 0.38) * r;
    const moss = r > 0.18 && y > water && random() < 0.7;
    const rock: Tint = random() > 0.45 ? [0.26, 0.22, 0.16] : [0.19, 0.19, 0.17];
    const top: Tint = moss ? [0.13, 0.19, 0.046] : rock;
    const shade = (y < water + 0.16 ? 0.48 : 0.87) + random() * 0.33;
    const crown = put(new Vec3(x, y + lift, z), up, top, shade * 1.22);
    const sides = 6, edge = [], shoulder = [];
    for (let k = 0; k < sides; k++) {
      const a = turn + k * TAU / sides, normal = new Vec3(Math.cos(a), 0.48, Math.sin(a)).normalize();
      const width = r * (0.84 + random() * 0.24), dx = normal.x * width, dz = normal.z * width * 0.78;
      const bed = floor(x + dx, z + dz);
      const low = Math.min(y, bed) - 0.27 * r;
      edge.push(put(new Vec3(x + dx, low, z + dz), normal, rock, shade * 0.38));
      shoulder.push(put(new Vec3(x + dx * 0.76, y + lift * (0.49 + random() * 0.38), z + dz * 0.76),
        normal, moss && k % 3 ? top : rock, shade));
    }
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      const normal = new Vec3(Math.cos(turn + k * TAU / sides), 0, Math.sin(turn + k * TAU / sides));
      laid.quad(edge[k], edge[j], shoulder[j], shoulder[k], normal);
      laid.triangle(shoulder[k], shoulder[j], crown, up);
    }
  }
  function rush(x: number, z: number, wet: boolean) {
    const p = new Vec3(x, floor(x, z) - 0.06, z);
    const h = wet ? 0.64 + random() * 0.47 : 0.23 + random() * 0.21;
    const tint: Tint = random() < 0.5 ? [0.18, 0.27, 0.047] : [0.33, 0.32, 0.073];
    // Curled blades around a common root. Two sides as the litter material is single sided.
    for (let i = 0; i < 7; i++) {
      const a = (i + random()) * TAU / 7, dx = Math.cos(a), dz = Math.sin(a);
      const out = new Vec3(-dx, 0.44, -dz).normalize();
      const length = h * (0.48 + random() * 0.45), reach = (0.22 + random() * 0.46) * length;
      const blade = (width: number, y: number, lean: number) => put(new Vec3(p.x + dx * lean + dz * width,
        p.y + y * length, p.z + dz * lean - dx * width), out, tint, 0.35 + y * 0.92);
      const l = blade(-0.018, 0, 0), r = blade(0.018, 0, 0);
      const b = blade(-0.023, 0.68, reach * 0.31), c = blade(0.023, 0.68, reach * 0.31);
      const tip = blade(0, 1, reach);
      for (let side = 0; side < 2; side++) {
        laid.quad(l, r, c, b, out);
        laid.triangle(b, c, tip, out);
        out.negate();
      }
    }
    if (!wet) return;
    const bend = 0.13 * (random() - 0.5);
    let last: number[] = [];
    for (const [y, r] of [[0, 0.012], [h - 0.17, 0.009], [h - 0.15, 0.031], [h, 0.027], [h + 0.025, 0.005]]) {
      const row = [];
      for (let i = 0; i < 4; i++) {
        const n = new Vec3(Math.cos(i * TAU / 4), 0, Math.sin(i * TAU / 4));
        row.push(put(new Vec3(x + bend * y + n.x * r, p.y + y, z + n.z * r), n,
          y < h - 0.16 ? tint : [0.17, 0.053, 0.018], y > h ? 1.5 : 1));
      }
      if (last.length) for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4, a = (k + 0.5) * TAU / 4;
        laid.quad(last[k], last[j], row[j], row[k], new Vec3(Math.cos(a), 0, Math.sin(a)));
      }
      last = row;
    }
  }
  for (const { x, z, nx, nz, y } of waterRows()) {
    const d = Math.abs(x - GATE.x);
    if (d < 4 || d > 9.5) continue;
    for (const side of [-1, 1]) {
      let low = 0, high = 5;
      for (let k = 0; k < 8; k++) {
        const mid = 0.5 * (low + high);
        if (floor(x + nx * side * mid, z + nz * side * mid) > y) high = mid;
        else low = mid;
      }
      const a = x + nx * side * high, b = z + nz * side * high;
      if (Math.abs(floor(a, b) - y) > 0.1 || Math.abs(a - GATE.x) < 3.75) continue;
      if (random() > 0.4) rush(a, b, true);
      for (let i = 0; i < 5; i++) {
        const off = side * random() * 0.94, shift = (random() - 0.5) * 1.12;
        stone(a + nx * off + nz * shift, b + nz * off - nx * shift, i ? 0.05 + random() * 0.11 : 0.31, y);
      }
    }
  }
  for (const side of [-1, 1]) for (const z of [34.1, 44.25]) {
    const x = GATE.x + side * 4.1;
    rush(x, z, false);
    rush(x + side * 0.41, z - 0.22, false);
    for (let i = 0; i < 9; i++) stone(x + side * (random() * 2 - 0.55), z + random() - 0.45,
      i ? 0.05 + random() * 0.09 : 0.36, -1.5);
  }
  const made = laid.geometry();
  made.setAttribute('color', floats(tones, 3));
  return made;
}
