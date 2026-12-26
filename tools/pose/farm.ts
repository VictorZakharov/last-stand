// The same river and pouring beats used in the village. No village boot needed.
import { LitMaterial, type World } from '../../src/engine/api/index.ts';
import * as shapes from '../../src/engine/api/shapes/index.ts';
import { farmBody, prepareWorker } from '../../src/entities/models/farmWorker';
import { heroDetail } from '../../src/entities/models/detail';
import { built } from '../../src/entities/models/steps';
import { part } from '../../src/entities/models/rig';

export async function farmStudy(id: string, scene: World, from: string) {
  if (id !== 'stockman' && id !== 'marketGardener') throw new Error('Use stockman or marketGardener');
  await prepareWorker(id, heroDetail());
  const body = built(farmBody(id));
  scene.add(body.root);
  if (from === 'story') return (await import('./tableTalk')).tableStudy(body);
  if (from === 'supper') return (await import('./supper')).supperStudy(body);
  part(shapes.cylinder(1.55, 1.55, 0.05, 48), new LitMaterial({ color: 0x6a7254 }), scene, 0, -0.026);
  return {
    steps: [{ at: 0, step: 'lower' }, { at: 1.25, step: 'fill' }, { at: 2, step: 'lift' }, { at: 3.9, step: 'pour' }, { at: 6, step: 'empty' }],
    pose(t: number) {
      body.pose(1 / 60, t, 0, t < 3.5 ? 'fill' : 'pour', t, t === 0);
    },
  };
}
