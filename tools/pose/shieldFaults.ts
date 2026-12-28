// What is wrong with his shield as it's drawn: his own weapon through it, and it standing over what he looks at through
// his eyes (from the owner: "lower the shield when idle its taking up too much space", "lower it when raised too,
// little to the side, so you can see stuff", "bug when poking with a shield": the sword ran through it). Numbers alone.
import type { Fault } from './striker.ts';

type Triple = readonly number[];

/** the shield's own round (m), its boards' thickness, and how much nearer its rim than that a weapon may cross it */
const ROUND = 0.33;
const RIM = 0.02;
/** how much of the view it may cover, and how near the middle it may come (1 the view's edge), by how it's held */
const COVERS = { idle: { share: 0.1, off: 0.55 }, raised: { share: 0.24, off: 0.12 } };
/** How the shield is held. */
export type Held = keyof typeof COVERS;
/** the view cut into so many cells across and up to say how much is covered */
const CELLS = 40;

/** His weapon against his shield. */
export class ShieldPassed {
  private through = false;

  /** The weapon from `butt` to `point`, in the shield's own frame (its face +z): said as it first passes through. */
  step(butt: Triple, point: Triple): string | undefined {
    const was = this.through;
    const across = butt[2] - point[2];
    const share = Math.abs(across) < 1e-6 ? -1 : butt[2] / across;
    const off = Math.hypot(butt[0] + (point[0] - butt[0]) * share, butt[1] + (point[1] - butt[1]) * share);
    this.through = share > 0 && share < 1 && off < ROUND - RIM;
    if (!this.through || was) return undefined;
    return `his weapon goes through his shield, ${((ROUND - off) * 100).toFixed(0)} cm in from its rim`;
  }
}

/** His shield in his own view. */
export class ShieldSeen {
  private readonly most: Partial<Record<Held, { at: number; share: number; off: number }>> = {};

  /** Its rim's points in the view (across and up, 1 its edge; the depth past 1 behind him), and how it's held. */
  step(at: number, rim: readonly Triple[], held?: Held): void {
    if (!held || rim.some(([, , depth]) => depth > 1)) return;
    let covered = 0;
    let off = Infinity;
    for (let k = 0; k < CELLS * CELLS; k++) {
      const across = ((k % CELLS) + 0.5) / CELLS * 2 - 1;
      const up = (Math.floor(k / CELLS) + 0.5) / CELLS * 2 - 1;
      if (!inside(across, up, rim)) continue;
      covered++;
      off = Math.min(off, Math.hypot(across, up));
    }
    const share = covered / CELLS ** 2;
    if (share >= (this.most[held]?.share ?? -1)) this.most[held] = { at, share, off };
  }

  /** What it covered at its most, where that is too much. */
  faults(): Fault[] {
    return Object.entries(this.most).flatMap(([held, { at, share, off }]) => {
      const most = COVERS[held as Held];
      const near = off < most.off ? `, ${(off * 100).toFixed(0)}% off its middle` : '';
      if (share <= most.share && !near) return [];
      return [{ at, said: `his shield ${held} covers ${(share * 100).toFixed(0)}% of his view${near}` }];
    });
  }
}

/** Whether a place in the view lies inside the ring of `rim`. */
function inside(across: number, up: number, rim: readonly Triple[]): boolean {
  let within = false;
  for (const [k, [x, y]] of rim.entries()) {
    const [lastX, lastY] = rim[(k || rim.length) - 1];
    if ((y > up) !== (lastY > up) && across < (lastX - x) * (up - y) / (lastY - y) + x) within = !within;
  }
  return within;
}
