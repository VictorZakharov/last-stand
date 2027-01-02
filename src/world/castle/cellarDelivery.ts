// A shipment stays on the west-wall pallet, in the porters' grips or on a
// rack. Between visits the day book, never a second simulation, owns stock.
import { Node } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import type { Obstacle } from '../../types';
import { keepApart, mergeRoom } from '../rooms';
import { closedFor, supplyRound } from './bayQueue';
import { channel, racks } from './cellarDeliveryKit';
import { BINS, carryInside, HOME, putAway, RAIL, runAt } from './cellarDeliveryPath';
import type { Seating } from './company';
import { callAt, dayBook, GOODS, ISSUE, manifest, pickupAt, RUNS, TRANSFER } from './dayBook';
import { staffBlock } from './freightTraffic';
import { storesBell } from './storesBell';
import { indoorShift } from './indoorShift';
import { framed } from './joinery';
import type { CastleMats } from './mats';
import { porters, type Portage } from './porter';

/** One independently seekable room for the studio and in-game cellar. */
export function* larderRun(parent: Node, mats: CastleMats, obstacles: Obstacle[]) {
  const station = framed(parent, 0, 0, 0);
  station.name = 'larder transfer bay';
  const pallet = channel(station, mats, obstacles);
  const bins = racks(station, mats, obstacles);
  const ring = storesBell(station, mats);
  mergeRoom(station);
  keepApart(station);
  yield;
  const team = yield* porters(parent, mats, 'cellar');
  const pose = indoorShift(parent, team, 'cellar', HOME);
  const men = team.crew.map(() => staffBlock(obstacles, 0.263, 1.8));
  const carried = staffBlock(obstacles, 0.28, 1.36);
  const idle: Portage = { load: 'chest', ...BINS.chest, y: RAIL.high, yaw: 0, lift: 0, grip: 0, walk: 0,
    blocked: false, crew: HOME };
  const tallies = new Map<string, ReturnType<typeof dayBook>>();
  let last = '';
  const phase = (index: number, time: number) => {
    let changes = 0;
    for (const load of GOODS) {
      if (time >= putAway(index, load) + TRANSFER.rack) changes++;
      if (time >= pickupAt(load)) changes++;
    }
    const key = index + '/' + changes;
    if (key === last) return;
    last = key;
    let stock = tallies.get(key);
    if (!stock) {
      stock = dayBook(index, time);
      tallies.set(key, stock);
    }
    for (const load of GOODS) bins.count(load, stock[load].stored);
  };

  function step(dt: number, index: number, time: number, closed?: number, clock = time) {
    const open = index >= 0 && index < RUNS;
    if (!open) {
      index = RUNS - 1;
      time = ISSUE + 180;
    }
    const run = runAt(index, time);
    const job = run ? carryInside(run) : idle;
    job.call = ring(index, time, dt);
    job.split = manifest(index, 'sack').split;
    bins.wind(run);
    phase(index, time);
    pallet(run?.u ?? -5);
    pose(dt, clock, job, index, time, closed);
    for (const load of GOODS) {
      const piece = team.cargo[load];
      const present = run?.load === load || (time >= putAway(index, load) && time < callAt(load));
      piece.visible = present;
      if (!present || run?.load === load) continue;
      const { x, z } = BINS[load];
      piece.position.set(x, RAIL.high, z);
      piece.rotation.set(0, 0, 0);
    }
    for (const [i, porter] of team.crew.entries()) {
      men[i](porter.position, porter.visible && !porter.userData.householdStair);
      if (import.meta.env.DEV) porter.userData.task = job.call ? 'Answer the stores bell'
        : run ? (run.out ? 'Issue ' : 'Store ') + run.load : 'Stand by';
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
  const update = (dt: number, t: number, visiting = true) => {
    const round = supplyRound(hourNow(), visiting ? 'indoors' : undefined);
    room.step(dt, round.index, round.time, closedFor(round), t);
  };
  update(0, 0, false);
  return update;
}
