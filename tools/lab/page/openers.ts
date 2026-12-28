// The first tap of a chain goes with his body. Through his eyes he faces the foe as he steps, and cuts the way he
// steps: to his right from the left, to his left (or standing) from the right. Over the shoulder he runs facing the
// way he goes and turns in to the foe, so the cut goes with that turn: running to his right, he comes round to his
// left.
import type { Player } from '../../../src/entities/player';
import { cutKind } from '../../../src/combat/cleaveMotion';
import { CUT } from '../../../src/combat/chainLinks';

interface Opener { at: number; key: string | undefined; cut: number }

/** a tap every so often, far enough apart that none links to the last (60ths of a second) */
const TAPS: Opener[] = [
  { at: 92, key: 'd', cut: CUT.sweep },
  { at: 162, key: 'a', cut: CUT.open },
  { at: 230, key: undefined, cut: CUT.open },
];
/** he is already stepping as he taps, and steps on into the cut */
const STEPS = { before: 8, after: 6 };
const HELD = 4;
/** a tap before them has a sheathed sword out: its cut isn't one of them */
const DRAWS = 9;

/** Which side each chain's first cut came from, against the way he stepped. */
export class Openers {
  private readonly cuts: number[] = [];
  private cast: unknown;

  constructor(private readonly hero: Player, private readonly eyes: boolean) {}

  /** The keys and the button at `t`. */
  input(t: number): { keys: string[]; press: boolean } {
    const stepping = TAPS.find(({ at }) => t >= at - STEPS.before && t < at + STEPS.after);
    return { keys: stepping?.key ? [stepping.key] : [], press:
      [DRAWS, ...TAPS.map(({ at }) => at)].some((at) => t >= at && t < at + HELD) };
  }

  read(t: number): void {
    const { casting } = this.hero;
    if (t >= TAPS[0].at && casting?.motion && casting !== this.cast) this.cuts.push(cutKind(casting.motion));
    this.cast = casting;
  }

  problems(): string[] {
    if (this.cuts.length !== TAPS.length) return [`${this.cuts.length} cuts from ${TAPS.length} taps`];
    const asked = ({ key, cut }: Opener) => (key && !this.eyes ? CUT.open + CUT.sweep - cut : cut);
    return TAPS.filter((tap, i) => this.cuts[i] !== asked(tap))
      .map((tap) => `the tap ${tap.key ? `stepping (${tap.key})` : 'standing'} asked for cut ${asked(tap)}, another `
        + `went`);
  }
}
