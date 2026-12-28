// Stay in the keep through both changes of the upstairs watch. Check the
// actual stair and stop one pace ahead of each member of the household.
import { HALL, UPPER } from '../../src/data/castleKeep';
import { SHELF } from '../../src/world/castle/galleryService';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import type { Room } from '../../src/world/rooms';
import { galleryFlight } from './galleryFlight';

/** Invoke with --keep motion gallery [60hz]. The visits on each flight
 * also check the change from one floor's collision grid to the other. */
export function galleryRoute(room: Room, hz: number) {
  const measured: string[] = [], faults: string[] = [];
  const upper = room.group.getObjectByName('keep upper floor')!;
  const people = ['housekeeper', 'page'].map(id => {
    const body = upper.getObjectByName('castle ' + id)!;
    return { body, check: galleryFlight(body), id };
  });
  const hero = G.player.pos, feet = G.player.obj.position;
  const start = hero.clone(), ground = feet.clone();
  const rest = () => {
    hero.set(0, 0, 13);
    feet.copy(hero);
  };
  const west = room.group.getObjectByName('hall west leaf')!;
  let nearest = Infinity, chimney = Infinity, shelf = Infinity, encounters = 0, pair = '';
  try {
    for (const [hour, i, up] of [[21, 0, 0], [22, 1, 0], [5.75, 0, 1], [6.25, 1, 1]]) {
      const { body, check, id } = people[i];
      const p = body.position;
      let clock = 0, wait = 0, passed = false, held = false, through = false;
      const previous = p.clone();
      let peak = 0, where = '';
      const path: string[] = [];
      rest();
      holdHour(hour);
      while (clock < 95) {
        const visible = body.visible;
        const stair = visible && p.z < -4.65;
        const dt = stair ? 1 / hz : 0.125;
        if (!held && stair && (up ? p.y > 3.25 : p.y < 1.15)) {
          held = true;
          wait = 1.6;
          hero.set(p.x - (up ? 0.42 : 0), 0, p.z + 0.6);
          feet.set(hero.x, p.y, hero.z);
        }
        if (wait > 0 && (wait -= dt) <= 0) rest();
        G.time += dt;
        clock += dt;
        room.update(dt, G.time);
        check.sample(dt);
        const other = people[1 - i].body;
        if (body.visible && p.y === UPPER.top && p.x > -6 && p.z > -6.5 && p.z < 4.8) {
          chimney = Math.min(chimney, Math.hypot(p.x + HALL.half - 0.12, p.z) - 0.6);
          shelf = Math.min(shelf, Math.hypot(Math.max(0, Math.abs(p.x - SHELF.x) - SHELF.width / 2),
            Math.max(0, Math.abs(p.z - SHELF.z) - SHELF.depth / 2)));
          if (other.visible) {
            encounters++;
            const gap = p.distanceTo(other.position);
            if (gap < nearest) {
              nearest = gap;
              pair = id + '@' + clock.toFixed(2) + ' at ' + p.x.toFixed(2) + ',' + p.z.toFixed(2);
            }
          }
        }
        if (visible !== body.visible && (p.z < 13.99 || west.rotation.y))
          faults.push(id + ' changed visibility outside the closed vestibule');
        if (visible && body.visible && p.distanceTo(previous) / dt > peak) {
          peak = p.distanceTo(previous) / dt;
          where = previous.toArray().map(n => n.toFixed(2)) + ' to ' + p.toArray().map(n => n.toFixed(2));
        }
        if (Math.floor(clock / 6) === path.length) path.push(p.toArray().map(n => n.toFixed(1)).join(','));
        if (body.visible && p.z > 12 && p.z < 13) through = true;
        if (body.visible && p.z < -9.8) passed = true;
        previous.copy(p);
        if (!up && !body.visible || up && passed && p.y === UPPER.top && p.z > -6) break;
      }
      measured.push(id + ' at ' + hour + ' took ' + clock.toFixed(2) + ' s, peak ' + peak.toFixed(2) + ' m/s');
      if (!held || !through || !passed || peak > 1.35 || clock >= 95) faults.push(id + ' failed at ' + hour
        + ' visit ' + held + ' door ' + through + ' landing ' + passed + ' peak ' + where + ' path ' + path.join('/'));
    }
    measured.push('Gallery passing ' + nearest.toFixed(3) + ' m ' + pair + ', breast ' + chimney.toFixed(3)
      + ', shelf ' + shelf.toFixed(3) + ', samples ' + encounters);
    if (!encounters || nearest < 0.73 || chimney < 0.32 || shelf < 0.32) faults.push('Gallery aisle clearance');
    for (const { check } of people) check.report(measured, faults);
  } finally {
    hero.copy(start);
    feet.copy(ground);
  }
  return { measured, faults };
}
