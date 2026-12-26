// The cuts of the Warrior's chain by number: the three that link, then the strikes that open or are held ready; the same
// again for a weapon held in both hands, whose arms go their own way under the same body.

/** down across, back, overhead; the thrust, the backhand as an opener, the blow up from underneath */
export const CUT = { open: 0, back: 1, drive: 2, poke: 3, sweep: 4, under: 5 } as const;
/** the great weapons' cuts come after the one-handed ones */
const KINDS = 6;
export const kindOf = (link: number): number => link % KINDS;
export const greatCut = (kind: number): number => kind + KINDS;
export const isGreat = (link: number): boolean => link >= KINDS;
