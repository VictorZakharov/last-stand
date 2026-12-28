// Leave a trace of the water on the well apron. Read the boots after
// posing, so stopping or turning never paints a line from the body's centre.
import { PLACES } from '../../data/castle';
import { COURT } from '../../data/castlePlan';
import { InstancedMesh, LitMaterial, Mat4, type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { circle } from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import type { Body } from './folk';
import { onPaving } from './paving';
import { COBBLED, LAID } from './wardWays';

const { x, z } = PLACES.well;
const up = new Vec3(0, 1, 0);
const steps = 3;

export function wetSteps(body: Body, parent: Node) {
  const tint = new LitMaterial({ color: 0x251d12, transparent: true, depthWrite: false, roughness: 0.48 });
  const marks = new InstancedMesh(circle(1, 12).rotateX(-Math.PI / 2), tint, 4 * steps);
  marks.name = 'wet bootprints';
  marks.frustumCulled = false;
  marks.castShadow = false;
  marks.visible = false;
  marks.count = 0;
  keepApart(marks);
  parent.add(marks);
  const boots = body.gait.legs.measureFeet();
  const feet = [body.j.ankleL, body.j.ankleR].map((ankle, i) => ({
    ankle, sole: boots[i].sole, left: 0, last: new Vec3(), previous: new Vec3(),
  }));
  const ball = new Vec3(), heel = new Vec3(), p = new Vec3(), size = new Vec3();
  const m = new Mat4(), q = new Quat();
  let age = 0, wet = false;
  return (dt: number, drawing: boolean) => {
    if (drawing && !wet && Math.hypot(body.root.position.x - x, body.root.position.z - z) < 1.8) {
      for (const foot of feet) {
        foot.left = steps;
        foot.last.copy(body.root.position);
        foot.previous.copy(body.root.position);
      }
      marks.count = 0;
      marks.visible = false;
      age = 0;
      wet = true;
    }
    if (!wet || drawing) return;
    age += dt;
    if (age > 15) {
      wet = marks.visible = false;
      return;
    }
    tint.opacity = 0.53 * smooth(clamp((15 - age) / 10, 0, 1));
    for (const foot of feet) {
      if (!foot.left) continue;
      const { ankle, sole, last, previous } = foot;
      ankle.localToWorld(ball.set(0, -sole, 0.115));
      const steady = ball.distanceTo(previous) < 0.0035;
      previous.copy(ball);
      if (!steady || ball.y > COURT + 0.006 || ball.distanceTo(last) < 0.25) continue;
      ankle.localToWorld(heel.set(0, -sole, -0.029));
      if (heel.y > COURT + 0.012) continue;
      last.copy(ball);
      q.setFromAxisAngle(up, Math.atan2(ball.x - heel.x, ball.z - heel.z));
      const damp = 0.55 + 0.45 * foot.left-- / steps;
      for (const centre of [ball, heel]) {
        const { x, z } = centre;
        const raised = onPaving(COBBLED[3], x, z) ? LAID[3] : onPaving(COBBLED[4], x, z) ? LAID[4] : 0;
        p.set(x, COURT + raised + 0.002, z);
        const toe = centre === ball;
        size.set((toe ? 0.05 : 0.041) * damp, 1, (toe ? 0.074 : 0.046) * damp);
        marks.setMatrixAt(marks.count++, m.compose(p, q, size));
      }
      marks.instanceMatrix.needsUpdate = true;
      marks.visible = true;
    }
  };
}
