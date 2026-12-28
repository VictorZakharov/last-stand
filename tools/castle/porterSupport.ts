// Read the drawn boots after the gait, brace and turn. A planted IK target
// by itself doesn't tell us whether the man's actual sole reached the ground.
import { Vec3, type Node, type SkinnedMesh } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';
import { groundHeight } from '../../src/world/ground';

function boot(mesh: SkinnedMesh, ankle: Node) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const bone = mesh.skeleton.bones.findIndex(joint => joint === ankle);
  const local: Vec3[] = [];
  for (let i = 0; i < position.count; i++) {
    if (skinIndex.getX(i) !== bone || skinWeight.getX(i) < 0.999) continue;
    const p = new Vec3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix)
      .applyMatrix4(mesh.skeleton.boneInverses[bone]);
    if (p.y < -0.029 && !local.some(v => v.distanceTo(p) < 0.0001)) local.push(p);
  }
  if (local.length < 18 || !local.some(p => p.z < -0.07) || !local.some(p => p.z > 0.18)) {
    throw Error('Missing the boot or its welt');
  }
  const sole = local.map(p => ({ p, previous: new Vec3(), start: new Vec3(), age: 0 }));
  return { ankle, sole };
}

function peak() {
  let value = 0, when = '';
  return {
    get value() { return value; },
    add(distance: number, t: number, action: string) {
      if (distance <= value) return;
      value = distance;
      when = action + '@' + t.toFixed(2);
    },
    get label() { return (value * 1000).toFixed(1) + ' ' + when; },
  };
}

/** Check stationary pivots and backsteps as well as forward and sideways carries. */
export function porterSupport(node: Node, hz: number) {
  const { j } = node.userData.motionRig as Body;
  const mesh = node.getObjectByName('castle cloth') as SkinnedMesh;
  const boots = [boot(mesh, j.ankleL), boot(mesh, j.ankleR)];
  const high = peak(), sink = peak(), slip = peak(), drift = peak();
  const previous = new Vec3(), point = new Vec3();
  let yaw = 0, frames = 0, turning = 0, reverse = 0, planted = 0, air = 0, stretch = 0, longest = 0;
  return {
    sample(t: number) {
      const facing = node.rotation.y, delta = facing - yaw;
      const dx = node.position.x - previous.x, dz = node.position.z - previous.z;
      const turn = frames && Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * hz > 0.2;
      const back = frames && (dx * Math.sin(facing) + dz * Math.cos(facing)) * hz < -0.2;
      if (turn) turning++;
      if (back) reverse++;
      const action = turn ? 'turn' : back ? 'back' : Math.hypot(dx, dz) * hz > 0.2 ? 'step' : 'stand';
      previous.copy(node.position);
      yaw = facing;
      let low = Infinity;
      for (const { ankle, sole } of boots) {
        ankle.updateWorldMatrix(true, false);
        let step = Infinity, change = Infinity;
        for (const mark of sole) {
          point.copy(mark.p).applyMatrix4(ankle.matrixWorld);
          const clearance = point.y - groundHeight(point.x, point.z);
          low = Math.min(low, clearance);
          if (clearance > 0.003) {
            mark.age = 0;
            continue;
          }
          if (!mark.age) mark.start.copy(point);
          // During push-off only the toe may be fixed. Test the least-moving
          // continuing contact on the shoe, allowing it to pivot on that toe.
          if (mark.age) step = Math.min(step, Math.hypot(point.x - mark.previous.x, point.z - mark.previous.z));
          if (mark.age >= 0.08 * hz) change = Math.min(change,
            Math.hypot(point.x - mark.start.x, point.z - mark.start.z));
          mark.previous.copy(point);
          mark.age++;
        }
        if (step < Infinity) {
          slip.add(step, t, action);
          planted++;
        }
        if (change < Infinity) drift.add(change, t, action);
      }
      high.add(low, t, action);
      sink.add(-low, t, action);
      if (low > 0.01) air++;
      stretch = low > 0.005 ? stretch + 1 : 0;
      longest = Math.max(longest, stretch);
      frames++;
    },
    report(role: string, measured: string[], faults: string[], turns: boolean, reverses: boolean) {
      measured.push('Soles ' + role + ' high ' + high.label + ', sink ' + sink.label + ', air ' + air + '/' + frames
        + ', above 5 mm ' + longest + ', turn ' + turning + ', back ' + reverse + ', slip ' + slip.label
        + ', drift ' + drift.label + ' mm');
      if (!frames || !planted || !Number.isFinite(high.value + sink.value)) faults.push(role + ' missing boot sample');
      if ((turns && turning < hz) || (reverses && reverse < hz)) faults.push(role + ' missed turn or backstep');
      if (high.value > 0.01 || sink.value > 0.004) faults.push(role + ' sole missed floor');
      if (slip.value > 0.009 || drift.value > 0.015) faults.push(role + ' sliding boot');
    },
    high, slip,
  };
}

/** A deliberate slide and then a lift of both boots must fail contact. */
export function supportCanary(node: Node, hz: number) {
  const boot = porterSupport(node, hz);
  const start = node.position.clone();
  try {
    boot.sample(0);
    node.position.x += 0.04;
    boot.sample(1 / hz);
    node.position.y += 0.08;
    boot.sample(2 / hz);
    if (boot.slip.value < 0.039 || boot.high.value < 0.07) throw Error('Missed lifted or sliding boots');
  } finally {
    node.position.copy(start);
    node.updateMatrixWorld(true);
  }
}
