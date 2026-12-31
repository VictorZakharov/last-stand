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
  private last?: [string, unknown][];

  /** Most 20 Hz reports change only fields nobody reads. Compare the previous wire order directly.
   * A nested value can change in place, so always compare its serialized contents. */
  private unchanged(state: Record<string, unknown>): boolean {
    if (!this.last) return false;
    let i = 0;
    for (const key in state) {
      if (UNREAD.has(key) || !Object.hasOwn(state, key)) continue;
      const pair = this.last[i++];
      if (!pair || pair[0] !== key || pair[1] !== state[key]) return false;
    }
    return i === this.last.length;
  }
  private at = -Infinity;

  /** Whether `state`, due now at `now` (ms), goes out. */
  due(state: object, now: number): boolean {
    if (!this.said || !this.unchanged(state as Record<string, unknown>)) {
      const fields = Object.entries(state).filter(([key]) => !UNREAD.has(key));
      const says = JSON.stringify(fields);
      this.last = fields.some(([, v]) => v !== null && typeof v === 'object') ? undefined : fields;
      const changed = this.said !== says;
      this.said = says;
      if (!changed && now - this.at < UNSEEN_MS) return false;
    } else if (now - this.at < UNSEEN_MS) return false;
    this.at = now;
    return true;
  }

  /** Seen again: the next report unseen goes out at once. */
  reset(): void {
    this.said = '';
    this.last = undefined;
    this.at = -Infinity;
  }
}
