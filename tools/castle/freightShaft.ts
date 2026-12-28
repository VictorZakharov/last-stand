// Each rigid timber must slide in its leather eye, stay clear of the
// moving legs on either side and carry its splayed iron tip through a turn.
import { Line3, Mat4, Vec3, type Mesh, type Node } from '../../src/engine/api/index.ts';
import type { Donkey } from '../../src/entities/models/donkey';
import { CART_TUGS as TUGS } from '../../src/world/castle/freightStrap';
import type { Body } from '../../src/world/castle/folk';

const mm = (v: number) => (v * 1000).toFixed(1) + ' mm';
const V = () => new Vec3();

/** A pair of opposite inner edges of the real leather loop. A test of the
 * saddle bone alone would fail to notice a misweighted strap. */
export function shaftLoop(donkey: Donkey, bed: Node, driver: Body, side: number) {
  const mesh = donkey.root.getObjectByName('donkey leather') as Mesh;
  const name = side > 0 ? 'near shaft' : 'off shaft';
  const shaft = bed.getObjectByName(name) as Mesh;
  const ferrule = bed.getObjectByName(name + ' ferrule') as Mesh;
  const cap = bed.getObjectByName(name + ' cap')!;
  const p = mesh.geometry.attributes.position;
  const indices = [-1, 1].flatMap(s => [-1, 1].map(z => {
    let found = -1, best = 0.001;
    for (let k = 0; k < p.count; k++) {
      const error = Math.hypot(p.getX(k) - TUGS.x * side,
        p.getY(k) - (TUGS.y + 0.027 * s), p.getZ(k) - (TUGS.z + 0.021 * z));
      if (error < best) {
        found = k;
        best = error;
      }
    }
    return found;
  }));
  if (indices.includes(-1)) throw Error('Missing inner edge of leather tug');
  // End faces of the actual cylinders. Measuring the centre of the tug
  // alone misses a timber stretching through it and a loose cap on a turn.
  const halfSpan = (part: Mesh) => {
    const points = part.geometry.attributes.position;
    let half = 0;
    for (let i = 0; i < points.count; i++) half = Math.max(half, points.getY(i));
    return half;
  };
  const timber = halfSpan(shaft), iron = halfSpan(ferrule);
  // Sample the outside of each shoulder and flank, including the muscle
  // moving with the foreleg. The outside leg reaches out on departure.
  const hide = donkey.root.getObjectByName('donkey hide') as Mesh;
  const skin = hide.geometry.attributes.position, outside = new Map<number, number>();
  for (let i = 0; i < skin.count; i++) {
    const y = skin.getY(i), z = skin.getZ(i);
    if (side * skin.getX(i) < 0.145 || y < 0.54 || y > 0.94 || Math.abs(z) > 0.55) continue;
    const bin = Math.round(y / 0.03) * 100 + Math.round(z / 0.03), old = outside.get(bin);
    if (old === undefined || side * skin.getX(i) > side * skin.getX(old)) outside.set(bin, i);
  }
  const samples = [...outside.values()], local = new Mat4();
  const v = V(), centre = V(), butt = V(), tip = V(), nearest = V();
  const band = new Line3(V(), V());
  const { j } = driver;
  const legs = [[j.thighL, j.kneeL], [j.thighR, j.kneeR]];
  const upper = V(), lower = V();
  let clear = Infinity, at = 0, along = 0, drover = Infinity, legAt = 0;
  let run = Infinity;
  let shortest = Infinity, longest = 0, least = Infinity, most = 0, gap = 0;
  return {
    step(t: number) {
      shaft.localToWorld(butt.set(0, -timber, 0));
      shaft.localToWorld(tip.set(0, timber, 0));
      ferrule.localToWorld(band.start.set(0, -iron, 0));
      ferrule.localToWorld(band.end.set(0, iron, 0));
      const axis = v.subVectors(band.end, band.start).normalize();
      gap = Math.max(gap, band.start.distanceTo(tip), band.end.distanceTo(cap.getWorldPosition(nearest)),
        cap.localToWorld(nearest.set(0, 0, 0.022)).distanceTo(axis.multiplyScalar(0.022).add(band.end)));
      shaft.worldToLocal(band.start);
      shaft.worldToLocal(band.end);
      // His forward thigh passes the near tip as he turns to lead.
      for (const [hip, knee] of legs) {
        shaft.worldToLocal(hip.getWorldPosition(upper));
        shaft.worldToLocal(knee.getWorldPosition(lower));
        for (let step = 0; step <= 6; step++) {
          v.lerpVectors(upper, lower, step / 6);
          const gap = v.distanceTo(band.closestPointToPoint(v, true, nearest)) - 0.022 - 0.09;
          if (gap < drover) {
            drover = gap;
            legAt = t;
          }
        }
      }
      local.copy(shaft.matrixWorld).invert().multiply(hide.matrixWorld);
      for (const i of samples) {
        hide.getVertexPosition(i, v).applyMatrix4(local);
        const shaftGap = Math.hypot(v.x, v.z, Math.max(0, Math.abs(v.y) - timber)) - 0.02;
        const bandGap = v.distanceTo(band.closestPointToPoint(v, true, nearest)) - 0.022;
        const distance = Math.min(shaftGap, bandGap);
        if (distance < clear) {
          clear = distance;
          at = t;
          along = timber + v.y;
        }
      }
      centre.set(0, 0, 0);
      for (const i of indices) centre.add(mesh.getVertexPosition(i, v));
      shaft.worldToLocal(mesh.localToWorld(centre.multiplyScalar(0.25)));
      const span = tip.distanceTo(butt);
      shortest = Math.min(shortest, span);
      longest = Math.max(longest, span);
      run = Math.min(run, (band.start.y - centre.y) * shaft.scale.y);
      const beyond = (band.end.y - centre.y) * shaft.scale.y;
      least = Math.min(least, beyond);
      most = Math.max(most, beyond);
      return Math.hypot(centre.x, centre.z);
    },
    report(measured: string[], faults: string[]) {
      measured.push(`${name} stretch ${mm(longest - shortest)}, cap ${mm(gap)}, beyond tug ${mm(least)}–${mm(most)}`);
      measured.push(`${name} to hide ${mm(clear)}, ${mm(along)} from butt at ${at.toFixed(2)}s`);
      measured.push(`${name} to drover ${mm(drover)} at ${legAt.toFixed(2)}s, straight beyond tug ${mm(run)}`);
      if (!samples.length || !(clear > 0.004)) faults.push(name + ' touches flank');
      if (!(drover > 0.005 && run > 0.026)) faults.push(name + ' iron against drover or tug');
      if (!(longest - shortest < 0.001 && gap < 0.001 && least > 0.1 && most - least > 0.07)) {
        faults.push(name + ' telescoped, lost its iron cap or failed to slide freely through the leather');
      }
    },
  };
}
