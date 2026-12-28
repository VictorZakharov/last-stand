// Observe the doors as drawn, independently of the queue that opens them.
import type { Room } from '../../src/world/rooms';
import { hallWatchCheck } from './hallWatch';

const staff = ['page', 'cook', 'quartermaster', 'chronicler'];

/** Count the crossings through the inner arch in the existing time-of-day sweep. */
export function hallTraffic(room: Room) {
  const leaf = (side: string) => room.group.getObjectByName('hall ' + side + ' leaf')!;
  const west = leaf('west'), east = leaf('east');
  const watch = hallWatchCheck(room, west, east);
  const upper = room.group.getObjectByName('keep upper floor')!;
  const workers = [...staff.map(id => room.group.children.find(n => n.name === 'castle ' + id)!),
    upper.getObjectByName('castle page')!, upper.getObjectByName('castle housekeeper')!].map(body => {
    return { body, here: body.visible, last: body.position.clone(), changes: 0, crossings: 0 };
  });
  let first = '', samples = 0, peak = 0, nearest = Infinity, cut = 0;
  let pair = '';
  function sample(hour: number) {
    watch.sample(hour);
    const angle = Math.abs(west.rotation.y);
    const fail = (what: string) => { first ||= what + ' at ' + hour; };
    if (Math.abs(west.rotation.y + east.rotation.y) > 1e-5) fail('Asymmetric leaves');
    let passing = 0;
    for (const row of workers) {
      const { body, last } = row;
      const { x, z } = body.position;
      if (row.here !== body.visible) {
        row.changes++;
        if (angle || z < 13.99 || Math.abs(x) > 0.01) fail(body.name + ' appeared or vanished in the hall');
      } else if (body.visible) {
        if ((last.z < 12) !== (z < 12)) row.crossings++;
        peak = Math.max(peak, Math.hypot(last.x - x, last.z - z));
      }
      if (body.visible && z > 11.351 && z < 13.999 && Math.abs(x) < 1.1) {
        passing++;
        samples++;
        if (angle < 1.339 || Math.abs(x) > 0.02) fail(body.name + ' crossed a closed door');
      }
      if (body.visible && z > 11.98 && Math.abs(x) < 0.5 && !cut) {
        const eye = body.position.clone().set(0, 2, 18);
        room.cutAway(eye, true);
        watch.cut(false);
        if (body.visible) fail('Outside the cut wall');
        room.cutAway(eye.set(0, 2, 8), true);
        watch.cut(true);
        if (!body.visible) fail('Hidden after showing the wall');
        cut++;
      }
      if (body.visible && (z > 9 && Math.abs(x) < 2 || z < -5 && Math.abs(x) < 5.1)) {
        for (const other of workers) if (other !== row && other.body.visible) {
          const gap = body.position.distanceTo(other.body.position);
          if (gap < nearest) {
            nearest = gap;
            pair = body.name + ' with ' + other.body.name + ' at ' + hour + ' z ' + z.toFixed(3)
              + ' x ' + x.toFixed(3) + ' angle ' + angle.toFixed(3);
          }
        }
      }
      row.here = body.visible;
      last.copy(body.position);
    }
    if (passing > 1) fail('Two people in the doorway');
  }
  function report(measured: string[], faults: string[]) {
    watch.report(measured, faults);
    for (const { body, changes, crossings } of workers) {
      measured.push(`Hall passage ${body.name} ${crossings} walks, ${changes} changes behind closed doors`);
      if (changes !== 2 || crossings !== 2) faults.push(body.name + ' missed a shift at the door');
    }
    measured.push(`Vestibule ${samples} samples, step ${peak.toFixed(3)}, gap ${nearest.toFixed(3)}, cuts ${cut}`);
    measured.push('Closest pair ' + pair);
    if (first || samples < 60 || !cut || peak > 0.26 || nearest < 0.65 || west.rotation.y) {
      faults.push(first || 'Hall traffic');
    }
  }
  return { sample, report };
}
