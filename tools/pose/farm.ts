// The same river and pouring beats used in the village. No village boot needed.
import { LitMaterial, Vec3, type World } from '../../src/engine/api/index.ts';
import { fistAxisLocal } from '../../src/entities/models/hands';
import { workBeat } from '../../src/data/farmLife';
import { EMPTY, landing, release, SPILL } from '../../src/data/farmWater';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import { farmBody, prepareWorker } from '../../src/entities/models/farmWorker';
import { heroDetail } from '../../src/entities/models/detail';
import { built } from '../../src/entities/models/steps';
import { part } from '../../src/entities/models/rig';

/** Build a worker or householder with a selected activity for the pose studio. */
export async function farmStudy(id: string, scene: World, from: string) {
  if (id === 'ranger' && from === 'brims') return (await import('./brims')).brimStudy(scene);
  if (id !== 'stockman' && id !== 'marketGardener') return (await import('./resident')).residentStudy(id, scene, from);
  await prepareWorker(id, heroDetail());
  const body = built(farmBody(id));
  scene.add(body.root);
  if (from === 'wake' || from === 'settle') return (await import('./rising')).morningStudy(scene, body,
    from === 'settle');
  if (from === 'story') return (await import('./tableTalk')).tableStudy(body);
  if (from === 'supper') return (await import('./supper')).supperStudy(body);
  part(shapes.cylinder(1.55, 1.55, 0.05, 48), new LitMaterial({ color: 0x6a7254 }), scene, 0, -0.026);
  const pail = body.root.getObjectByName('river bucket')!;
  const stream = body.root.getObjectByName('water falling')!;
  const chores = from === 'chores';
  const garden = id === 'marketGardener';
  const target = new LitMaterial({ color: garden ? 0x45382c : 0x3f5d63, roughness: garden ? 0.95 : 0.21 });
  const centre = garden ? 1.55 : 0.98;
  const surface = part(shapes.box(1.7, 0.018, garden ? 1.61 : 0.52), target, scene, 0, landing(garden) - 0.009, centre);
  const wood = new LitMaterial({ color: 0x885533 });
  const boards = [-1, 1].map(s => part(shapes.box(1.7, landing(garden) + 0.065, 0.039), wood,
    scene, 0, (landing(garden) + 0.065) / 2, centre + s * (garden ? 0.83 : 0.28)));
  const jet = body.root.getObjectByName('pouring water')!;
  const hands = [body.left, body.cup.right], wrist = new Vec3(), pin = new Vec3(), shoulder = new Vec3();
  let worst = 0, offAt = 0, held = 0, wet = 0, high = -Infinity;
  return {
    focus: from === 'water' ? new Vec3(0, 0.67, 0.64) : undefined,
    steps: chores ? [{ at: 0, step: id === 'stockman' ? 'scatter feed' : 'tend plants' }]
      : [{ at: 0, step: 'lower' }, { at: 1.25, step: 'fill' }, { at: 2, step: 'lift' }, { at: 3.9, step: 'pour' },
        { at: 6, step: 'set down' }, { at: 7.08, step: 'let go' }],
    pose(t: number) {
      surface.visible = !chores && t >= 3.5;
      for (const board of boards) board.visible = surface.visible;
      if (chores) {
        const beat = workBeat(id, t);
        body.pose(1 / 60, t, 0, id === 'stockman' ? 'feed' : 'tend', beat, t === 0);
      } else body.pose(1 / 60, t, 0, t < 3.5 ? 'fill' : 'pour', t, t === 0);
      const j = body.joints;
      for (const [i, h] of hands.entries()) {
        (i ? j.shoulderR : j.shoulderL).getWorldPosition(shoulder);
        (i ? j.handR : j.handL).getWorldPosition(wrist);
        high = Math.max(high, wrist.y - shoulder.y);
        if (chores || t > 7.08) continue;
        if (!pail.visible) throw new Error('Lost bucket during the lift');
        pail.localToWorld(pin.set(i ? -0.225 : 0.225, 0, 0));
        h.vis.localToWorld(fistAxisLocal(h, 0.016, wrist));
        const gap = pin.distanceTo(wrist);
        if (gap > worst) {
          worst = gap;
          offAt = t;
        }
        held++;
      }
      if (!chores && t > SPILL + release(SPILL, garden).flight && t < EMPTY && !(stream.visible && jet.visible)) {
        throw new Error('Stream broke during pour at ' + t);
      }
      if (stream.visible && jet.visible) wet++;
    },
    read() {
      if (!(high < 0)) throw new Error('A working wrist rose past the shoulder');
      if (!chores && (!held || worst > 0.006)) throw new Error('Loose pail at ' + offAt + 's, gap ' + worst);
      return [`Highest wrist ${(-high * 100).toFixed(1)} cm below shoulder, ${held} grips, `
        + `worst gap ${(worst * 1000).toFixed(2)} mm at ${offAt.toFixed(2)} s, ${wet} flowing frames`];
    },
  };
}
