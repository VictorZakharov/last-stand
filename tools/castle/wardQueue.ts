// A suspended evening can bring every worker to the stair together.
import { KEEP_DOOR } from '../../src/data/castle';
import { FRONT, FRONT_FOOT, KEEP_FLOOR } from '../../src/data/castlePlan';
import type { Node } from '../../src/engine/api/index.ts';
import { G } from '../../src/state';
import type { Room } from '../../src/world/rooms';

/** Put the hero in front of the first arrival and check all the pairs
 * behind them, including the scales crew sharing the same centre line. */
export function wardQueue(room: Room) {
  const hero = G.player.pos, feet = G.player.obj.position;
  const home = hero.clone(), ground = feet.clone();
  const people: Node[] = [];
  room.group.traverse(n => {
    if (n.userData.motionRig || n.name.startsWith('provision porter ') || n.name === 'supply clerk') people.push(n);
  });
  const restore = () => {
    hero.copy(home);
    feet.copy(ground);
  };
  let seconds = 0, held = 0, together = 0, waiting = 0, closest = Infinity, visitor = Infinity, who = '';
  const flight: Node[] = [];
  return {
    observe(dt: number) {
      seconds += dt;
      flight.length = 0;
      for (const n of people) {
        const { x, y, z } = n.position;
        if (!n.visible || y > KEEP_FLOOR + 0.1 || Math.abs(x) > FRONT.half ||
            z < FRONT.wall - 1.8 || z > FRONT_FOOT + 0.95) continue;
        if (!held && n.name !== 'castle guard' && Math.abs(x) < 0.1 &&
            z >= FRONT.edge && z < FRONT.edge + 0.6) {
          hero.set(0, 0, KEEP_DOOR.stand[1]);
          feet.set(0, KEEP_FLOOR, hero.z);
          held = 18;
        }
        for (const ahead of flight) {
          const distance = Math.hypot(x - ahead.position.x, z - ahead.position.z);
          if (distance < closest) {
            closest = distance;
            who = n.name + '/' + ahead.name + ' at ' + x.toFixed(2) + ',' + z.toFixed(2) + ' +' + seconds.toFixed(2);
          }
        }
        flight.push(n);
      }
      if (held > 0) {
        const line = flight.filter(n => Math.abs(n.position.x) < 0.1 && n.position.z >= hero.z);
        together = Math.max(together, line.length);
        for (const n of line) visitor = Math.min(visitor, n.position.z - hero.z);
        if (line.length > 1 && line.some(n => n.position.z - hero.z < 1.08)) waiting += dt;
        held -= dt;
        if (held <= 0) {
          held = -1;
          restore();
        }
      }
    },
    restore,
    check(measured: string[], faults: string[]) {
      const report = 'Ward landing ' + together + ' queued, ' + waiting.toFixed(2) + 's held, ' +
        visitor.toFixed(3) + ' m to visitor, ' +
        closest.toFixed(3) + ' m between ' + who;
      measured.push(report);
      if (held !== -1 || waiting < 2 || visitor < 0.78 || closest < 0.64 || !who) faults.push(report);
    },
  };
}
