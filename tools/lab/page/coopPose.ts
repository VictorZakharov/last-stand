// The two-player relay test has one visible partner per page. Follow that mirror's own
// sequence numbers through dispatch, receipt, application and the end of the scene draw.
import type { POSE_APART_CHECK } from '../../../src/entities/poseApart';

type Trace = NonNullable<typeof POSE_APART_CHECK.watch>;

/** Observe live pose delivery without waiting on the worker or advancing the game clock. */
export class PoseFrames {
  private current?: { id: number; sent: number; ready?: number; work?: number };
  private laid?: { sent: number; ready: number; work: number };
  private submitted = false;
  private blocked = false;

  /** Start before stepping the game. A pose already out can suppress a new submission. */
  begin(): void {
    this.blocked = !!this.current && this.current.ready === undefined;
    this.submitted = false;
    this.laid = undefined;
  }

  readonly watch: Trace = (_hero, event, id, _state, work) => {
    const now = window.__labClock.realNow();
    if (event === 'sent') {
      if (this.current && this.current.ready === undefined) throw new Error('two poses in flight');
      this.current = { id, sent: now };
      this.submitted = true;
      return;
    }
    const pose = this.current;
    if (!pose || pose.id !== id) return; // one already pending when the trial began
    if (event === 'ready') {
      pose.ready = now;
      pose.work = work;
    } else {
      if (pose.ready === undefined || pose.work === undefined) throw new Error('pose applied before receipt');
      this.laid = { sent: pose.sent, ready: pose.ready, work: pose.work };
      this.current = undefined;
    }
  };

  /** A sample for every draw, including those reusing an earlier pose. */
  draw(end: number, interval: number, busy: boolean) {
    const pose = this.laid;
    return {
      busy, interval, blocked: this.blocked, sent: this.submitted,
      applied: pose && { total: end - pose.sent, ready: end - pose.ready, work: pose.work },
    };
  }
}
