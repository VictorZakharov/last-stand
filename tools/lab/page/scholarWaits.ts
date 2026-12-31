// A hero stood where Brother Hollis would shelve a book: he waits before the case till there's room, looking at the
// hero,
// and never slides to the shelf nor reaches for it from where he was stopped (`lab scholar`, its restock round).
import type { Scholar } from '../../../src/entities/models/scholar';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';

/** how long the hero stands there once he has come up to him (frames), and how near him that is (m) */
const STANDS = 240;
const COME_UP = 1.6;
/** how still he keeps as he waits (m a frame) */
const STILL = 0.0005;
/** how much of the hero's stand he must wait through at least (frames: he takes a moment to stop) */
const WAITS_LEAST = 150;

/** The hero stood in a book's place at its case as he brings one back to it. */
export class HeroAtShelf {
  /** where he stood to take the book he kept (world) */
  private stood: Vec3 | null = null;
  private was = new Vec3();
  private together = 0;
  private waited = 0;
  private there = false;

  constructor(private readonly s: Scholar, private readonly away: Vec3) {}

  /** A frame of the round he keeps a book in: where he took it. */
  note(doing: string): void {
    if (doing === 'taking a book from the shelf') this.stood = this.s.root.getWorldPosition(new Vec3());
  }

  /** A frame of the round he shelves it in. */
  frame(doing: string): void {
    const at = this.s.root.getWorldPosition(new Vec3());
    const moved = at.distanceTo(this.was);
    this.was = at;
    if (doing !== 'carrying a book to its shelf' || !this.stood || this.together > STANDS) return;
    if (!this.there) G.player.place(this.stood, Math.PI);
    this.there = true;
    if (at.distanceTo(this.stood) > COME_UP) return;
    this.together++;
    if (moved < STILL) this.waited++;
    if (this.together > STANDS) G.player.place(this.away, Math.PI);
  }

  /** What he did, in a line. */
  line(): string {
    return `a hero stood where he shelves his book for ${this.together} frames: he waited ${this.waited} of them`;
  }

  /** What was wrong with it. */
  problems(): string[] {
    if (this.together <= STANDS) return [
      'rounds (restock): no hero stood where he shelves his book (nothing measured)'];
    if (this.waited < WAITS_LEAST) return [`rounds (restock): he waited ${
      this.waited} frames for the hero stood at his shelf (at least ${WAITS_LEAST})`];
    return [];
  }
}
