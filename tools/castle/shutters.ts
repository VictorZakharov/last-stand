// A shutter travels vertically past the fixed woodwork while a laden pallet
// travels through it. Measure both in the room, including the iron edging.
import { boundsOf, Box3, growByNode, type Node, Raycaster, Vec3 } from '../../src/engine/api/index.ts';

function clearance(a: Box3, b: Box3) {
  return Math.max(a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y,
    a.min.z - b.max.z, b.min.z - a.max.z);
}

/** Probe the fixed support faces once, then follow the moving pieces in both directions. */
export function shutterCheck(label: string, frame: Node, door: Node, tray: Node, x: number, z: number, side = 1) {
  const lower = label === 'cellar';
  const moving = new Set<Node>();
  for (const piece of [tray, door]) piece.traverse(node => moving.add(node));
  frame.updateWorldMatrix(true, true);
  function hit(localX: number, y: number, dz: number, down = false) {
    const cast = new Raycaster(new Vec3(x + side * localX, y, z + dz),
      down ? new Vec3(0, -1, 0) : new Vec3(-side, 0, 0));
    const found = cast.intersectObject(frame).find(h => h.object.visible && !moving.has(h.object));
    if (!found) throw new Error(label + ' missing fixed board');
    return down ? found.point.y : side * (found.point.x - x);
  }
  const nose = (box: Box3) => side > 0 ? box.min.x - x : x - box.max.x;
  const rear = hit(-0.3, 0.66, 0);
  const lintel = hit(0.7, lower ? 1.29 : 1.45, 0.17);
  const sill = lower ? -Infinity : hit(0.7, 0.67, 0.22);
  const guide = lower ? -Infinity : Math.max(hit(0.44, 0.82, -0.31, true), hit(0.44, 0.82, 0.31, true));
  const leaf = new Box3(), sled = new Box3(), goods = new Box3();
  let edge = Infinity, back = Infinity, pallet = Infinity, load = Infinity;
  let low = Infinity, high = -Infinity;
  return {
    sample(cargo?: Node) {
      door.updateWorldMatrix(true, true);
      tray.updateWorldMatrix(true, true);
      boundsOf(door, leaf);
      boundsOf(tray, sled);
      low = Math.min(low, leaf.min.y);
      high = Math.max(high, leaf.min.y);
      edge = Math.min(edge, nose(leaf) - Math.max(lintel, sill), leaf.min.y - guide);
      back = Math.min(back, nose(sled) - rear);
      pallet = Math.min(pallet, clearance(leaf, sled));
      if (cargo?.visible) {
        cargo.updateWorldMatrix(true, true);
        // Inactive spills use a unit sphere as their instance template.
        goods.makeEmpty();
        for (const part of cargo.children) if (part.visible) growByNode(goods, part);
        load = Math.min(load, clearance(leaf, goods));
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`${label} shutter, mm to frame, back, tray, cargo `
        + [edge, back, pallet, load].map(gap => (1000 * gap).toFixed(1)).join(', '));
      if (!(high - low > 0.55 && [edge, back, pallet, load].every(g => Number.isFinite(g) && g > 0))) {
        faults.push(label + ' shutter clearance');
      }
    },
  };
}
