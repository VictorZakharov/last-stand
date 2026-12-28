// Check the actual faces in the scale's frame. A centred load can still
// stick out past the shutter, especially the cask on its iron hoops.
import { boundsOf, Box3, growByNode, Raycaster, Vec3, type Node } from '../../src/engine/api/index.ts';
import type { Goods } from '../../src/world/castle/dayBook';
import type { receiving } from '../../src/world/castle/receiving';
import { BAY, PIT } from '../../src/world/castle/unload';

const mm = (n: number) => (1000 * n).toFixed(2);

/** Measure the moving load against the inside faces of the hoist and its gate. */
export function receivingHoist(hoist: ReturnType<typeof receiving>) {
  const { base, platform, shutter, side, winch, ropes, returns, weights, sled } = hoist;
  const p = new Vec3(), cast = new Raycaster();
  const front = new Vec3(0, 0, 1), back = new Vec3(0, 0, -1), down = new Vec3(0, -1, 0);
  const east = new Vec3(1, 0, 0), up = new Vec3(0, 1, 0);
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
  let stroke = 0, well = Infinity, out = 0, unseated = 0, wrong = 0;
  let length = 0, error = 0, axle = 0, passes = 0, transit = 0;
  let sill = Infinity, headroom = Infinity, tunnel = Infinity;
  function cargo(node: Node) {
    node.updateWorldMatrix(true, true);
    box.makeEmpty();
    // Ignore the unit template of the idle grain emitter.
    for (const part of node.children) if (part.visible) growByNode(box, part, true);
  }
  return {
    travel(node: Node, u: number, rejected: boolean) {
      const y = platform.position.y, x = sled.position.x;
      if (rejected) {
        if (Math.abs(y - BAY.floor) > 0.0001 || x) wrong++;
        return;
      }
      if (!platform.visible || !sled.visible) wrong++;
      if (x && Math.abs(y - BAY.floor + PIT.drop) > 0.0001) unseated++;
      stroke = Math.max(stroke, BAY.floor - y);
      out = Math.max(out, x);
      if (x > 0.1 && x < PIT.tunnel && u < 43 && node.visible) transit++;
      if (u >= 42.9 && u < 44.9 && x < PIT.tunnel) wrong++;
      // Cast to the wood, including the moment the load passes under
      // the lintel. A moving root alone can't support the parcel.
      base.updateWorldMatrix(true, true);
      if (node.visible) {
        const top = face(sled, x + 0.044, y + 0.12, node.position.z - origin.z, down).y;
        seat = Math.max(seat, Math.abs(node.position.y - origin.y - top));
        if (x > 0.7) {
          cargo(node);
          const lintel = face(side, x, y + 0.1, 0, up).y;
          const wall = face(side, x, y + 0.1, 0, front).z;
          const stop = face(side, x, y + 0.1, 0, east).x;
          headroom = Math.min(headroom, lintel - (box.max.y - origin.y));
          tunnel = Math.min(tunnel, wall - (box.max.z - origin.z), stop - (box.max.x - origin.x));
        }
      }
      for (let i = 0; i < ropes.length; i++) {
        const fall = ropes[i], tail = returns[i];
        const pitch = fall.position.z - winch.position.z;
        axle = Math.max(axle, Math.abs(BAY.floor - y - winch.rotation.x * pitch));
        const total = fall.scale.y + tail.scale.y;
        if (!passes) length = total;
        error = Math.max(error, Math.abs(total - length));
        for (const rope of [fall, tail]) {
          const { x, z } = rope.position;
          const top = rope === fall ? platform : weights;
          const bearing = face(top, x, winch.position.y, z, down).y;
          boundsOf(rope, box, true);
          tie = Math.max(tie, Math.abs(box.min.y - origin.y - bearing),
            Math.abs(box.max.y - origin.y - winch.position.y));
        }
      }
      passes++;
    },
    sample(node: Node, load: Goods, rejected: boolean) {
      base.updateWorldMatrix(true, true);
      cargo(node);
      seat = Math.max(seat, Math.abs(box.min.y - origin.y - platform.position.y));
      if (rejected) {
        returned++;
        return;
      }
      housed.add(load);
      for (const x of [-0.382, 0.025, 0.382]) for (const z of [-0.362, 0, 0.485]) {
        well = Math.min(well, -face(side, x, 0.012, z, down).y);
      }
      const inside = face(shutter, 0, 0.85, 0, front).z;
      parcel = Math.min(parcel, inside - (box.max.z - origin.z));
      // A rolling hoop can clear the shutter but catch the narrower
      // metal edge at floor height as the pallet sinks past it.
      const lip = face(side, 0, -0.02, 0, front).z;
      sill = Math.min(sill, lip - (box.max.z - origin.z));
      if (load === 'barrel') {
        node.position.z += 0.035;
        cargo(node);
        canary = box.max.z - origin.z > inside;
        node.position.z -= 0.035;
        node.updateWorldMatrix(true, true);
      }
      const fixed = face(side, 0.56, 0.46, 0, back).z;
      const guardSlot = face(side, 0.43, 0.14, 0, front).z;
      boundsOf(shutter, box, true);
      wings = Math.min(wings, box.min.z - origin.z - fixed, guardSlot - (box.max.z - origin.z));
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
      measured.push('Shaft ' + well.toFixed(3) + ' m deep, stroke ' + stroke.toFixed(3)
        + ', across ' + out.toFixed(3) + ', load in transit ' + transit + ', wrong ' + wrong + '/' + unseated);
      measured.push('Hoist ' + passes + ' winding samples, length ' + mm(error) + ' mm, axle ' + mm(axle) + ' mm');
      measured.push('Load gaps in mm, rim ' + mm(sill) + ', lintel ' + mm(headroom) + ', tunnel ' + mm(tunnel));
      if (!(well > 2.22 && stroke > 2.87 && out > 1.5 && transit > 16 && error < 0.0005 && axle < 0.0005)
        || wrong || unseated) faults.push('Obstructed shaft, missing trolley or slipping hoist');
      measured.push('Hoist gaps in mm, shutter ' + mm(wings) + ', winch ' + mm(drum) + ', deck ' + mm(deck)
        + ', cargo ' + mm(parcel) + ', seat ' + mm(seat) + ', rope ' + mm(tie));
      if (housed.size !== 4 || !returned || !canary || !(tie < 0.0005 && seat < 0.0007)
        || ![wings, drum, deck, parcel, sill, headroom, tunnel].every(v => v > 0 && Number.isFinite(v))) {
        faults.push('Hoist clearance');
      }
    },
  };
}
