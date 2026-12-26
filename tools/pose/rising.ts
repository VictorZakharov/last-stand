import { LitMaterial, type Node, type World } from '../../src/engine/api/index.ts';
import { roundedBox } from '../../src/engine/api/shapes/index.ts';
import { part, type Joints } from '../../src/entities/models/rig';
import type { Neighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';

// Rise about the pelvis, not the heels. Draw the knees up before swinging
// them into the aisle. Once seated, lean over the toes before pushing off.
export function risePose(j: Joints, cover: Node, t: number, side: number) {
  const ease = (a: number, b: number) => {
    const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  const rise = ease(0.65, 2.32), turn = ease(1.39, 2.91), swing = ease(1.82, 3.05);
  const reach = ease(0.39, 1.28) * (1 - ease(1.75, 2.8));
  const lean = ease(3.18, 3.89) * (1 - ease(3.9, 4.83)), up = ease(3.73, 4.86);
  const scale = j.root.scale.x, hip = j.P.hipY;
  const bend = (1 - rise) * Math.PI / 2;
  const seat = rise * (1 - up);
  const knee = 1.43 * swing * (1 - up), tuck = 0.39 * ease(0.72, 1.64) * (1 - swing);
  const slide = 0.396 * turn + 0.094 * lean + 0.51 * up;
  // Body origin is below the hips. Rotate about the seat, slide to the edge and plant.
  j.body.rotation.set(0, 0, 0);
  j.body.rotation.y = side * turn * Math.PI / 2;
  j.spine.rotation.x = -bend + 0.11 * seat + 0.47 * lean;
  j.body.position.set(side * slide / scale,
    (hip + 0.03 - 0.715 / scale) * up + 0.037 * seat - hip, -hip + turn * 0.06);
  j.chest.rotation.x += 0.17 * reach + 0.09 * lean;
  j.chest.rotation.y = -0.18 * side * reach;
  j.head.rotation.y *= 1 - ease(0.15, 1.24);
  j.head.rotation.x = (0.12 + 0.23 * ease(0.29, 0.92)) * (1 - rise) + 0.16 * seat - 0.19 * lean;
  for (const s of [1, -1]) {
    const near = s === side;
    const arm = s > 0 ? j.shoulderL : j.shoulderR;
    const fore = s > 0 ? j.elbowL : j.elbowR;
    arm.rotation.x = (near ? -0.09 : 0.19) * reach - 0.31 * seat + 0.06 * lean;
    arm.rotation.z = s * (0.09 + 0.11 * seat + 0.14 * reach);
    fore.rotation.x = -0.16 - (near ? 0.25 : 0.16) * reach - 0.18 * seat;
    const k = near ? 1 : 0.69;
    (s > 0 ? j.thighL : j.thighR).rotation.x = -Math.PI / 2 * (1 - swing) - knee - k * tuck;
    (s > 0 ? j.kneeL : j.kneeR).rotation.x = knee + 2 * k * tuck;
  }
  const fold = ease(0.46, 1.94);
  cover.scale.z = 1 - 0.92 * fold;
  cover.position.z += 0.67 * fold;
  cover.position.y -= 0.17 * fold;
  cover.visible = fold < 1;
}

export function morningStudy(scene: World, b: Neighbour) {
  part(roundedBox(2.1, 0.3, 1, 5, 0.08), new LitMaterial({ color: 0x876245 }), scene, 0, 0.44, -0.45);
  return {
    steps: [{ at: 0, step: 'wake' }, { at: 2.91, step: 'sit' }, { at: 3.73, step: 'stand' }],
    pose(t: number) {
      b.cover.scale.z = 1;
      moveNeighbour(b, { id: b.id, task: 'sleep', at: t, duration: 5, x: b.j.P.hipY * b.j.root.scale.x,
        z: -0.45, facing: Math.PI / 2, lift: 0.715, speed: 0, seat: false }, 1 / 60, t, false);
      for (const eye of b.head.eyes) eye.visible = t > 0.38;
      risePose(b.j, b.cover, t, -1);
    },
    read: () => ['Morning study'],
  };
}
