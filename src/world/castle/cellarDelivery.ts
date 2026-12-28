// A shipment stays on the west-wall pallet, in the porters' grips or on a
// rack. Between visits the day book, never a second simulation, owns stock.
import { Node, type Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import type { Obstacle } from '../../types';
import { keepApart, mergeRoom } from '../rooms';
import { channel, racks } from './cellarDeliveryKit';
import { BINS, carryInside, HOME, putAway, RAIL, runAt } from './cellarDeliveryPath';
import type { Seating } from './company';
import { dayBook, GOODS, ISSUE, roundAt, RUNS } from './dayBook';
import { framed } from './joinery';
import type { CastleMats } from './mats';
import { porters, type Portage } from './porter';

/** Keep a contact disc around a load only while carried. */
export function staffBlock(obstacles: Obstacle[], r: number, h: number) {
  const stop: Obstacle = { x: 0, z: 0, r, h, aloft: false, moves: true };
  let inRoom = false;
  return (position: Vec3, here = true) => {
    if (inRoom !== here) {
      if (here) obstacles.push(stop);
      else {
        const k = obstacles.indexOf(stop);
        if (k >= 0) obstacles.splice(k, 1);
      }
      inRoom = here;
    }
    stop.x = position.x;
    stop.z = position.z;
  };
}

/** One independently seekable room for the studio and in-game cellar. */
export function* larderRun(parent: Node, mats: CastleMats, obstacles: Obstacle[]) {
  const station = framed(parent, 0, 0, 0);
  station.name = 'larder transfer bay';
  const pallet = channel(station, mats, obstacles);
  const count = racks(station, mats, obstacles);
  mergeRoom(station);
  keepApart(station);
  yield;
  const team = yield* porters(parent, mats);
  const men = team.crew.map(() => staffBlock(obstacles, 0.263, 1.8));
  const carried = staffBlock(obstacles, 0.28, 1.36);
  const idle: Portage = { load: 'chest', ...BINS.chest, y: RAIL.high, yaw: 0, lift: 0, grip: 0, walk: 0,
    blocked: false, crew: HOME };
  const tallies = new Map<string, ReturnType<typeof dayBook>>();
  let last = '';
  const phase = (index: number, time: number) => {
    const key = index + '/' + GOODS.filter(load => time >= putAway(index, load) + 7.73).length + '/' + (time >= ISSUE);
    if (key === last) return;
    last = key;
    let stock = tallies.get(key);
    if (!stock) {
      stock = dayBook(index, time < ISSUE ? Math.max(0, time - 7.73) : time);
      tallies.set(key, stock);
    }
    for (const load of GOODS) count(load, stock[load].stored);
    if (import.meta.env.DEV) station.userData.stock = stock;
  };

  function step(dt: number, index: number, time: number) {
    const open = index >= 0 && index < RUNS;
    if (!open) {
      index = RUNS - 1;
      time = ISSUE + 180;
    }
    const run = runAt(index, time);
    const job = run ? carryInside(run) : idle;
    phase(index, time);
    pallet(run?.u ?? -5);
    team.pose(dt, time, job);
    for (const [k, load] of GOODS.entries()) {
      const piece = team.cargo[load];
      const present = time >= putAway(index, load) - 4 && time <= ISSUE + k * 20 + 14.4;
      piece.visible = present;
      if (!present || run?.load === load) continue;
      const { x, z } = BINS[load];
      piece.position.set(x, RAIL.high, z);
      piece.rotation.set(0, 0, 0);
    }
    for (const [i, porter] of team.crew.entries()) {
      men[i](porter.position);
      if (import.meta.env.DEV) porter.userData.task = run ? (run.out ? 'Issue ' : 'Store ') + run.load : 'Stand by';
    }
    carried(team.cargo[job.load].position, job.lift > 0.01);
    return run;
  }
  return { step, team, station };
}

/** The cellar follows the same half-hour clock as the receiving bay. */
export function* cellarDelivery(parent: Node, mats: CastleMats, obstacles: Obstacle[]):
  Seating<(dt: number, t: number) => void> {
  const room = yield* larderRun(parent, mats, obstacles);
  const update = (dt: number) => {
    const { index, time } = roundAt(hourNow());
    room.step(dt, index, time);
  };
  update(0);
  return update;
}
