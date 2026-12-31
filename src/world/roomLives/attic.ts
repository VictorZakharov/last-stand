// What the Hall's attic does as it runs: its shutters and lights handed to its quest (world/atticMoves.ts), the dust
// turning in the window's light, that light the sun's or the moon's by the village's hour, and the camera kept under
// its roof.
import { HOUSE } from '../../data/houses/attic';
import { G } from '../../state';
import { adoptAttic } from '../atticMoves';
import { roofOver } from '../atticRoof';
import type { RoomLife } from '../roomFinish';
import type { Built } from '../rooms';

/** the camera's highest: under the collars, and so far under the slopes, their rafters and its near plane cleared (m).
 *  Held by a wall that drew it in, as the lofts' is, it stood in his hair by the hatch; let up there, the boards and
 *  rafters cut the head off whoever stood past him */
const HIGHEST = 2.02, UNDER_SLOPE = 0.36;

export const life = ((made: Built<undefined>) => {
  const { g, obstacles, updaters } = made.b, moves = adoptAttic(g, obstacles), [half] = HOUSE.half;
  updaters.push((_dt, t) => {
    moves.night(G.arena?.village?.night ?? 0);
    moves.update(t);
  });
  return { under: (x: number) => Math.min(HIGHEST, roofOver(Math.min(half, Math.abs(x - g.position.x))) - UNDER_SLOPE) };
}) satisfies RoomLife;
