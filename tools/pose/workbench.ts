// Check the actual skinned hands, including the descent and withdrawal at
// the near edge of the bench. A wrist target alone missed hovering fingers.
import { Vec3, type World } from '../../src/engine/api/index.ts';
import { fistAxisLocal } from '../../src/entities/models/hands';
import { STAMP_LIFT, STAMP_RADIUS } from '../../src/world/dyeBlock';
import { WAX_BEAT, WAX_RADIUS } from '../../src/world/candleBench';
import { CLAY_RADIUS, WHEEL_TOP } from '../../src/world/potterWheel';
import { workshop } from '../../src/world/workshop';
import { WORK_STEP } from '../../src/world/neighbourDay';
import { makeNeighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';

const mm = (n: number) => (n * 1000).toFixed(2);
export async function workbenchStudy(scene: World, linenOnly = false) {
  const rows: string[] = [], failures: string[] = [];
  const p = new Vec3();
  for (const id of ['mara', 'pip'] as const) {
    const bench = workshop('dyehouse', scene)!;
    const board = bench.work.parent!, fold = board.getObjectByName('linen fold')!;
    board.rotation.y = board.position.x = 0;
    board.position.z = id === 'pip' ? -0.09 : -WORK_STEP;
    const b = await makeNeighbour(id);
    scene.add(b.j.root);
    let closest = Infinity, gap = -Infinity, gapAt = 0, hit = 0, hitAt = 0;
    const sample: string[] = [];
    for (let k = 0; k <= 300; k++) {
      const t = k / 60;
      const e = { id, task: 'layCloth', at: t, duration: 5, x: 0, z: 0, facing: 0, speed: 0, seat: false } as const;
      bench.update(e, (id === 'pip' ? 320 : 150) + t);
      moveNeighbour(b, e, 1 / 60, t, k === 0);
      if (k % 3) continue;
      const drawing = t >= 1.05 && t < 2.55;
      if (drawing && !fold.visible) throw new Error('Missing fold at ' + t);
      for (const hand of [b.left, b.right]) {
        const skin = hand.bareSkin ?? hand.skin;
        skin.skeleton!.bones.forEach(b => b.updateWorldMatrix(true, false));
        skin.updateWorldMatrix(true, false);
        let distance = Infinity;
        for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
          skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld);
          const z = p.z - board.position.z;
          if (z < 0.425) continue;
          const y = p.y - board.position.y;
          const d = Math.min(y - (z >= 0.46 ? 0.009 : 0), fold.visible ? Math.hypot(z - fold.position.z, y - fold.position.y) - 0.006 : Infinity);
          if (d < hit) { hit = d; hitAt = t; }
          distance = Math.min(distance, drawing ? Math.hypot(z - fold.position.z, y - fold.position.y) - 0.006 : d);
        }
        if (!drawing && (t < 3 || t > 4)) continue;
        closest = Math.min(distance, closest);
        if (distance > gap) { gap = distance; gapAt = t; }
        if (k % 15 === 0) sample.push(mm(distance));
      }
    }
    rows.push(id + ' fold ' + mm(closest) + ' to ' + mm(gap) + ' mm at ' + gapAt + ', overlap ' + mm(hit) + ' at ' + hitAt);
    if (!(gap < 0.003 && hit > -0.004)) failures.push(id + ' fold ' + sample.join(' '));
    b.j.root.removeFromParent();
    board.removeFromParent();
  }
  if (!linenOnly) for (const id of ['ena', 'fenn', 'nessa', 'bram', 'pip', 'mara'] as const) {
    const clay = id === 'bram' || id === 'nessa';
    const stamp = id === 'mara' || id === 'pip';
    const bench = workshop(clay ? 'pottery' : stamp ? 'dyehouse' : 'apiary', scene)!;
    const { work } = bench, root = work.parent!;
    root.position.x = root.rotation.y = 0;
    const body = await makeNeighbour(id);
    root.position.z = body.j.root.scale.x < 0.8 ? -0.09 : -WORK_STEP;
    scene.add(body.j.root);
    let nearest = Infinity, gap = -Infinity, table = Infinity, travel = 0, step = 0;
    let nearestAt = 0, gapAt = 0, tableAt = 0, stepAt = 0;
    const profile: string[] = [];
    const last = [new Vec3(), new Vec3()];
    const duration = stamp ? 16 : 8;
    let prints = 0, slip = 0, slipAt = 0;
    const handle = new Vec3();
    for (let k = 0; k <= duration * 60; k++) {
      const t = k / 60;
      const e = { id, task: clay ? 'turnClay' : stamp ? 'printCloth' : 'rollWax', at: t, duration, x: 0, z: 0, facing: 0,
        speed: 0, seat: false } as const;
      bench.update(e);
      moveNeighbour(body, e, 1 / 60, t, k === 0, stamp ? work : undefined);
      if (stamp) {
        const flower = root.getObjectByName('printed flower ' + prints);
        if (flower?.visible) {
          if (p.copy(work.position).sub(flower.position).sub(handle.set(0, 0.0954, 0)).length() > 0.002)
            throw new Error(id + ' printed away from the block at ' + t);
          prints++;
        }
        if (t >= STAMP_LIFT && t <= duration - STAMP_LIFT) {
          body.right.vis.localToWorld(fistAxisLocal(body.right, STAMP_RADIUS / body.j.root.scale.x, p));
          const error = p.distanceTo(work.getWorldPosition(handle));
          if (error > slip) { slip = error; slipAt = t; }
        }
      }
      travel = Math.max(travel, Math.abs(clay ? work.rotation.y : work.rotation.x));
      for (const [index, hand] of [body.left, body.right].entries()) {
        hand.vis.getWorldPosition(p);
        const d = p.distanceTo(last[index]);
        if (k && d > step) { step = d; stepAt = t; }
        last[index].copy(p);
        if (k % 3) continue;
        const skin = hand.bareSkin ?? hand.skin;
        if (!skin.visible) throw new Error(id + ' invisible skin');
        skin.skeleton!.bones.forEach(b => b.updateWorldMatrix(true, false));
        skin.updateWorldMatrix(true, false);
        let closest = Infinity, x = 0;
        for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
          skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld);
          if (p.z > 0.425 + root.position.z && p.y - 0.835 < table) { table = p.y - 0.835; tableAt = t; }
          const z = p.z - root.position.z - work.position.z;
          if (stamp) {
            if (index === 0 && p.x <= 0.258 && p.x >= -0.146 && p.z >= 0.46 + root.position.z)
              closest = Math.min(closest, p.y - 0.844);
          } else if (clay) {
            const h = p.y - WHEEL_TOP;
            const radial = Math.hypot(p.x, z);
            if (radial < 0.216 && h < table) { table = h; tableAt = t; }
            if (h < 0 || h > 0.194) continue;
            const r = h >= 0.18 ? 0.096 : h <= 0.015 ? 0.094 : CLAY_RADIUS;
            if (radial - r < closest) { x = h; closest = radial - r; }
          } else if (Math.abs(p.x) <= 0.1865) {
            const separation = Math.hypot(z, p.y - root.position.y - work.position.y) - WAX_RADIUS;
            if (separation < closest) { x = p.x; closest = separation; }
          }
        }
        if (stamp && index === 1) continue;
        if (clay ? k >= 60 && k <= 180 && k % 30 === 0 : index === 0 && k >= 48 && k <= 96 && k % 6 === 0)
          profile.push(mm(closest) + '@' + mm(x));
        if (closest < nearest) { nearest = closest; nearestAt = t; }
        const start = clay ? 0.92 : stamp ? STAMP_LIFT : WAX_BEAT;
        if (t >= start && t <= duration - start && closest > gap) { gap = closest; gapAt = t; }
      }
    }
    if (stamp) rows.push(id + ' prints ' + prints + ' handle slip ' + mm(slip) + ' at ' + slipAt.toFixed(2));
    rows.push(id + ' skin to ' + (stamp ? 'cloth' : work.name) + ' mm ' + mm(nearest) + ' at ' + nearestAt.toFixed(2) + ' to ' + mm(gap) + ' at ' +
      gapAt.toFixed(2) + ', edge ' + mm(table) + ' at ' + tableAt.toFixed(2) + ', wrist per frame ' + mm(step) + ' at ' + stepAt.toFixed(2));
    const motion = stamp ? prints === 4 && slip < 0.002 : travel > 2;
    if (!(motion && gap < 0.003 && nearest > -0.004 && table > 0 && step < 0.055)) failures.push(id + ' ' + profile.join(' '));
    body.j.root.removeFromParent();
    root.removeFromParent();
  }
  if (failures.length) throw new Error(rows.join('\n') + '\nCheck hand contact for ' + failures.join(' and '));
  return { steps: [{ step: 'workbench', at: 0 }], pose() {}, read: () => rows };
}
