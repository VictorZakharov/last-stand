import { HERO_RADIUS } from '../../src/data/balance';
import { CASTLE_HANDS } from '../../src/data/castle';
import { groundAt, insideRing } from '../../src/data/castlePlan';
import { Node, Vec3 } from '../../src/engine/api/index.ts';
import { holdHour } from '../../src/game/clock';
import { G } from '../../src/state';
import type { Obstacle } from '../../src/types';
import { Company } from '../../src/world/castle/company';
import type { CastleMats } from '../../src/world/castle/mats';
import { resolveProps } from '../../src/world/collision';

/** Run a complete water trip on either side of the crossing, with both
 * swinging buckets. Drive a player into the moving wheel at the same time. */
export async function crossing(mats: CastleMats, obstacles: Obstacle[]) {
  const group = new Node(), v = new Vec3();
  holdHour(10);
  G.player = { pos: { x: 0, z: 13 }, obj: { position: { y: 0 } } } as unknown as typeof G.player;
  G.arena = { place: 'studio', room: 'castle', obstacles, wall: { standsIn: insideRing } } as unknown as typeof G.arena;
  const company = new Company({ group, mats, obstacles: [], floorAt: groundAt });
  for (const wait of company.seating(CASTLE_HANDS.filter(h => h.livery === 'carrier'), [])) await wait;
  const man = group.getObjectByName('castle carrier')!;
  const pails: Node[] = [];
  man.traverse(part => {
    if (part.name === 'pail pins') pails.push(part);
  });
  let near = Infinity, close = '', blocked = 0, trips = 0, waiting = 0;
  const player = { x: -23.5, z: -16.6 };
  let previous = 0;
  return {
    step(t: number, dt: number) {
      // A visitor joining seven seconds into this delivery sees the first
      // full pair of pails at the pipes just before the donkey comes by.
      if (t < 7 || t > 73 && t < 317) return;
      holdHour(10 + t / 3600);
      G.time += dt;
      company.update(dt, G.time);
      if (man.position.z < -21.5 && previous >= -21.5) trips++;
      previous = man.position.z;
      if (man.position.x < -23.92 && man.position.z > -9.5 && t > 14 && t < 37) waiting++;
      for (const point of [man, ...pails]) {
        point.getWorldPosition(v);
        const r = point === man ? 0.24 : 0.17;
        for (const o of obstacles) {
          const d = Math.hypot(v.x - o.x, v.z - o.z) - o.r - r;
          if (d < near) {
            near = d;
            close = point.name + ' at ' + t.toFixed(2);
          }
        }
      }
      if (t > 38.7 && t < 42) {
        player.x = Math.min(player.x + dt, -20);
        const before = player.x;
        resolveProps(player, HERO_RADIUS);
        if (before - player.x > 0.0001) blocked++;
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Carrier ${trips} crossings, ${waiting} held frames, ${near.toFixed(3)} m clearance, ${close}`);
      const moving = obstacles.filter(o => o.moves).length;
      measured.push(`Player blocked for ${blocked} steps, ${moving} moving obstacles`);
      if (!(pails.length === 2 && trips >= 1 && near > 0.025 && waiting)) faults.push('Pail route obstructed by team');
      if (!blocked || moving < 5) faults.push('Player passed through cart');
    },
  };
}
