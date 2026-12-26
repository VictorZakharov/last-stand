// Which making of the scene's pipelines the scene is drawn with (Bulwark's `set_lit_mode`): by the plain levels' own
// lit shaders or the whole ones, and straight onto the screen or into a frame of light the grade maps after;
// switched without a draw left out. The engine makes every pipeline it has met again for the other making as it's
// switched, each compiled aside with its draws left out until it's ready: a level change from Medium to Low made 72
// at once, which a phone takes seconds over, the village's ground and walls missing meanwhile. Under the loading
// screens the switch is made at once (they wait for what it makes); in play the other making's pipelines are first
// made aside, the engine switched there and straight back in one go, the scene drawn on by the making in use until
// each is ready, and only then switched for good. Switching to a making already made makes none.
import { PIPELINES, pipelinesOf } from './pipelinesAside';
import type { Core } from './core';

/** A making of the scene's pipelines: `plain`, by the lit shaders made for the plain levels alone; `direct`, drawn
 *  straight onto the screen, each pixel tone mapped as it's shaded (the barest level's: no frame of light, no grade). */
export interface Making { plain: boolean; direct: boolean }

export const sameMaking = (one: Making, other: Making): boolean => one.plain === other.plain && one.direct === other.direct;
const keyOf = (making: Making): string => `${making.plain ? 'plain' : 'whole'} ${making.direct ? 'direct' : 'graded'}`;

export class PlainSet {
  /** the making the scene is drawn with */
  private drawn: Making = { plain: false, direct: false };
  /** the making wanted while the other is drawn, and whether its pipelines are all made */
  private pending: { want: Making; ready: () => boolean } | null = null;

  constructor(private readonly core: Core) {}

  /** the makings a frame was told while it was the one drawn: their pipelines are made, a switch to one makes none */
  private readonly drawnOnce = new Set<string>();

  /** The making the scene is drawn with now. */
  get now(): Making { return { ...this.drawn }; }

  /** Whether `making` has drawn a frame in this visit: its pipelines are made, and switching to it compiles none. */
  wasDrawn(making: Making): boolean { return this.drawnOnce.has(keyOf(making)); }

  /** whether a switch waits on its pipelines: the frames are still the making's before (Auto judges none of them) */
  get switching(): boolean { return this.pending !== null; }

  /** Record `want` as the active making after an atomic `set_quality_and_mode` switch (`levels.ts`). */
  sync(want: Making): void {
    this.drawn = { ...want };
    this.pending = null;
    this.drawnOnce.add(keyOf(want));
  }

  /** The making the frame asks for, switched to as soon as it draws whole. */
  tell(want: Making, samples = 4): void {
    if (sameMaking(want, this.drawn)) {
      this.pending = null;
      this.drawnOnce.add(keyOf(want));
      return;
    }
    // Only the boot's sceneReady can wait for a switch made at once. Auto can already be previewing
    // Medium in the visible hall before the logo leaves and waitLeft becomes infinite (TM2G-6JPJ).
    if (PIPELINES.booting) return this.switchTo(want);
    if (!this.pending || !sameMaking(this.pending.want, want)) {
      this.pending = { want, ready: this.makeAside(want, samples) };
    }
    if (this.pending.ready()) this.switchTo(want);
  }

  /** The making told ahead of the frame that would say so, as the samples are (`rustPlain`): a boot at a plain level
   *  makes the plain one's pipelines alone. Under the loading screens alone: in play the frame's own `tell` makes
   *  them aside first. Switched at once in play, every draw of the making was left out until its pipeline compiled:
   *  Auto stepping Low to Medium drew the village grey for seconds (ZSW4-FVNM). */
  ahead(want: Making): void {
    if (PIPELINES.booting && !sameMaking(want, this.drawn)) this.switchTo(want);
  }

  /** Pre-warm `want`'s pipelines aside without mutating the active lit mode or wiping `spare_pipelines`. */
  private makeAside(want: Making, samples: number): () => boolean {
    const engine = this.core.engine;
    return pipelinesOf(() => {
      engine.warm_quality_pipelines(samples, want.plain, want.direct, false);
    });
  }

  private switchTo(want: Making): void {
    this.core.engine.set_lit_mode(want.plain, want.direct, false);
    this.drawn = { ...want };
    this.pending = null;
  }
}
