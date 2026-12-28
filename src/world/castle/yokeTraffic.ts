// The carrier's path is clear for his boots well before it is clear for
// both buckets. The same room-local discs follow the beam onto its rack.
import { HERO_RADIUS } from '../../data/balance';
import { Vec3, type Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { clamp } from '../../util';
import { staffBlock } from './freightTraffic';

const PAIL = 0.207;
const MARGIN = HERO_RADIUS + PAIL + 0.074;

/** Register the two suspended pails where they are actually drawn. The
 * carrier yields to a stationary visitor before either pail reaches them.
 * Moving obstacles are ignored by wayTo, including his own trip to the rack. */
export function yokeTraffic(root: Node, obstacles: Obstacle[]) {
  const beam = root.getObjectByName('yoke beam')!;
  const shoulder = beam.parent!;
  const bearer = staffBlock(obstacles, 0.28, 1.8);
  const centre = new Vec3();
  const pails: { pin: Node; at: Vec3; occupy: ReturnType<typeof staffBlock> }[] = [];
  beam.traverse(pin => {
    if (pin.name === 'pail pins') pails.push({ pin, at: new Vec3(), occupy: staffBlock(obstacles, PAIL, 1.5) });
  });
  let carried = false;
  return {
    sync() {
      const parked = beam.parent !== shoulder;
      carried = root.visible && !parked;
      bearer(root.getWorldPosition(centre), carried);
      for (const { pin, at, occupy } of pails) {
        pin.localToWorld(at.set(0, -0.145, 0));
        occupy(at, parked || carried);
      }
    },
    // Probe a short distance ahead, including backward travel. Do not
    // prevent him from backing away from a visitor beside the well.
    blocked(hero: Vec3, heading?: number, turn = 0) {
      if (!carried || Math.hypot(hero.x - centre.x, hero.z - centre.z) > 1.85) return false;
      const arc = clamp(turn, -0.44, 0.44);
      const c = Math.cos(arc) - 1, s = Math.sin(arc);
      const dx = heading === undefined ? 0 : Math.sin(heading) * 0.225;
      const dz = heading === undefined ? 0 : Math.cos(heading) * 0.225;
      for (const { at } of pails) {
        const x = at.x - centre.x, z = at.z - centre.z;
        const px = hero.x - at.x, pz = hero.z - at.z;
        const stepX = dx + c * x + s * z, stepZ = dz + c * z - s * x;
        const distance = Math.hypot(px - stepX, pz - stepZ);
        if (distance < MARGIN && distance < Math.hypot(px, pz)) return true;
      }
      return false;
    },
  };
}
