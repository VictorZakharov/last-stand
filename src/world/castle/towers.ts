// The ward's round towers: a battered foot under a roll of stone, loops to shoot from, a crown carried out on its corbels
// with capped merlons, and on some a cone of slates over its rafters' feet.
import { Node } from '../../engine/api/index.ts';
import { TAU } from '../../util';
import { boxWithUV } from '../propKit';
import { board, fine, framed } from './joinery';
import type { CastleMats } from './mats';
import { coneSlates, eaveFeet } from './roofing';
import { band, drumStones, loop, MERLON, put, roundCorbels, TEXEL } from './wallwork';

/** A round tower `r` across its shaft's half and `high` to its crown, `roofed` with a cone of slates. In a corner of the
 *  ward, which looks at it from `within` (rad), it has no roll at its foot on that side: it ended in the air by the walls. */
export function tower(parent: Node, r: number, high: number, mats: CastleMats, roofed: boolean, within?: number): void {
  put(parent, drumStones(r + 0.02, r + 0.35, 1.3), mats.wall, 0, 0.65, 0);
  put(parent, drumStones(r, r, high - 1.3), mats.wall, 0, 1.3 + (high - 1.3) / 2, 0);
  band(parent, mats, r, 1.32, 0.11, 0.22, within === undefined ? undefined : [within + 1.05, TAU - 2.1]);
  band(parent, mats, r, high * 0.44 + 1.2);
  // --- its crown, out on its corbels ---
  const out = r + 0.34;
  roundCorbels(parent, mats, r, high + 0.36, 0.3);
  put(parent, drumStones(out, out, 0.74), mats.wall, 0, high + 0.7, 0);
  band(parent, mats, out, high + 0.42, 0.06, 0.14);
  const merlons = Math.round((TAU * (r + 0.2)) / (MERLON.long + MERLON.gap));
  for (let k = 0; k < merlons; k++) {
    const angle = (TAU * k) / merlons;
    const mid = r + 0.13;
    put(parent, boxWithUV(MERLON.long, MERLON.high, 0.4, TEXEL), mats.wall,
      Math.sin(angle) * mid, high + 1.05 + MERLON.high / 2, Math.cos(angle) * mid, angle);
    const cap = framed(parent, Math.sin(angle) * mid, high + 1.05 + MERLON.high, Math.cos(angle) * mid, angle);
    board(cap, MERLON.long + 0.1, 0.1, 0.52, 0, 0, 0, mats.trim, { ease: 0.03, texel: TEXEL });
    if (k % 2) fine(board(cap, 0.09, 0.42, 0.012, 0, -0.6, 0.2, mats.dark, { ease: 0 }));
  }
  if (roofed) roof(parent, r - 0.25, high + 1.05, r * 1.75, mats);
  for (let k = 0; k < 4; k++) loop(framed(parent, 0, 0, 0, (TAU * k) / 4 + Math.PI / 4), mats, 0, high * 0.44 + 1.62, r - 0.008);
}

/** A cone of slates on a drum, its rafters' feet under its eaves, a lantern window each way under them. */
function roof(parent: Node, r: number, y: number, high: number, mats: CastleMats): void {
  put(parent, drumStones(r, r, 1.1), mats.keep, 0, y + 0.55, 0);
  band(parent, mats, r, y + 1.02, 0.07, 0.13);
  const cone = framed(parent, 0, y + 1.1, 0);
  eaveFeet(cone, mats, r + 0.22, 0.05);
  coneSlates(cone, mats, r + 0.42, high, 0, Math.round(r * 10));
  board(cone, 0.03, 0.9, 0.03, 0, high + 0.34, 0, mats.iron, { ease: 0 });
}
