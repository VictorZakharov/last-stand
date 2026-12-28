import { KEEP_FOLK } from '../../src/data/castleKeep';
import { Node, Vec3, type Mesh } from '../../src/engine/api/index.ts';
import { G } from '../../src/state';
import { Company } from '../../src/world/castle/company';
import { muniments } from '../../src/world/castle/keepRooms';
import { castleMats } from '../../src/world/castle/mats';
import { castleTalk } from '../../src/world/castle/talking';
import { ledger } from './ledger';
import { transitions } from './transitions';

/** One round in the archive, pausing the pen, page and volume for visitors. */
export async function manuscript(hz: number) {
  const group = new Node(), storey = new Node();
  group.add(storey);
  const yard = { group, storey, mats: castleMats(true), obstacles: [], updaters: [] };
  for (const step of muniments(yard)) void step;
  const company = new Company(yard);
  for (const wait of company.seating([], KEEP_FOLK.filter(p => p.id === 'chronicler'))) await wait;
  const clerk = group.getObjectByName('castle chronicler')!;
  const pen = clerk.getObjectByName('writing quill')!;
  const work = ledger(clerk, pen, group.getObjectByName('riders register')!,
    group.getObjectByName('riders volume') as Mesh, group.getObjectByName('ledger ink') as Mesh);
  const movement = transitions(clerk);
  const measured: string[] = [], faults: string[] = [];
  const interruptions = new Set([
    'write', 'dip', 'read', 'trace', 'smooth', 'turnPage', 'measure', 'shelve', 'inspect',
  ]);
  const eye = new Vec3(), nib = new Vec3(), hand = new Vec3(), point = new Vec3();
  const index = clerk.getObjectByName('left index fingertip')!;
  const wrist = clerk.getObjectByName('left wrist')!, previousWrist = new Vec3();
  let slide = 0;
  let frames = 0, max = 0, when = '', lost = 0, stops = 0, idle = 0, reach = 0, at = '';
  function tick() {
    G.time = ++frames / hz;
    company.update(1 / hz, G.time);
    clerk.worldToLocal(wrist.getWorldPosition(point));
    const { action, phase } = clerk.userData;
    const step = previousWrist.distanceTo(point);
    if (action === 'smooth' || action === 'trace') slide = Math.max(slide, step);
    if ((action === 'measure' || action === 'shelve') && step > reach) {
      reach = step;
      at = action + '@' + phase.toFixed(3);
    }
    previousWrist.copy(point);
    movement.sample(G.time);
    work.sample();
  }
  for (let frame = 0; frame < 60 * hz; frame++) {
    tick();
    const { action, phase } = clerk.userData;
    if (phase < 0.41 || !interruptions.delete(action)) continue;
    pen.localToWorld(nib.set(0, 0.16, 0));
    index.getWorldPosition(hand);
    clerk.localToWorld(eye.set(-1.3, 1.65, 1.2));
    const previous = castleTalk.with, camera = G.talkEye;
    try {
      castleTalk.with = 'chronicler';
      G.talkEye = eye;
      stops++;
      for (let n = 0; n < Math.round(hz * 0.7); n++) {
        tick();
        if (clerk.userData.action !== action || clerk.userData.phase !== phase) lost++;
        const left = index.getWorldPosition(point).distanceTo(hand);
        // The free hand continues to sway while the pen is held up to the window.
        if (action === 'inspect') idle = Math.max(idle, left);
        const motion = Math.max(pen.localToWorld(point.set(0, 0.16, 0)).distanceTo(nib),
          action === 'inspect' ? 0 : left);
        if (motion > max) {
          max = motion;
          when = action;
        }
      }
    } finally {
      castleTalk.with = previous;
      G.talkEye = camera;
    }
  }
  measured.push(`Archive talks ${stops}, lost ${lost} frames, drift ${max.toFixed(4)} m ${when}`);
  measured.push(`Resting arm ${idle.toFixed(4)} m, shelf step ${reach.toFixed(4)} m ${at}`);
  measured.push(`Reading hand step ${slide.toFixed(4)} m`);
  if (slide * hz > 0.45) faults.push('Abrupt reach across a line');
  if (lost || max > 0.02 || idle > 0.04 || interruptions.size) faults.push('Interrupted manuscript work');
  if (reach * hz > 2.85) faults.push('Abrupt reach for volume');
  work.report(measured, faults, hz);
  movement.report(measured, faults, hz);
  return { measured, faults };
}
