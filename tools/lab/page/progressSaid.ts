// How far a long measure has come, said as it goes: a command's lines come only once it's done, so a `lab tavern
// --canary` stopped by its limit left nothing to tell a slow run from a hung one. Its line goes to the page's console,
// and `node/side.mjs` passes on what begins with `LAB_SAID`, never part of the report (it says the machine's own time).

/** what a line passed on to the terminal begins with (`side.mjs` has the same) */
const LAB_SAID = 'lab: so far';
/** how often it's said (ms) */
const SAID_EVERY = 30000;

/** A measure's progress: `frame()` each frame it steps, which says where it is every `SAID_EVERY`. */
export class ProgressSaid {
  private readonly began = window.__labClock.realNow();
  private saidAt = this.began;
  private frames = 0;

  constructor(private readonly where: () => string) {}

  frame(): void {
    this.frames++;
    const now = window.__labClock.realNow();
    if (now - this.saidAt < SAID_EVERY) return;
    this.saidAt = now;
    console.info(`${LAB_SAID} ${((now - this.began) / 1000).toFixed(0)} s, ${this.frames} frames: ${this.where()}`);
  }
}

/** A measure's parts, each said as it's begun: one stopped by its limit is named by the last. */
export class PartsSaid {
  private readonly began = window.__labClock.realNow();

  begin(part: string): void {
    const seconds = (window.__labClock.realNow() - this.began) / 1000;
    console.info(`${LAB_SAID} ${seconds.toFixed(0)} s: ${part}`);
  }
}
