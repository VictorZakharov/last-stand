// The warrior's tapped chain by the game's own clock, with no game: each cut's length, blow and way as his class's data
// and `skills/cleave.ts` have them, and its weapon checked in the foe ahead as `combat/bite.ts` says.
import { CATCHES, CAUGHT, CROWNED, biteOf, bitten, checkedBeat, dragOf, heldFor,
  type CutClock } from '../../src/combat/bite.ts';
import {
  chainLink, chooseMove, cleaveBeat, finishOf, type CleaveBeat, type CleaveMove, type Style,
} from '../../src/combat/cleaveMotion.ts';
import { SwordStroke, swordPreparation } from '../../src/combat/swordStroke.ts';
import { CLASSES } from '../../src/data/classes/index.ts';
import { curve, type Keys } from '../../src/entities/models/motion.ts';
import { forStyle } from '../../src/loot/loadoutFit.ts';
import type { ActionState, Gear, SkillDef } from '../../src/types.ts';

/** how far off the foe a cut is measured from (m) */
const GAP = 1.26;
/** how much an ordinary foe resists a blow */
const RESISTS = 0.72;
/** the chain's cuts in turn: down across, back, overhead (`CLEAVE`'s forms) */
const FORMS = [0, 1, 2];

interface Cut { form: number; move: CleaveMove; clock: CutClock; run: number; stroke: SwordStroke; chop: boolean }

/** What he does at a moment of the chain: the action his model is handed, which cut it is and how far on. */
export interface ChainStep { action: ActionState; cut: number; beat: number }

/** A chain of so many taps in rhythm, each cut linked to the last. */
export class Chainer {
  private readonly cuts: Cut[] = [];

  constructor(private readonly gear: Gear, style: Style, taps: number, private readonly meets = true, drawn = false,
    private readonly recovery = 0, private readonly pace?: Keys) {
    if (pace && (pace[0]?.[0] !== 0 || pace[0][1] !== 0 || pace.at(-1)?.[1] !== taps * 2 ||
      pace.some(([s, b], i) => !Number.isFinite(s + b) || i > 0 && (s <= pace[i - 1][0] || b <= pace[i - 1][1])))) {
      throw Error('Chain pace must rise from [0, 0] to two beats per tap');
    }
    const def = cleaveOf(gear);
    let last: CleaveMove | undefined;
    for (let k = 0; k < taps; k++) {
      const fromSheath = drawn && k === 0;
      const form = FORMS[(drawn ? Math.max(0, k - 1) : k) % FORMS.length];
      const { time, fireAt } = def.combo!.cuts[form];
      const move = chooseMove(style, form, 0, 0, false, last && finishOf(last));
      if (fromSheath) Object.assign(move, { fromDraw: true, side: -1 });
      const wind = def.castTime * time * fireAt, out = def.castTime * time - wind;
      // (the first of them leaves his guard, a longer way than from the last cut's end)
      const run = last || fromSheath || gear.twoHanded ? 0 : swordPreparation(wind);
      const dur = wind + out + run;
      const stroke = new SwordStroke(wind, out, GAP);
      const clock = { t: 0, dur, fireAt: wind + run };
      this.cuts.push({ form, move, clock, run, stroke, chop: move.cut === 'overhead' });
      last = move;
    }
  }

  /** How long the whole chain takes (s). */
  get length(): number {
    if (this.pace) return this.pace.at(-1)![0];
    return this.cuts.reduce((sum, { clock }) => sum + clock.dur, this.recovery);
  }

  /** The chain `t` seconds in, none before the tap or once it's over. */
  at(t: number): ChainStep | null {
    if (t < 0) return null;
    if (this.pace) {
      if (t >= this.length) return null;
      // One curve through the whole chain. Odd beats meet the target, even beats pass into the next cut.
      const progress = curve(this.pace, t);
      const cut = Math.min(this.cuts.length - 1, Math.floor(progress / 2));
      const beat = progress - 2 * cut;
      const entry = this.cuts[cut];
      const { fireAt, dur } = entry.clock;
      const at = beat < 1 ? entry.run + beat * (fireAt - entry.run) : fireAt + (beat - 1) * (dur - fireAt);
      // A paced chain is one take. Resetting action.t at each link starts another blend
      // out of guard, freezing the hips and lifting the grip off its continuous path.
      // The stroke and contact still use the current cut's own beat.
      const pose = this.posed(entry, at);
      pose.action.t = progress / (2 * this.cuts.length);
      return { cut, ...pose };
    }
    let since = t;
    for (const [k, cut] of this.cuts.entries()) {
      if (this.recovery && k === this.cuts.length - 1) {
        // The head finishes biting at full speed. Stretch only the lift back to guard.
        const { dur, fireAt } = cut.clock;
        const lift = (dur - fireAt) * 0.58;
        const past = since - (dur - lift);
        if (past > 0) since = dur - lift + past * lift / (lift + this.recovery);
      }
      if (since < cut.clock.dur) return { cut: k, ...this.posed(cut, since) };
      since -= cut.clock.dur;
    }
    return null;
  }

  private posed({ form, move, clock, run, stroke, chop }: Cut, t: number): { action: ActionState; beat: number } {
    const { dur, fireAt } = clock;
    const cleave = cleaveBeat(move, t, fireAt, dur, run, 0);
    cleave.stroke = stroke.at(t - run, false, chainLink(move));
    cleave.chained = true;
    cleave.landed = this.meets && t >= fireAt;
    cleave.bodies = [];
    cleave.room = 1;
    // An authored pace already includes the slowing in the target.
    if (cleave.landed && !this.pace) checkedInBody(cleave, { t, dur, fireAt }, this.gear, { run, chop });
    // The game orders a step under each blow by its form. Without it he swings from his idle stance.
    return { action: { name: 'swing', form, t: cleave.beat / 2, cleave, hand: move.side }, beat: cleave.beat };
  }
}

/** The cut's beats with its weapon checked in the foe it met as it landed. */
export function checkedInBody(
  cleave: CleaveBeat, clock: CutClock, gear: Gear, { run, chop }: { run: number; chop: boolean },
): void {
  const { dur, fireAt } = clock;
  const hold = heldFor({ t: fireAt, dur, fireAt }, CATCHES * (chop ? CROWNED : CAUGHT), RESISTS, chop);
  const checked = checkedBeat(clock, { at: fireAt, hold }, run, dragOf(!!gear.twoHanded, false));
  bitten(cleave, checked, biteOf(gear.weapon));
}

/** Rending Cleave as it is with `gear` in his hands. */
function cleaveOf({ weapon, twoHanded, shield }: Gear): SkillDef {
  const def = CLASSES.warrior.skills.find(({ impl }) => impl === 'cleave')!;
  return forStyle(def, twoHanded ? 'twoHanded' : shield ? 'shield' : 'oneHanded', weapon);
}
