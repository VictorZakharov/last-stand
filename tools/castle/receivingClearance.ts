// Measure the arm of the gate in its turning frame. A clear post and an
// open collider do not prove that a sleeve clears the rising brass bands.
import { Mat4, Vec3, type Node } from '../../src/engine/api/index.ts';
import { BAY } from '../../src/world/castle/unload';
import { bodyProbes } from './porterObstacles';

function gap() {
  let minimum = Infinity, when = '';
  return {
    add(value: number, body: string, t: number) {
      if (value >= minimum) return;
      minimum = value;
      when = body + '@' + t.toFixed(2);
    },
    report(label: string, measured: string[], faults: string[]) {
      measured.push(label + ' ' + minimum.toFixed(4) + ' m ' + when);
      if (!(minimum > 0 && Number.isFinite(minimum))) faults.push(label + ' contact');
    },
  };
}

/** Follow the crank, beam and the three people in the lane through both swings. */
export function receivingClearance(group: Node, crew: Node[]) {
  const arm = group.getObjectByName('receiving barrier')!;
  const pivot = new Mat4(), local = new Vec3();
  const pass = gap(), guard = gap(), clearance = gap();
  const visitors = crew.map(bodyProbes).flat();
  const watch = bodyProbes(group.getObjectByName('receiving watch')!);
  const distance = (point: Vec3) => Math.hypot(Math.max(0, -point.x - 0.35, point.x - 2.772),
    Math.max(0, Math.abs(point.y) - 0.073), Math.max(0, Math.abs(point.z) - 0.074));
  return {
    sample(t: number) {
      arm.updateWorldMatrix(true, false);
      pivot.copy(arm.matrixWorld).invert();
      for (const part of watch) {
        part.joint.localToWorld(part.pos.copy(part.local));
        local.copy(part.pos).applyMatrix4(pivot);
        guard.add(distance(local) - part.radius, part.name, t);
      }
      for (const part of visitors) {
        part.joint.localToWorld(part.pos.copy(part.local));
        if (Math.abs(part.pos.z - BAY.bar) > 1.3) continue;
        local.copy(part.pos).applyMatrix4(pivot);
        pass.add(distance(local) - part.radius, part.name, t);
        for (const other of watch) {
          clearance.add(part.pos.distanceTo(other.pos) - part.radius - other.radius, part.name + '/' + other.name, t);
        }
      }
    },
    report(measured: string[], faults: string[]) {
      pass.report('Bearer to bar', measured, faults);
      guard.report('Watch to bar', measured, faults);
      clearance.report('Bearer to watch', measured, faults);
    },
  };
}
