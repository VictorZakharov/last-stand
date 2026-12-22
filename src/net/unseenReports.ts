// How often a hero drawn on no screen says where he is (a mob player's own hero in a Versus run, one who banked): once
// a second, and at once when anything the others read of him changes. Told 20 times a second as every hero was, the
// mob players of a room of 64 sent it 80,640 reports a second that nobody looked at.

/** how long an unseen hero says nothing while nothing about him changes (ms): well inside the 3 s after which the
 *  others take a silent player as away (net/afk.ts) */
export const UNSEEN_MS = 1000;
/** what an unseen hero's report says that nobody reads: when, where he stands and looks, his energy and his life */
const UNREAD = new Set(['t', 'x', 'z', 'vx', 'vz', 'f', 'ax', 'az', 'e', 'l']);

export class UnseenReports {
  private said = '';
  private at = -Infinity;

  /** Whether `state`, due now at `now` (ms), goes out. */
  due(state: object, now: number): boolean {
    const says = JSON.stringify(Object.entries(state).filter(([field]) => !UNREAD.has(field)));
    if (says === this.said && now - this.at < UNSEEN_MS) return false;
    this.said = says;
    this.at = now;
    return true;
  }

  /** Seen again: the next report unseen goes out at once. */
  reset(): void {
    this.said = '';
    this.at = -Infinity;
  }
}
