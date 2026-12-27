// Wet rings on the oak. A mug leaves one when lifted. The spread towel takes them up on contact.
import {
  DataTexture, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mat4, type Mesh, Quat, UnlitMaterial, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { BAR, PLACES, TABLES } from '../data/tavern.ts';
import type { MugLedger, MugPlace } from '../game/mugs';

const LIMIT = 16;
const DRY = 65;
const RUB = 0.12;
type Mark = { x: number; z: number; y: number; left: number; wet: number };

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A thin film on the oak. Measure from the mug's foot in mm. Water gathers along one side,
 * breaks on the other and catches narrow reflections at the lip. The centre is bare wood. */
function wetRing() {
  const side = 192;
  const data = new Uint8Array(side * side * 4);
  // Keep the wood visible even at the pooled edge. Only the glints interrupt the grain.
  function water(i: number, edge: number, slope: number, height: number) {
    const film = smooth(-1, 1.8, edge);
    const glint = Math.pow(Math.max(0, slope), 12) * Math.exp(-Math.pow((edge - 1.7) / .92, 2));
    const reflected = height * (glint + .075 * Math.max(0, -slope) * smooth(6, 0, edge));
    data[i] = 2 + 211 * reflected;
    data[i + 1] = 2 + 225 * reflected;
    data[i + 2] = 3 + 230 * reflected;
    data[i + 3] = 255 * film * (.24 + .15 * smooth(3.8, .5, edge) + .16 * glint);
  }
  const drops = [[-38, 48, 6, 4.5], [-29, 55, 2.8, 2.3], [-45, 44, 1.9, 1.7],
    [29, -55, 4, 3.2], [36, -57, 2, 1.7], [55, 12, 2.5, 3.4], [12, -29, 3.1, 2.5]];
  const mm = 140 / side;
  const coord = (p: number) => (p + .5 - side / 2) * mm;
  const pixel = (x: number) => Math.round(x / mm + side / 2);
  for (let py = 0; py < side; py++) for (let px = 0; px < side; px++) {
    const x = coord(px), y = coord(py);
    const radius = Math.hypot(x, y);
    if (radius < 32 || radius > 58) continue;
    const i = (py * side + px) * 4;
    const a = Math.atan2(y, x);
    const centre = 45 + 1.4 * Math.sin(3 * a) + .8 * Math.cos(8 * a);
    const half = 3.6 + 2.9 * Math.sin(a - .8) + 1.6 * Math.sin(4 * a) + .7 * Math.cos(11 * a);
    const edge = half - Math.abs(radius - centre);
    const facing = Math.cos(a + .55) * Math.sign(radius - centre);
    if (edge > -1) water(i, edge, facing, .45 + .4 * Math.sin(a * 9) ** 2);
  }
  for (const [cx, cy, w, h] of drops) {
    for (let py = pixel(cy - h - 2); py <= pixel(cy + h + 2); py++) {
      for (let px = pixel(cx - w - 2); px <= pixel(cx + w + 2); px++) {
        const dx = (coord(px) - cx) / w, dy = (coord(py) - cy) / h;
        const d = Math.hypot(dx, dy);
        if (d < 1.2) water((py * side + px) * 4, (1 - d) * 5, (.85 * dx - .52 * dy) / Math.max(.001, d), 1);
      }
    }
  }
  const map = new DataTexture(data, side, side);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** Local, cosmetic traces only. Watch the shared mug ledger and the actual cloth on guest and host alike. */
export function barSpills(ledger: MugLedger, towel: Mesh) {
  const film = new UnlitMaterial({ map: wetRing(), transparent: true, depthWrite: false });
  const rings = new InstancedMesh(shapes.plane(.14, .14).rotateX(-Math.PI / 2), film, LIMIT);
  rings.name = 'ale rings';
  const marks: Mark[] = [];
  const matrix = new Mat4();
  const point = new Vec3(), size = new Vec3(), turn = new Quat(), up = new Vec3(0, 1, 0);
  const old: MugPlace[] = [];
  let rev = -1;

  function leave(x: number, z: number, y: number) {
    const same = marks.find(m => Math.abs(m.y - y) < 0.01 && Math.hypot(m.x - x, m.z - z) < 0.095);
    if (same) { same.left = DRY; return; }
    if (marks.length >= LIMIT) marks.shift();
    marks.push({ x, z, y, left: DRY, wet: 1 });
  }

  // This evening's first customers have already gone.
  for (const [x, z] of [[0.105, -0.31], [0.15, -0.12], [0.073, 0.016], [0.102, -1.4], [0.08, 1.22]]) {
    leave(BAR.x + x, PLACES.tap.z + z, BAR.top);
  }
  const table = TABLES.longTable;
  leave(table.x + 0.19, table.z + 0.86, table.top);
  leave(table.x - 0.23, table.z - 0.88, table.top);

  function draw() {
    rings.count = marks.length;
    marks.forEach(({ x, y, z, wet }, i) => {
      matrix.compose(point.set(x, y + 0.0012, z), turn.setFromAxisAngle(up, x * 43 + z * 15), size.set(wet, 1, wet));
      rings.setMatrixAt(i, matrix);
    });
    rings.instanceMatrix.needsUpdate = true;
    rings.boundingSphere = null;
  }
  draw();

  function step(dt: number) {
    let changed = false;
    if (ledger.rev !== rev) {
      rev = ledger.rev;
      for (const { id, place } of ledger.mugs) {
        const was = old[id];
        if ((was?.at === 'bar' || was?.at === 'table') && place.at !== was.at) {
          leave(was.x, was.z, was.at === 'bar' ? BAR.top : was.y);
          changed = true;
        }
        old[id] = place;
      }
    }
    const cloth = towel.position;
    const cos = Math.cos(towel.rotation.y), sin = Math.sin(towel.rotation.y);
    for (let i = marks.length - 1; i >= 0; i--) {
      const m = marks[i];
      m.left -= dt;
      if (towel.scale.x > 0.5 && Math.abs(cloth.y - m.y) < 0.012) {
        const dx = m.x - cloth.x, dz = m.z - cloth.z;
        if (Math.abs(dx * cos - dz * sin) < 0.113 && Math.abs(dx * sin + dz * cos) < 0.074) {
          m.left = Math.min(m.left, RUB);
        }
      }
      const wet = Math.min(1, m.left / RUB);
      if (wet === m.wet) continue;
      changed = true;
      if (wet <= 0) marks.splice(i, 1);
      else m.wet = wet;
    }
    if (changed) draw();
  }
  return { rings, step };
}
