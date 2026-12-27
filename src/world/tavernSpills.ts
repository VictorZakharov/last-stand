// Wet rings on the oak. A mug leaves one when lifted. The spread towel takes them up on contact.
import { InstancedMesh, LitMaterial, Mat4, mergeGeometries, type Mesh, Quat, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { BAR, PLACES, TABLES } from '../data/tavern.ts';
import type { MugLedger, MugPlace } from '../game/mugs';

const LIMIT = 16;
const DRY = 65;
const RUB = 0.12;
type Mark = { x: number; z: number; y: number; left: number; wet: number };

/** A broken amber ring with a heavier edge where the mug tipped, and a few drops beside it. */
function wetRing() {
  const rim = shapes.lathe([new Vec2(0.053, 0), new Vec2(0.05, 0.0008), new Vec2(0.042, 0.001),
    new Vec2(0.04, 0)], 30, 0, 5.66);
  const p = rim.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getX(i), p.getZ(i));
    const width = 1 + 0.048 * Math.sin(6 * angle) + 0.035 * Math.sin(13 * angle);
    p.setX(i, p.getX(i) * width);
    p.setZ(i, p.getZ(i) * width);
  }
  rim.computeVertexNormals();
  const drops = [[-0.036, 0.047, 0.014], [-0.062, 0.035, 0.006], [-0.027, 0.067, 0.004],
    [0.028, -0.055, 0.008], [0.051, -0.044, 0.003]];
  return mergeGeometries([rim, ...drops.map(([x, z, r]) =>
    shapes.sphere(1, 9, 4).scale(r, 0.0013, r * 0.73).translate(x, 0, z))]);
}

/** Local, cosmetic traces only. Watch the shared mug ledger and the actual cloth on guest and host alike. */
export function barSpills(ledger: MugLedger, towel: Mesh) {
  const rings = new InstancedMesh(wetRing(), new LitMaterial({ color: 0x78320b, roughness: 0.23 }), LIMIT);
  rings.name = 'ale rings';
  rings.receiveShadow = true;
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
