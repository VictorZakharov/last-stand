import { Mat4, Vec3, type InstancedMesh, type Node } from '../../src/engine/api/index.ts';
import { CART } from '../../src/world/castle/freightCart';
import { atTail } from '../../src/world/castle/unload';

/** Compare actual roller crowns with the flat skids and bottle basket base,
 * then measure the distance to a round cask instead of a plane. */
export function rollerContact(bed: Node) {
  const bank = bed.getObjectByName('ash rollers') as InstancedMesh;
  const matrix = new Mat4(), point = new Vec3();
  const radius = bank.geometry.attributes.position.getZ(0);
  const prior = new Map<number, number>();
  let travel = 0, over = 0, total = 0, slip = 0, high = 0, worst = '';
  return {
    step(t: number) {
      if (t < 50 || t > 126 && t < 317 || t > 321) return;
      for (const load of ['chest', 'sack', 'basket', 'barrel'] as const) {
        if (load === 'chest' && t > 58 || load === 'sack' && t > 117 || load === 'barrel' && t > 177) continue;
        if (load === 'basket' && t > 126 && t < 317) continue;
        const support = atTail(load, t);
        let best = Infinity;
        for (let i = 0; i < bank.count; i++) {
          bank.getMatrixAt(i, matrix);
          point.setFromMatrixPosition(matrix);
          if (load !== 'chest' && Math.abs(point.x + support.x) > 0.02) continue;
          const dz = -point.z - support.z;
          if (load === 'chest') {
            if (Math.abs(dz) < 0.19) {
              high = Math.max(high, point.y + radius - CART.floor);
              best = Math.min(best, CART.floor - point.y - radius);
            }
          } else if (load === 'barrel') {
            const offset = Math.hypot(dz, support.y + 0.16 - point.y);
            best = Math.min(best, offset - 0.16 - radius);
          } else if (Math.abs(dz) < (load === 'sack' ? 0.092 : 0.106)) {
            const offset = (support.y - point.y - dz * 0.06) / Math.hypot(1, 0.06);
            best = Math.min(best, offset - radius);
            const angle = Math.atan2(matrix.elements[6], matrix.elements[5]);
            const last = prior.get(i);
            if (last !== undefined) {
              const diff = Math.atan2(Math.sin(angle - last), Math.cos(angle - last));
              travel += Math.abs(diff) * radius;
              if (t > 65 && t < 120) slip += Math.abs(diff) * radius;
            }
            prior.set(i, angle);
          }
        }
        total++;
        if (Math.abs(best) > over) {
          over = Math.abs(best);
          worst = load + ' ' + t.toFixed(2);
        }
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Roller support ${total} samples, ${(over * 1000).toFixed(1)} mm peak at ${worst}`);
      measured.push(`Rollers under parcels turned ${travel.toFixed(3)} m, idle slip ${slip.toFixed(3)} m`);
      if (!(total > 500 && over < 0.0025 && high < 0.0002 && travel > 1 && slip < 0.001)) {
        faults.push('Missing contact on inclined supply ways');
      }
    },
  };
}
