// What the engine is told of a pipeline still compiled aside (pipelinesAside.ts), so it lays no depth ahead of a
// shading that isn't there yet. The engine draws a solid thing twice, its depth first and then its shading where that
// depth is its own. The depth's pipeline is small and made in a moment, the shading's is the lit shader whole: with
// the shading left out alone, the depth hid what stood behind the thing and nothing was drawn there, a hole (the
// village's road lies a finger over the grass, and came out black in a picture). The engine asks as each shading
// pipeline is made (`ask`) and holds that thing's depth back too until it's told the pipeline is made (`tell`, as each
// frame begins: never from inside a call of the engine's own).
// Pure, no imports: Node runs its unit test (tools/lab/test/shadingWaits.test.mjs).

/** What the engine is told by (Bulwark's `pipeline_made`). */
export interface Told { pipeline_made(number: number): void }

/** Whether a pipeline handed over as a stand-in is made by now. */
type Made = () => boolean;

/** The pipelines the engine was told wait, till each is made. */
export class ShadingWaits {
  /** A harness's: the engine told that nothing waits, as before it asked (`lab shownwhole`'s canary). */
  untold = false;
  /** the pipeline handed over last: none where it was made at once */
  private last: Made | null = null;
  private readonly waiting = new Map<number, Made>();
  private asked = 0;

  /** A pipeline handed to the engine: `made` says whether it's ready, none where it is already. */
  hand(made: Made | null): void {
    this.last = made;
  }

  /** The engine's question: a number for the pipeline handed over last while it's still compiling, 0 where it's made. */
  ask(): number {
    if (!this.last || this.untold || this.last()) return 0;
    this.waiting.set(++this.asked, this.last);
    return this.asked;
  }

  /** `engine` told of each pipeline made since: what waited for it is drawn from this frame on. */
  tell(engine: Told): void {
    for (const [number, made] of this.waiting) {
      if (!made()) continue;
      this.waiting.delete(number);
      engine.pipeline_made(number);
    }
  }

  /** how many the engine still waits for */
  get left(): number { return this.waiting.size; }
}

/** The engine's. */
export const SHADING_WAITS = new ShadingWaits();
