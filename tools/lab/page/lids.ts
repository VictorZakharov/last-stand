// A villager's blinks through a scripted scene: how many, how long shut, and the longest he stares between two.

/** a lid this far down is shut, and under the second it's open again (a
 * share of the way). Lids lowered over eyes on his
 *  page stand up to 0.8 down (`lids` in person/worn.ts): counted as shut, a look down read as a blink of 1.9 s */
const SHUT = { over: 0.9, under: 0.82 };
/** what a man on screen does: how long he may stare, and how long a blink may last (s) */
const MOST = { stare: 9, shut: 0.4 };

/** Eyelid readings collected during a scripted scene. */
export class Lids {
  private readonly blinks: { from: number; to: number }[] = [];
  private shut = false;
  private last = 0;

  /** `down`: how far his lids are down as he's drawn, 1 shut */
  constructor(private readonly down: () => number) {}

  /** whether he's in a blink now */
  get blinking(): boolean { return this.shut; }

  /** This frame of him, `at` seconds into the scene. */
  read(at: number): void {
    const down = this.down();
    if (!this.shut && down > SHUT.over) {
      this.shut = true;
      this.blinks.push({ from: at, to: at });
    } else if (this.shut && down < SHUT.under) this.shut = false;
    if (this.shut) this.blinks.at(-1)!.to = at;
    this.last = at;
  }

  tell(scene: string, lines: string[], problems: string[]): void {
    const { blinks } = this;
    const longest = Math.max(0, ...blinks.map(({ from, to }) => to - from));
    const opened = [0, ...blinks.map(({ to }) => to)], shut = [...blinks.map(({ from }) => from), this.last];
    const stare = Math.max(...opened.map((from, i) => shut[i] - from));
    const line = `${scene}: he blinks ${blinks.length} times in ${this.last.toFixed(1)} s, his lids shut for `
      + `${longest.toFixed(2)} s at most, staring for ${stare.toFixed(1)} s at most`;
    lines.push(line);
    if (stare > MOST.stare || longest > MOST.shut) problems.push(line);
  }
}
