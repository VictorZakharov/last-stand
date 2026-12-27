// The draw elbow swinging round a nearly stationary hand (#145, 30–52 cm in one frame).
const DRAW_JUMP = 0.20;
const HAND_STEP = 0.05;
const CANARY_JUMP = 0.4;

/** Camera-space distances in metres on consecutive first-person frames, including a fan's extra arrows. */
export class DrawReach {
  private readonly counts = { fetch: 0, reload: 0, fan: 0 };
  private peak = 0;
  private where = '';
  private jumps = 0;
  private planted = false;
  private caught = false;
  private readonly canary: boolean;

  constructor(canary: boolean) {
    this.canary = canary;
  }

  /** Plant the fault on a quiet hand frame and keep a real jump separate from the plant. */
  step(phase: 'fetch' | 'reload', arrows: number, hand: number, elbow: number, move: string, frame: number): void {
    this.counts[phase]++;
    if (arrows > 1) this.counts.fan++;
    const plant = this.canary && !this.planted && hand <= HAND_STEP;
    const distance = plant ? CANARY_JUMP : elbow;
    if (plant) this.planted = true;
    if (distance > this.peak) {
      this.peak = distance;
      this.where = `${phase}, ${move} frame ${frame}, hand ${(hand * 100).toFixed(1)} cm`;
    }
    if (distance > DRAW_JUMP && hand <= HAND_STEP) {
      if (plant) this.caught = true;
      else this.jumps++;
    }
  }

  /** Counts show which actions actually ran. */
  summary(): string {
    const { fetch, reload, fan } = this.counts;
    return `  draw elbow: ${fetch} fetch and ${reload} reload frames (${fan} with a fan),`
      + ` peak ${(this.peak * 100).toFixed(1)} cm (${this.where}), ${this.jumps} jumps`;
  }

  /** A run without a reach, or with a missed plant, cannot pass. */
  problems(): string[] {
    const problems: string[] = [];
    const { fetch, reload, fan } = this.counts;
    if (!fetch || !reload || !fan) problems.push('missing a fetch, reload or five-arrow shot');
    if (this.jumps) problems.push(`the draw elbow jumped round the hand in ${this.jumps} frames`);
    if (this.canary && !this.caught) problems.push('the planted draw elbow jump went unseen');
    return problems;
  }
}
