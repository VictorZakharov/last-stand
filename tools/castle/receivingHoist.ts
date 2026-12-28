// Check the actual faces in the scale's frame. A centred load can still
// stick out past the shutter, especially the cask on its iron hoops.
import { boundsOf, Box3, growByNode, Raycaster, Vec3, type Node } from '../../src/engine/api/index.ts';
import type { Goods } from '../../src/world/castle/dayBook';
import type { receiving } from '../../src/world/castle/receiving';

const mm = (n: number) => (1000 * n).toFixed(2);

/** Measure the moving load against the inside faces of the hoist and its gate. */
export function receivingHoist({ base, platform, shutter, side, winch, ropes }: ReturnType<typeof receiving>) {
  const p = new Vec3(), cast = new Raycaster();
  const front = new Vec3(0, 0, 1), back = new Vec3(0, 0, -1), down = new Vec3(0, -1, 0);
  const origin = base.getWorldPosition(new Vec3());
  function face(node: Node, x: number, y: number, z: number, direction: Vec3) {
    cast.set(p.set(x, y, z).add(origin), direction);
    const hit = cast.intersectObject(node)[0];
    if (!hit) throw Error('Missing scale face at ' + [x, y, z].join(','));
    return hit.point.sub(origin);
  }
  let wings = Infinity, drum = Infinity, deck = Infinity, parcel = Infinity, seat = 0, tie = 0;
  let canary = false, returned = 0;
  const housed = new Set<Goods>();
  const box = new Box3();
  function cargo(node: Node) {
    node.updateWorldMatrix(true, true);
    box.makeEmpty();
    // Ignore the unit template of the idle grain emitter.
    for (const part of node.children) if (part.visible) growByNode(box, part, true);
  }
  return {
    sample(node: Node, load: Goods, rejected: boolean) {
      base.updateWorldMatrix(true, true);
      cargo(node);
      seat = Math.max(seat, Math.abs(box.min.y - origin.y - platform.position.y));
      if (rejected) {
        returned++;
        return;
      }
      housed.add(load);
      const inside = face(shutter, 0, 0.85, 0, front).z;
      parcel = Math.min(parcel, inside - (box.max.z - origin.z));
      if (load === 'barrel') {
        node.position.z += 0.035;
        cargo(node);
        canary = box.max.z - origin.z > inside;
        node.position.z -= 0.035;
        node.updateWorldMatrix(true, true);
      }
      const fixed = face(side, 0.56, 0.46, 0, back).z;
      const sill = face(side, 0.43, 0.14, 0, front).z;
      boundsOf(shutter, box, true);
      wings = Math.min(wings, box.min.z - origin.z - fixed, sill - (box.max.z - origin.z));
      const rear = face(side, 0, 0.46, 0, back).z;
      boundsOf(platform, box, true);
      deck = Math.min(deck, inside - (box.max.z - origin.z), box.min.z - origin.z - rear);
      const top = face(side, 0.434, 2.4, -0.49, down).y;
      boundsOf(winch, box, true);
      drum = Math.min(drum, box.min.y - origin.y - top);
      for (const rope of ropes) {
        const { x, z } = rope.position;
        const bearing = face(platform, x, 1.3, z, down).y;
        boundsOf(rope, box, true);
        tie = Math.max(tie, Math.abs(box.min.y - origin.y - bearing),
          Math.abs(box.max.y - origin.y - winch.position.y));
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push('Hoist gaps in mm, shutter ' + mm(wings) + ', winch ' + mm(drum) + ', deck ' + mm(deck)
        + ', cargo ' + mm(parcel) + ', seat ' + mm(seat) + ', rope ' + mm(tie));
      if (housed.size !== 4 || !returned || !canary || !(tie < 0.0005 && seat < 0.0007)
        || ![wings, drum, deck, parcel].every(v => v > 0 && Number.isFinite(v))) faults.push('Hoist clearance');
    },
  };
}
