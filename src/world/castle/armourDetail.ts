// The guard and the contents of the watch rack. The woodwork and its
// footprint are part of hallDecor and remain when every hook is empty.
import { Node, Vec3 } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { keepApart, mergeRoom } from '../rooms';
import { ARMOUR_POST, armourWatch, rackAt } from './armourExchange';
import { bracers } from './armouryFreight';
import { cuffsSlot, ISSUE_RACK, shieldSlot, swordSlot } from './armouryRack';
import { supplyRound } from './bayQueue';
import type { Seating } from './company';
import { armouryLoad, RECEIPT, ROUND, RUNS } from './dayBook';
import { folkSteps } from './folk';
import { board, framed, stud } from './joinery';
import { block, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { porterContact } from './porterContact';
import { equipmentAt, EXCHANGE } from './quartermaster';
import { shield, sword } from './wares';

const { returned, issued, repaired } = EXCHANGE;
const { x, z, reach, grip } = ISSUE_RACK;

/** The canvas dust covers roll onto two separate spindles. Upper stores
 * can be restocked without hiding the guard's hands at the blade rail. */
function cover(group: Node, m: CastleMats, top: number, drop: number) {
  const axle = framed(group, x, top, z + 0.415);
  pole(axle, new Vec3(-1.104, 0, 0), new Vec3(1.104, 0, 0), 0.035, m.blue, 14);
  for (const side of [-1, 1]) {
    board(axle, 0.04, 0.092, 0.15, side * 1.077, -0.046, -0.041, m.cast);
    stud(axle, side * 1.077, 0, 0.035, 0.019, m.gold);
  }
  mergeRoom(axle);
  const cloth = framed(group, x, top, z + 0.446);
  block(cloth, 2.106, 1, 0.007, 0, -1, 0, m.blue);
  for (const side of [-1, 1]) block(cloth, 0.013, 1, 0.004, side * 0.985, -1, 0.005, m.straw);
  mergeRoom(cloth);
  const rail = framed(group, x, top, z + 0.446);
  board(rail, 2.11, 0.034, 0.026, 0, -0.017, 0, m.timber, { ease: 0.005 });
  for (const side of [-1, 1]) stud(rail, side * 0.985, 0, 0.013, 0.011, m.gold);
  mergeRoom(rail);
  let previous = -1;
  return (seconds: number) => {
    const closed = smooth(clamp((2.3 - Math.abs(seconds)) / 1.6, 0, 1));
    if (closed === previous) return;
    previous = closed;
    cloth.scale.y = 0.032 + closed * drop;
    rail.position.y = top - cloth.scale.y;
  };
}

function bladeAt(parent: Node, m: CastleMats, slot: number, name: string, dark = false) {
  const blade = framed(parent, x + swordSlot(slot), grip, z + reach);
  blade.name = name;
  // The front and reverse sides of the blade are alike. Turn it as the
  // guard sees it so docking needs no last-frame half turn.
  blade.rotation.y = Math.PI;
  sword(blade, dark ? Object.assign(Object.create(m), { gold: m.copper }) : m, 0, -0.284, 0);
  mergeRoom(blade);
  return blade;
}

export function* armourDetail(yard: Yard): Seating<(dt: number, t: number, hour: number) => void> {
  const { mats: m } = yard;
  const group = new Node();
  group.name = 'armoury detail';
  keepApart(group);
  yard.group.add(group);
  const upper = cover(group, m, 2.512, 0.944);
  const lower = cover(group, m, 1.542, 1.41);
  const bucklers: Node[] = [], pairs: Node[] = [], reserve: Node[] = [];
  for (let i = 0; i < 3; i++) {
    const buckler = framed(group, x + shieldSlot(i), 1.97, z + 0.184);
    buckler.name = 'watch shield ' + i;
    shield(buckler, m, 0, 0, 0, 0.249, (['quarters', 'star', 'bars'] as const)[i]);
    mergeRoom(buckler);
    bucklers.push(buckler);
    const pair = framed(group, x + cuffsSlot(i), 1.576, z + 0.197);
    pair.name = 'watch bracers ' + i;
    bracers(pair, m);
    mergeRoom(pair);
    pairs.push(pair);
    yield;
  }
  for (let i = 0; i < 5; i++) {
    reserve.push(bladeAt(group, m, i, 'reserve blade ' + i));
    yield;
  }
  const pair = [bladeAt(group, m, 6, 'watch blade A', true), bladeAt(group, m, 5, 'watch blade B')];
  yield;
  const body = yield* folkSteps('guard', undefined, 5);
  body.root.name = 'armoury guard';
  const footprint = { ...ARMOUR_POST, r: 0.3, h: 1.8, aloft: false, moves: true };
  yard.obstacles.push(footprint);
  group.add(body.root);
  const contact = porterContact(group, [{ root: body.root, ankles: [body.j.ankleL, body.j.ankleR] }], false);
  group.getObjectByName('porter sole contact')!.name = 'armoury sole contact';
  const animate = armourWatch(body);
  const onHook = (blade: Node, slot: number) => {
    blade.position.set(x + swordSlot(slot), grip, z + reach);
    blade.rotation.set(0, Math.PI, 0);
  };
  let last = -Infinity;
  return (dt, t, hour) => {
    const round = supplyRound(hour);
    const index = round.open ? round.index : RUNS - 1;
    const seconds = round.open ? round.time : ROUND;
    const first = pair[index % 2], next = pair[1 - index % 2];
    // Follow the host's clock even if this floor was opened during the
    // inspection. The same two blades change roles at the next bell.
    const stamp = index * ROUND + Math.floor(seconds);
    if (last !== stamp) {
      last = stamp;
      const count = rackAt(index, seconds);
      for (let i = 0; i < reserve.length; i++) reserve[i].visible = i < count.reserve;
      for (let i = 0; i < pairs.length; i++) {
        pairs[i].visible = i < count.cuffs;
        bucklers[i].visible = i < count.shields;
      }
    }
    const kit = armouryLoad(index);
    const shift = equipmentAt(index, returned).Shield.repair > 0;
    const shipment = Math.abs(seconds - RECEIPT.chest.store);
    const maintenance = Math.abs(seconds - repaired);
    upper(Math.min(kit && kit !== 'Swords' ? shipment : Infinity,
      shift ? Math.min(Math.abs(seconds - issued), maintenance) : Infinity));
    lower(kit === 'Swords' ? Math.min(shipment, maintenance) : maintenance);
    if (seconds >= returned) onHook(first, seconds < repaired ? 6 : 5);
    if (seconds < issued) onHook(next, 5);
    animate(dt, t, seconds, returned, issued, seconds < returned ? first : seconds >= issued ? next : undefined);
    footprint.x = body.root.position.x;
    footprint.z = body.root.position.z;
    contact();
  };
}
