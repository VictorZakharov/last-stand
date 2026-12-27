import { LitMaterial, Vec3, type World } from '../../src/engine/api/index.ts';
import { HOMES, STREETS } from '../../src/data/neighbours';
import { bedtime, day, offsets, RISE_AT, SETTLE_AT } from '../../src/world/neighbourDay';
import { roundedBox } from '../../src/engine/api/shapes/index.ts';
import { part } from '../../src/entities/models/rig';
import type { FarmBody } from '../../src/entities/models/farmWorker';
import { makeNeighbour, type Neighbour } from '../../src/world/neighbourModel';
import { moveNeighbour } from '../../src/world/neighbourMotion';
import { bedAt, bedLength, bedMotion, feetOnBed, MATTRESS, quiltEnd, RISE } from '../../src/world/cottageBed';
import { foldedQuilt } from '../../src/entities/models/bedtime';

/** Follow a single resident from the pillow to the aisle or back again. */
export function morningStudy(scene: World, b: Neighbour | FarmBody, evening = false) {
  const k = ('joints' in b ? b.root : b.j.root).scale.x, length = bedLength(k < 0.8);
  foldedQuilt(scene, b.id, quiltEnd(k < 0.8), MATTRESS, -0.45);
  const linen = new LitMaterial({ color: 0xb7794a }), cotton = new LitMaterial({ color: 0xeac287 });
  part(roundedBox(length, 0.3, 1, 5, 0.08), linen, scene, 0, 0.456, -0.45);
  part(roundedBox(0.44, 0.17, 0.74, 4, 0.07), cotton, scene, 0.32 - length / 2, 0.631, -0.45);
  return {
    steps: [{ at: 0, step: evening ? 'settle' : 'wake' }, { at: evening ? 2 : 3, step: 'sit' },
      { at: evening ? 4.7 : 4.91, step: evening ? 'sleep' : 'stand' }],
    pose(t: number) {
      const bed = bedMotion(evening ? RISE - t : t, -1, k);
      if ('joints' in b) {
        b.root.position.set(feetOnBed(k) + bed.along, bed.lift, -0.45 - bed.across);
        b.root.rotation.y = Math.PI / 2 + bed.yaw;
        b.sleep(t, bed, 1 / 60);
        return;
      }
      moveNeighbour(b, { id: b.id, task: evening ? 'settle' : 'wake', at: t, duration: RISE, bed,
        x: feetOnBed(k) + bed.along, z: -0.45 - bed.across,
        facing: Math.PI / 2 + bed.yaw, lift: bed.lift, speed: 0, seat: false }, 1 / 60, t, false);
    },
    read: () => ['Bed transition on the resident’s own rig'],
  };
}

// Include the first and last walking frames. A clip of the bed pose alone
// would miss a one-frame jump to the aisle, or an arm left on the blanket.
export async function bedStudy(scene: World, only?: string) {
  const rows: string[] = [], errors: string[] = [];
  const p = new Vec3();
  for (const [i, home] of STREETS.entries()) for (const [member, id] of HOMES[home].entries()) {
    if (only && only !== home && only !== id) continue;
    const body = await makeNeighbour(id), { j } = body;
    scene.add(j.root);
    const joints = [j.head, j.hips, j.handL, j.handR, j.kneeL, j.kneeR, j.ankleL, j.ankleR];
    const last = joints.map(() => new Vec3());
    const peaks = joints.map(() => 0), times = joints.map(() => '');
    const pillow = bedAt(home, member);
    const offset = quiltEnd(j.root.scale.x < 0.8) - feetOnBed(j.root.scale.x);
    const stack = new Vec3(pillow.x + offset * Math.sin(pillow.facing), MATTRESS + 0.042,
      pillow.z + offset * Math.cos(pillow.facing));
    for (const down of [false, true]) {
      const zero = (down ? SETTLE_AT : RISE_AT) - offsets[i] + member * 170;
      const tasks: string[] = [];
      let landed = false;
      const margin = 36;
      for (let frame = -margin; frame <= RISE * 30 + margin; frame++) {
        const t = frame / 30;
        const e = day(home, member, zero + t, home, (down ? bedtime[id] : 6) + (338 + t) / 3600);
        if (!e || e.id !== id) throw new Error(id + ' missing at ' + t);
        if (tasks.at(-1) !== e.task) tasks.push(e.task);
        moveNeighbour(body, e, 1 / 30, zero + t, frame === -margin || !down && tasks.length === 3 && e.at < 1 / 30);
        if (e.task === 'sleep' && !body.cover.visible) errors.push(id + ' uncovered');
        if (e.bed && Math.abs(e.bed.t - 2.3) < 0.01) {
          const gap = body.cover.getWorldPosition(p).distanceTo(stack);
          landed = body.cover.visible && gap < 0.004;
          if (!landed) errors.push(id + ' quilt missed stack by ' + Math.round(gap * 1000) + ' mm');
        }
        for (const [k, joint] of joints.entries()) {
          joint.getWorldPosition(p);
          const d = p.distanceTo(last[k]);
          if (!Number.isFinite(d)) throw new Error(id + ' invalid joint at ' + t);
          if (frame > -margin && d > peaks[k]) {
            peaks[k] = d;
            times[k] = (down ? 'night ' : 'morning ') + t.toFixed(2);
          }
          last[k].copy(p);
        }
      }
      const expected = down ? 'walk settle sleep' : 'sleep wake walk';
      if (!landed || tasks.join(' ') !== expected) errors.push(id + ' ' + tasks.join(' '));
    }
    rows.push(id + ' max mm/frame ' + peaks.map((v, k) => Math.round(v * 1000) + (v > 0.08 ? ' @' + times[k]
      : '')).join(' '));
    if (peaks.some((v, k) => v > (k < 2 ? 0.064 : 0.097))) errors.push(id + ' discontinuity');
    j.root.removeFromParent();
  }
  if (!rows.length) throw new Error('Unknown bedroom ' + only);
  if (errors.length) throw new Error(rows.join('\n') + '\n' + errors.join(', '));
  return { steps: [{ step: 'beds', at: 0 }], pose() {}, read: () => rows };
}
