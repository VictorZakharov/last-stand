// A linen round under tension in two beech hoops. All coordinates but the hoop's
// position and the right-hand grip are local to the resident, as in neighbourMotion.
import { Node, Vec3, mergeGeometries, type Material, type Geometry } from '../engine/api/index.ts';
import * as shape from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';

const upright = new Vec3(0, 1, 0), next = new Vec3(), prev = new Vec3(), through = new Vec3();
const segment = new Vec3(), end = new Vec3();
export const LIFT_HOOP = 1.26;
/** Eight stitches between picking up the frame and putting it down. */
export const SEAM = (17 - 2 * LIFT_HOOP) / 8;
/** Length projecting below the pads. A long crewel needle clears the folded little finger. */
export const NEEDLE_POINT = 0.087;
const stitchAt = (i: number) => (i - 4) * 0.011;

export function embroidery(root: Node, mats: { brass: Material; linen: Material; boots: Material; trim: Material }) {
  const work = new Node(), hoop = new Node();
  work.name = 'embroidery';
  work.visible = false;
  root.add(work);
  work.add(hoop);
  part(shape.cylinder(0.107, 0.107, 0.005, 36), mats.linen, hoop);
  part(mergeGeometries([0.107, 0.114].map(r => shape.torus(r, 0.0045, 6, 36).rotateX(Math.PI / 2))), mats.boots, hoop);
  const petals: Geometry[] = [];
  for (let f = 0; f < 5; f++) {
    const a = f * 1.25664, cx = 0.063 * Math.sin(a), cz = 0.063 * Math.cos(a);
    for (let i = 0; i < 5; i++) {
      const b = i * 1.25664 + a;
      petals.push(shape.sphere(1, 6, 4).scale(0.004, 0.0017, 0.01).rotateY(b)
        .translate(cx + 0.01 * Math.sin(b), 0.0035, cz + 0.01 * Math.cos(b)));
    }
  }
  part(mergeGeometries(petals), mats.trim, hoop);
  part(shape.roundedBox(0.026, 0.016, 0.015, 2, 0.003), mats.brass, hoop, 0, 0, 0.114);
  const stitches = Array.from({ length: 9 }, (_, i) =>
    part(shape.cylinder(0.0017, 0.0017, 0.009, 5).rotateZ(1.09), mats.trim, hoop, stitchAt(i), 0.004, 0));
  const needle = new Node();
  needle.name = 'needle';
  work.add(needle);
  part(shape.cylinder(0.002, 0.0005, NEEDLE_POINT + 0.022, 7), mats.brass, needle, 0, (0.022 - NEEDLE_POINT) / 2, 0);
  part(shape.torus(0.0023, 0.0008, 5, 9).scale(1, 1.6, 1), mats.brass, needle, 0, 0.025, 0);
  const links = Array.from({ length: 6 }, () => part(shape.cylinder(0.0013, 0.0013, 1, 5), mats.trim, work));
  for (const link of links) link.castShadow = false;
  // Draw from the last hole to the eye. The thread hangs in a shallow loop
  // until the pull straightens it. No geometry is rebuilt during a stitch.
  const thread = (index: number, pull: number) => {
    for (let i = 0; i < stitches.length; i++) stitches[i].visible = i < index;
    next.set(0, 0.025, 0).applyQuaternion(needle.quaternion).add(needle.position);
    through.set(stitchAt(Math.max(0, index - 1)), 0.004, 0).applyQuaternion(hoop.quaternion).add(hoop.position);
    prev.copy(through);
    for (let i = 0; i < links.length; i++) {
      const link = links[i], u = (i + 1) / links.length, curve = u * (1 - u) * 4 * (1 - pull);
      end.copy(through).lerp(next, u);
      end.z += 0.035 * curve;
      end.y -= (next.y - through.y) * 0.19 * curve;
      segment.subVectors(end, prev);
      link.scale.set(1, segment.length() + 0.0006, 1);
      link.quaternion.setFromUnitVectors(upright, segment.normalize());
      link.position.copy(prev).lerp(end, 0.5);
      prev.copy(end);
    }
  };
  return { work, hoop, needle, thread };
}
