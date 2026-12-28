// A roller can hold the chest at exactly the right height while the stop
// directly behind it is driven through the wood. Probe both iron leaves
// against the unbatched loads, including the returned oil on the way out.
import { Box3, Mat4, Node, Ray, Vec3, type Mesh } from '../../src/engine/api/index.ts';
import type { CastleMats } from '../../src/world/castle/mats';
import { freight, type Load } from '../../src/world/castle/porterCargo';
import { atTail } from '../../src/world/castle/unload';

function parcel(mats: CastleMats, load: Load) {
  const { root, roll } = freight(new Node(), mats, load, () => {});
  const deck = atTail(load, 125);
  root.position.set(-deck.x, deck.y, -deck.z);
  if (load === 'chest') root.rotation.y = Math.PI;
  else if (roll) roll.rotation.x = deck.roll;
  else root.rotation.x = -Math.atan(0.06);
  root.updateMatrixWorld(true);
  const points: Vec3[] = [];
  root.traverse(part => {
    const mesh = part as Mesh;
    if (!mesh.isMesh || (roll && mesh.name !== 'rolling hoop')) return;
    const { index, attributes: { position } } = mesh.geometry;
    const v = Array.from({ length: position.count }, (_, i) =>
      new Vec3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    const at = (k: number) => v[index ? index.getX(k) : k];
    for (let i = 0; i < (index?.count ?? v.length); i += 3) {
      const a = at(i), b = at(i + 1), c = at(i + 2);
      if (Math.min(a.y, b.y, c.y) < deck.y + 0.115) points.push(a, b, c);
    }
  });
  return points;
}

/** From the face holding the box, cloth or weave, or the end bearing on a hoop. */
export function endStops(bed: Node, mats: CastleMats) {
  const cask = bed.getObjectByName('cask stop') as Mesh;
  const parcelStop = bed.getObjectByName('parcel stop') as Mesh;
  const chest = parcel(mats, 'chest'), sack = parcel(mats, 'sack');
  const barrel = parcel(mats, 'barrel'), basket = parcel(mats, 'basket');
  const ray = new Ray(), hit = new Vec3(), turn = new Mat4(), size = new Box3();
  const probe = (leaf: Mesh, points: Vec3[], x: number, edge: number, raised = 0) => {
    const hoop = points === barrel;
    size.setFromBufferAttribute(leaf.geometry.attributes.position);
    turn.copy(bed.matrixWorld).invert().multiply(leaf.matrixWorld);
    ray.direction.set(0, hoop ? 1 : 0, hoop ? 0 : 1).transformDirection(turn);
    ray.origin.set(x, size.max.y - edge, hoop ? 0 : size.max.z).applyMatrix4(turn);
    ray.origin.y += raised;
    ray.origin.addScaledVector(ray.direction, -0.05);
    let nearest = Infinity;
    for (let i = 0; i < points.length; i += 3) {
      if (ray.intersectTriangle(points[i], points[i + 1], points[i + 2], false, hit)) {
        nearest = Math.min(nearest, hit.distanceTo(ray.origin) - 0.05);
      }
    }
    return nearest;
  };
  const fabric = (points: Vec3[]) => Math.min(...[0.0005, 0.004, 0.01, 0.02].map(y =>
    probe(parcelStop, points, 0, y)));
  let clearance = Infinity, old = Infinity, travel = -Infinity, soft = Infinity;
  const oil: number[] = [];
  let left = Infinity, right = Infinity, sampled = 0;
  return {
    step(t: number) {
      if (t < 58 && t % 2 === 0) {
        for (const lip of [cask, parcelStop]) {
          const x = lip === cask ? -0.049 : 0.049;
          const gap = probe(lip, chest, x, 0.032);
          clearance = Math.min(clearance, gap);
          travel = Math.max(travel, gap);
          old = Math.min(old, probe(lip, chest, x, 0.032, 0.037));
          sampled++;
        }
      }
      if (t === 65) {
        left = probe(cask, barrel, -0.061, 0);
        right = probe(cask, barrel, 0.061, 0);
        soft = fabric(sack);
      }
      if (t === 125 || t === 318 || t === 360) oil.push(fabric(basket));
    },
    report(measured: string[], faults: string[]) {
      const mm = (v: number) => (v * 1000).toFixed(1);
      measured.push('Stops ' + sampled + ' skid samples, under ' + mm(clearance) + ', hoops '
        + mm(left) + '/' + mm(right) + ', sack ' + mm(soft) + ', basket ' + oil.map(mm).join('/') + ' mm');
      if (!(sampled > 40 && clearance > 0.001 && travel < 0.008 && old < -0.02)) faults.push('Stop through skid');
      if (oil.length !== 3 || ![left, right, soft, ...oil].every(n => n >= -0.0005 && n <= 0.003)) {
        faults.push('Stop missed parcel');
      }
    },
  };
}
