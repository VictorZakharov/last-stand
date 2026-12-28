// A room's opening marked on the browser's timeline as it goes (#1506): its build begun (the door's hold), its worker
// answered, its pictures made, unpacked, finished, its folk seated, handed over, compiled and shown. The marks are
// the browser's own (`performance.mark`), kept in production builds too, so a walk in the real game reads them
// (`tools/stalls/walks/house.js`): the lab's boot readies what a player's first visit doesn't (the GPU's programs,
// the fonts), and its door's 1.2 s read 4.7 s on a first visit in Chrome.

/** the marks' names begin so */
export const ROOM_MARK = 'room ';

/** A room can report real milestones while its builder advances, including during the door hold.
 *  Only the opening bar reads these. A new build starts its own count from zero. */
export const roomBuildShare = new Map<string, number>();

/** The lab pairs the last courtyard update with the following frame gap.
 *  Company and other life together cover the people, birds, horses and drills. */
export const wardWork = { screens: 0, camera: 0, scenery: 0, company: 0, otherLife: 0, planting: 0, detail: 0 };

/** Room `id`'s opening marked as having reached `what` now. */
export function markRoom(id: string, what: string): void {
  if (typeof performance === 'undefined' || !performance.mark) return;
  performance.mark(`${ROOM_MARK}${id}: ${what}`);
}
