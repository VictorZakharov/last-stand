// Check the actual skinned hands, including the descent and withdrawal at
// the near edge of the bench. A wrist target alone missed hovering fingers.
import { Vec3, type World } from '../../src/engine/api/index.ts';
import { candleBench, WAX_BEAT, WAX_RADIUS, waxTravel } from '../../src/world/candleBench';
import { WAX_STEP } from '../../src/world/neighbourDay';
import { makeNeighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';

const mm = (n: number) => (n * 1000).toFixed(2);
export async function workbenchStudy(scene: World) {
  const rows: string[] = [], failures: string[] = [];
  const { root, candle, roll } = candleBench();
  root.position.x = root.rotation.y = 0;
  root.position.z = -WAX_STEP;
  scene.add(root);
  const p = new Vec3();
  for (const id of ['ena', 'fenn'] as const) {
    const body = await makeNeighbour(id);
    scene.add(body.j.root);
    let nearest = Infinity, gap = -Infinity, table = Infinity, travel = 0, step = 0;
    let nearestAt = 0, gapAt = 0, tableAt = 0, stepAt = 0;
    const profile: string[] = [];
    const last = [new Vec3(), new Vec3()];
    for (let k = 0; k <= 480; k++) {
      const t = k / 60;
      roll(waxTravel(t, 8));
      moveNeighbour(body, { id, task: 'rollWax', at: t, duration: 8, x: 0, z: 0, facing: 0,
        speed: 0, seat: false }, 1 / 60, t, k === 0);
      travel = Math.max(travel, Math.abs(candle.rotation.x));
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
          if (p.z > 0.425 - WAX_STEP && p.y - 0.835 < table) { table = p.y - 0.835; tableAt = t; }
          if (Math.abs(p.x) <= 0.1865) {
            const separation = Math.hypot(p.z - root.position.z - candle.position.z, p.y - root.position.y - candle.position.y) - WAX_RADIUS;
            if (separation < closest) { x = p.x; closest = separation; }
          }
        }
        if (index === 0 && k >= 48 && k <= 96 && k % 6 === 0) profile.push(mm(closest) + '@' + mm(x));
        if (closest < nearest) { nearest = closest; nearestAt = t; }
        if (t >= WAX_BEAT && t <= 8 - WAX_BEAT && closest > gap) { gap = closest; gapAt = t; }
      }
    }
    rows.push(id + ' skin to wax mm ' + mm(nearest) + ' at ' + nearestAt.toFixed(2) + ' to ' + mm(gap) + ' at ' +
      gapAt.toFixed(2) + ', edge ' + mm(table) + ' at ' + tableAt.toFixed(2) + ', wrist per frame ' + mm(step) + ' at ' + stepAt.toFixed(2));
    if (!(travel > 2 && gap < 0.003 && nearest > -0.004 && table > 0 && step < 0.055)) failures.push(id + ' ' + profile.join(' '));
    body.j.root.removeFromParent();
  }
  if (failures.length) throw new Error(rows.join('\n') + '\nCheck hand contact for ' + failures.join(' and '));
  return { steps: [{ step: 'workbench', at: 0 }], pose() {}, read: () => rows };
}
