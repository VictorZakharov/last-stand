// Who in the village hears a hero's state report (`pl`), as a full room's traffic needs (#1521's review, #1659): every
// report to a partner he is one of the `NEAREST` heroes to, one in `FAR_EVERY` to the others, none to those away
// fighting, whose games drop it. To everyone, eight games each heard seven at 20 a second: 1,120 reports a second a
// room. To everyone within `NEAR_M`, as it was then, a village of 56 still sent 62,080.

/** a village partner away from this hero (in another place, past `NEAR_M`, or with nearer heroes to watch) hears every
 *  this many of his reports */
export const FAR_EVERY = 4;
/** how near a village partner stands to hear every report (m): past it he sees this hero small, if at all */
export const NEAR_M = 60;
/** how many heroes nearest him a partner hears every report of: all of them, in a room of eight */
export const NEAREST = 7;

/** A partner as a village report's choice reads him. */
export interface Listener {
  id: string;
  /** in a portal group's fight */
  fighting: boolean;
  /** in another place than this hero's (`Player.away`), or not yet made (null: no copy of him yet) */
  away: boolean | null;
  /** where he stands, x and z */
  x: number;
  z: number;
}

/** The partners who hear report number `turn` from a hero at `x`, `z`. */
export function hearersOf(turn: number, x: number, z: number, partners: readonly Listener[]): Listener[] {
  const everyone = turn % FAR_EVERY === 0;
  const here = partners.filter((partner) => !partner.fighting && partner.away === false);
  return partners.filter((partner) => {
    if (partner.fighting) return false;
    if (everyone || partner.away === null) return true;
    if (partner.away) return false;
    const apart = Math.hypot(partner.x - x, partner.z - z);
    return apart <= NEAR_M && nearerTo(partner, apart, here) < NEAREST;
  });
}

/** How many of the heroes `here` stand nearer `partner` than `apart` (m), none counted past `NEAREST`. */
function nearerTo(partner: Listener, apart: number, here: readonly Listener[]): number {
  if (here.length <= NEAREST) return 0;
  let nearer = 0;
  for (const other of here) {
    if (other === partner) continue;
    if (Math.hypot(other.x - partner.x, other.z - partner.z) < apart && ++nearer >= NEAREST) break;
  }
  return nearer;
}
