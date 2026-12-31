// The small river fed from the east follows the existing cut below the
// gate. Plain geometry for the scenery worker, lit by the pass's water look.
import { GATE } from '../../data/castlePlan';
import { floats, type Node, Vec3 } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { boulderGeo } from '../rockGeo';
import { piece } from '../solids';
import { bankFloor, bridgeBank } from './bridgeBank';
import { waterRows, WEIR, WET_HALF } from './bridgeWater';
import { Laid } from './eased';
import { framed } from './joinery';
import type { CastleMats } from './mats';
import { landHigh } from './pass/lie';
import { block, put } from './wallwork';

type Row = ReturnType<typeof waterRows>[number];

/** Hold back the water where the crag falls away. The two iron grates
 * disappear into the stream, with the coping bedded in both banks. */
function weir(parent: Node, mats: CastleMats, { x, z, nx, nz }: Row) {
  const node = framed(parent, x, 0, z, Math.atan2(nz, -nx));
  const { half, top, foot } = WEIR;
  block(node, 2 * half, top - foot, 0.8, 0, foot, 0, mats.wall);
  for (let i = -5; i <= 5; i++) block(node, 0.83, 0.19, 0.94, i * 0.84, top, 0, mats.trim);
  for (const dx of [-1.45, 1.45]) {
    block(node, 1.64, 1.32, 0.08, dx, top - 1.53, 0.38, mats.dark);
    block(node, 2.16, 0.22, 0.32, dx, top - 0.255, 0.42, mats.trim);
    for (const side of [-1, 1]) block(node, 0.23, 1.6, 0.34, dx + side * 0.92, top - 1.86, 0.44, mats.trim);
    for (let k = -3; k <= 3; k++) block(node, 0.065, 1.3, 0.08, dx + 0.2 * k, top - 1.5, 0.45, mats.iron);
  }
}

function banks(parent: Node, mats: CastleMats, rows: Row[]) {
  const rng = mulberry(4372), reeds = new Laid();
  const stones = Array.from({ length: 10 }, (_, k) => boulderGeo(318 + k, 1, k < 4 ? 1 : 0));
  // Clumps on alternate banks. Find the shore itself, as the two banks
  // start at different heights at the east end.
  for (const { x, z, nx, nz, y, along } of rows) {
    if (along < 1 || Math.abs(x - GATE.x) <= 9.5 || rng() < 0.25) continue;
    const side = rng() < 0.5 ? -1 : 1;
    let low = 0, high = WET_HALF;
    for (let k = 0; k < 6; k++) {
      const off = (low + high) / 2;
      if (landHigh(x + nx * side * off, z + nz * side * off) > y) high = off;
      else low = off;
    }
    if (!low) continue;
    const a = x + nx * side * low, b = z + nz * side * low;
    const size = 0.23 + 0.47 * rng();
    for (let k = 0; k < 3; k++) {
      const radius = k ? size * (0.25 + rng() * 0.47) : size;
      const shift = k === 0 ? 0 : size * (k === 1 ? 1 : -1);
      const rock = put(parent, stones[(k ? 4 : 0) + Math.floor(rng() * (k ? 6 : 4))],
        k ? mats.stone : mats.rubble, a + shift * nz, y - radius * 0.23, b - shift * nx, rng() * TAU);
      rock.scale.set(radius * 1.14, radius * (0.62 + 0.47 * rng()), radius);
      rock.castShadow = false;
    }
    if (rng() < 0.44) continue;
    for (let k = 0; k < 12; k++) {
      const angle = rng() * TAU, dx = Math.sin(angle), dz = Math.cos(angle);
      const u = a + (rng() - 0.5) * 0.56, v = b + (rng() - 0.5) * 0.56;
      const foot = Math.min(y - 0.4, landHigh(u, v) - 0.18);
      const h = 0.3 + rng() * 0.65, lean = 0.12 + rng() * 0.26;
      const normal = new Vec3(-dx, 0.3, -dz).normalize();
      const corner = (w: number, height: number, out: number) => reeds.corner(
        new Vec3(u + dx * out + dz * w, height, v + dz * out - dx * w), normal, 0, 0);
      const l = corner(-0.023, y + h * 0.57, lean * 0.36), r = corner(0.023, y + h * 0.57, lean * 0.36);
      reeds.quad(corner(-0.018, foot, 0), corner(0.018, foot, 0), r, l, normal);
      reeds.triangle(l, r, corner(0, y + h, lean), normal);
    }
  }
  put(parent, reeds.geometry(), mats.leaf, 0, 0, 0).castShadow = false;
}

export function gateRiver(parent: Node, mats: CastleMats): void {
  const rows = waterRows(), node = piece(parent, 'gate river');
  node.userData.mergeApart = true;
  const surface = new Laid(), colours: number[] = [];
  const up = new Vec3(0, 1, 0), steps = 12;
  for (const { x, z, nx, nz, y, along } of rows) {
    for (let i = 0; i <= steps; i++) {
      const off = (2 * i / steps - 1) * WET_HALF;
      const point = new Vec3(x + nx * off, y, z + nz * off);
      const k = surface.corner(point, up, off, -along);
      // tarnLook's red gives the speed of the ripples down the current;
      // green catches foam and pebbles in the shallows.
      const depth = y - landHigh(point.x, point.z);
      colours.push(0.21, 1 - Math.min(1, Math.max(0, depth / 1.62)), 0);
      if (along > 0 && i) surface.quad(k - steps - 2, k - steps - 1, k, k - 1, up);
    }
  }
  const made = surface.geometry();
  made.setAttribute('color', floats(colours, 3));
  put(node, made, mats.tarn, 0, 0, 0).castShadow = false;
  weir(node, mats, rows[0]);
  banks(node, mats, rows);
  put(node, bridgeBank(bankFloor(parent)), mats.litter, 0, 0, 0).castShadow = false;
}
