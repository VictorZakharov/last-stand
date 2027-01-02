// The double strike precedes the issue. The shutter slides outside the
// lintel, so the bell swings inside the uprights, above the hatch roof.
import { consignment } from '../../core/sounds/consignment';
import { Vec3, type Node } from '../../engine/api/index.ts';
import { G } from '../../state';
import { keepApart, mergeRoom } from '../rooms';
import { RAIL } from './cellarDeliveryPath';
import { DISPATCH } from './dayBook';
import { board, framed } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { vessel } from './wares';

export function storesBell(parent: Node, m: CastleMats) {
  const x = RAIL.from + 0.3, z = RAIL.z, y = RAIL.high + 1.14;
  const frame = framed(parent, x, y, z);
  for (const side of [-1, 1]) board(frame, 0.07, 0.412, 0.068, 0, 0, side * 0.255, m.timber);
  pole(frame, new Vec3(0, 0.36, -0.31), new Vec3(0, 0.36, 0.31), 0.024, m.cast);
  const bell = framed(frame, 0, 0.36, 0);
  bell.name = 'stores bell';
  vessel(bell, [[0.125, -0.235], [0.13, -0.218], [0.11, -0.203], [0.079, -0.098],
    [0.058, -0.06], [0.021, -0.046], [0.021, 0.009], [0, 0.009]], 0, 0, 0, m.gold);
  pole(bell, new Vec3(0, -0.054, 0), new Vec3(0, -0.246, 0), 0.009, m.cast);
  vessel(bell, [[0, -0.276], [0.028, -0.252], [0.013, -0.222], [0, -0.219]], 0, 0, 0, m.cast);
  mergeRoom(bell);
  keepApart(bell);
  let previous = -Infinity, round = -1;
  const signal = { x, y: y + 0.2, z, age: 0 };
  return (index: number, time: number, dt: number) => {
    const age = time - DISPATCH;
    const struck = dt > 0 && index === round && previous < 0 && age >= 0 && age - previous < 0.5;
    previous = age;
    round = index;
    if (struck && G.arena?.room === 'castleCellars' && Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < 10)
      consignment.ready();
    const active = age >= 0 && age < 2.85;
    bell.rotation.z = active ? 0.48 * Math.sin(age * 10.8) * Math.exp(-1.85 * age) : 0;
    signal.age = age;
    return active ? signal : undefined;
  };
}
