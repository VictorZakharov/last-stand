// Make the two pages pay for a real wave of copies, without random AI or a trace of every bone.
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

  /** Hit a rotating subset so each snapshot has both acknowledged and outstanding damage. */
  begin(guest: boolean, frame: number): void {
    const timer = this.timer;
    this.hits = 0;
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
    this.timer.work = this.timer.applied = this.timer.count = this.timer.pending = 0;
    // The friendly-fire stand-in is a player, never a row in the sender's snapshot.
    let size = 0;
    for (const foe of G.enemies) if (!foe.standIn && foe.alive) size++;
    return { elapsed, work, applied, count, pending, hits: this.hits, size };
  }

  /** End timing before a different scenario or the return to the lobby. */
  stop(): void {
    snapshotTiming.watch = undefined;
  }
}
