// Make the two pages pay for a real wave of copies, without random AI or a trace of every bone.
import { threadMark } from './callbacks';
import { frameForCpu, mark, watchTurnCpu } from './turnCpu';
import { perfClock } from '../../../src/core/perfClock';
import { G } from '../../../src/state';
import { hitEnemy } from '../../../src/combat/damage';
import { snapshotTiming } from '../../../src/net/sync';

/** Matched counts for ordinary, busy and dense waves. */
export const crowdSizes = [72, 500, 1000] as const;

/** One timing window from input sampling through the frame's return to the lab. */
export class CrowdFrame {
  private start = 0;
  private hits = 0;
  private readonly timer = { now: window.__labClock.realNow, work: 0, applied: 0, count: 0, pending: 0 };

  private readonly previousClock = perfClock.now;
  private readonly restore?: () => void;
  private label?: string;

  constructor(threads = false) {
    // The simulated clock stands still during a step. Scene preparation must still stop at its real budget.
    perfClock.now = this.timer.now;
    if (threads) this.restore = watchTurnCpu(true);
  }

  /** Hit a rotating subset so each snapshot has both acknowledged and outstanding damage. */
  begin(guest: boolean, frame: number): void {
    const timer = this.timer;
    this.hits = 0;
    if (this.restore) {
      this.label = String(frame);
      threadMark(this.label, 'start');
      frameForCpu(this.label);
      snapshotTiming.host = mark;
    }
    this.start = timer.now();
    if (!guest) return;
    snapshotTiming.watch = timer;
    if (frame % 3) return;
    const foes = G.enemies, skill = G.player.cls.skills[0];
    for (let i = 0; i < 12 && foes.length; i++) {
      const foe = foes[(frame * 5 + i) % foes.length];
      if (foe.net && foe.alive && !foe.invulnerable &&
          hitEnemy(foe, 4, { by: G.player, skill, unnumbered: true }) > 0) this.hits++;
    }
  }

  /** Retain counters alone. Sampling all the foes here adds its own large allocation every frame. */
  end() {
    const { now, work, applied, count, pending } = this.timer;
    const elapsed = now() - this.start;
    if (this.label !== undefined) {
      snapshotTiming.host = undefined;
      frameForCpu();
      threadMark(this.label, 'end');
      this.label = undefined;
    }
    this.timer.work = this.timer.applied = this.timer.count = this.timer.pending = 0;
    // The friendly-fire stand-in is a player, never a row in the sender's snapshot.
    let size = 0;
    for (const foe of G.enemies) if (!foe.standIn && foe.alive) size++;
    return { elapsed, work, applied, count, pending, hits: this.hits, size };
  }

  /** End timing before a different scenario or the return to the lobby. */
  stop(): void {
    snapshotTiming.watch = undefined;
    snapshotTiming.host = undefined;
    perfClock.now = this.previousClock;
    this.restore?.();
  }
}
