import { HERO_RADIUS } from '../../src/data/balance';
import { CASTLE_HANDS } from '../../src/data/castle';
import { groundAt, insideRing } from '../../src/data/castlePlan';
import { Node, Vec3 } from '../../src/engine/api/index.ts';
import { holdHour, hourNow } from '../../src/game/clock';
import { G } from '../../src/state';
import type { Obstacle } from '../../src/types';
import { supplyRound } from '../../src/world/castle/bayQueue';
import { Company } from '../../src/world/castle/company';
import type { Freight } from '../../src/world/castle/freight';
import { waterBrake } from '../../src/world/castle/freightTraffic';
import type { CastleMats } from '../../src/world/castle/mats';
import { resolveProps } from '../../src/world/collision';

async function waterRun(mats: CastleMats, obstacles: Obstacle[]) {
  const group = new Node();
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
  return { man, pails, company };
}

/** Run a complete water trip on either side of the crossing, with both
 * swinging buckets. Drive a player into the moving wheel at the same time. */
export async function crossing(mats: CastleMats, obstacles: Obstacle[]) {
  const { man, pails, company } = await waterRun(mats, obstacles);
  const v = new Vec3();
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

/** Block the carrier halfway to the trough. The visitor would leave him
 * directly in the bed of the turning cart without a working right of way. */
export async function interruption(mats: CastleMats, obstacles: Obstacle[], team: Freight, hz: number,
  measured: string[], faults: string[]) {
  const { man, pails, company } = await waterRun(mats, obstacles);
  const hero = G.player.pos, v = new Vec3(), last = new Vec3(), at = new Vec3();
  const wheel = team.root.getObjectByName('near wheel')!;
  let near = Infinity, stalled = 0, waited = 0, entered = 0, speed = 0;
  hero.z = -18.56;
  for (let i = 299 * hz; i <= 382 * hz; i++) {
    const t = i / hz, dt = 1 / hz, hour = 10 + t / 3600;
    holdHour(hour);
    hero.x = -24.72 - Math.min(3, Math.max(0, t - 352) * 1.4);
    resolveProps(hero, HERO_RADIUS);
    G.time += dt;
    company.update(dt, G.time);
    const { time } = supplyRound(hourNow(), false, waterBrake);
    team.update(dt, time);
    if (t < 330) continue;
    wheel.getWorldPosition(at);
    if (t > 330) speed = Math.max(speed, at.distanceTo(last) * hz);
    last.copy(at);
    if (Math.hypot(man.position.x + 24.18, man.position.z + 17.68) < 0.08) stalled++;
    if (Math.abs(time - 344) < 0.0001) waited++;
    if (time > 359) entered++;
    for (const part of [man, ...pails]) {
      part.getWorldPosition(v);
      const radius = part === man ? 0.24 : 0.17;
      for (const o of obstacles) if (o.moves) {
        near = Math.min(near, Math.hypot(v.x - o.x, v.z - o.z) - radius - o.r);
      }
    }
  }
  measured.push('Visitor held carrier ' + stalled + ' frames, cart waited ' + waited
    + ', resumed ' + entered + ', gap ' + near.toFixed(3) + ' m, wheel ' + speed.toFixed(2) + ' m/s');
  if (!(stalled > 4 * hz && waited > 4 * hz && entered > 3 * hz && near > 0.04 && speed < 1.6)) {
    faults.push('Carrier held in the turn');
  }
}
