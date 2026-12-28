// Four sliding counters. The clerk selects a groove, drops a pin between
// the jaws of the counter and pushes it along the rule. A rejected basket
// goes back past zero, into the red. The last gate closure frees the springs.
import { type Node, Vec3 } from '../../engine/api/index.ts';
import { keepApart, mergeRoom } from '../rooms';
import { GOODS, manifest, SENT } from './dayBook';
import { board, framed } from './joinery';
import { drum, pole } from './kit';
import type { CastleMats } from './mats';
import { easeIn, type unloading } from './unload';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const home = -0.101, travel = 0.132, centre = -0.457;
const slot = (i: number) => -0.573 + i * 0.022;

export function receiptRule(frame: Node, stand: Node, mats: CastleMats) {
  const lever = framed(frame, centre, 0.891, home);
  board(stand, 0.27, 0.006, 0.39, -0.454, 0.885, 0.024, mats.lime);
  board(lever, 0.052, 0.024, 0.054, 0, 0, 0, mats.copper);
  pole(lever, V(0, 0.024, 0), V(0, 0.16, 0), 0.014, mats.copper);
  const grip = pole(lever, V(0.069, 0.16, 0), V(-0.069, 0.16, 0), 0.016, mats.beams);
  grip.name = 'receipt slide';
  keepApart(grip);
  for (let k = 0; k <= 12; k++) {
    board(stand, k % 3 ? 0.022 : 0.043, 0.002, 0.003, -0.384, 0.891, home + k * travel / 12, mats.iron);
  }
  board(stand, 0.047, 0.002, 0.028, -0.384, 0.891, home - 0.042, mats.madder);
  const rows = GOODS.map((load, i) => {
    const x = slot(i);
    board(stand, 0.012, 0.002, 0.158, x, 0.891, home + 0.066, mats.darkWood);
    board(stand, 0.012, 0.002, 0.045, x, 0.891, home - 0.0355, mats.madder);
    const counter = framed(frame, x, 0.893, home);
    counter.name = 'counter ' + load;
    board(counter, 0.018, 0.005, 0.022, 0, 0, 0, mats.copper);
    for (const s of [-1, 1]) board(counter, 0.018, 0.008, 0.007, 0, 0.005, 0.0075 * s, mats.copper);
    mergeRoom(counter);
    return counter;
  });
  // A sliding collar on the cross bar lets the pin clear all four counters
  // on the return stroke. Keep the moving pieces outside the static merge.
  board(lever, 0.113, 0.007, 0.012, -0.077, 0.016, 0, mats.iron);
  mergeRoom(lever);
  const collar = framed(lever, 0, 0.0175, 0);
  board(collar, 0.015, 0.012, 0.016, 0, -0.002, 0, mats.copper);
  const pin = drum(collar, 0.004, 0.004, 0.023, 0, 0, 0, mats.iron);
  pin.name = 'counter pin';

  function update(index: number, { action, u, gate }: ReturnType<typeof unloading>) {
    const current = GOODS.indexOf(action.load);
    const latch = easeIn(u, 27.24, 27.75) * easeIn(u, 30.26, 29.55);
    const advance = easeIn(u, 27.8, 29.5);
    const retained = action.load === 'basket' && u > 30 ? gate : 1;
    collar.position.x = slot((current - (current ? easeIn(u, 27.2, 25.45) : 0)) * retained) - centre;
    pin.position.y = 0.0115 - 0.0104 * latch;
    for (let i = 0; i < rows.length; i++) {
      const load = GOODS[i];
      const { rejected, received, kit } = manifest(index, load);
      const stroke = rejected ? -0.042 : kit ? travel : travel * received / SENT[load];
      const progress = i === current ? advance : Number(i < current);
      rows[i].position.z = home + stroke * progress * retained;
      if (i === current) lever.position.z = home + stroke * advance * easeIn(u, 32, 30.4);
    }
  }
  return { grip, update };
}
