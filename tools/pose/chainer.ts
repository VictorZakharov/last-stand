// The warrior's tapped chain by the game's own clock, with no game: each cut's length, blow and way as his class's data
// and `skills/cleave.ts` have them, and its weapon checked in the foe ahead as `combat/bite.ts` says.
import { CATCHES, CAUGHT, CROWNED, biteOf, bitten, checkedBeat, dragOf, heldFor,
  type CutClock } from '../../src/combat/bite.ts';
import {
  chainLink, chooseMove, cleaveBeat, finishOf, type CleaveBeat, type CleaveMove, type Style,
} from '../../src/combat/cleaveMotion.ts';
import { SwordStroke, swordPreparation } from '../../src/combat/swordStroke.ts';
import { CLASSES } from '../../src/data/classes/index.ts';
import { forStyle } from '../../src/loot/loadoutFit.ts';
import type { ActionState, Gear, SkillDef } from '../../src/types.ts';

/** how far off the foe a cut is measured from (m) */
const GAP = 1.26;
/** how much an ordinary foe resists a blow */
const RESISTS = 0.72;
/** the chain's cuts in turn: down across, back, overhead (`CLEAVE`'s forms) */
const FORMS = [0, 1, 2];

interface Cut { move: CleaveMove; clock: CutClock; run: number; stroke: SwordStroke; chop: boolean }

/** What he does at a moment of the chain: the action his model is handed, which cut it is and how far on. */
export interface ChainStep { action: ActionState; cut: number; beat: number }

/** A chain of so many taps in rhythm, each cut linked to the last. */
export class Chainer {
  private readonly cuts: Cut[] = [];

  constructor(private readonly gear: Gear, style: Style, taps: number, private readonly meets = true, drawn = false) {
    const def = cleaveOf(gear);
    let last: CleaveMove | undefined;
    for (let k = 0; k < taps; k++) {
      const fromSheath = drawn && k === 0;
      const form = FORMS[(drawn ? Math.max(0, k - 1) : k) % FORMS.length];
      const { time, fireAt } = def.combo!.cuts[form];
      const move = chooseMove(style, form, 0, 0, false, last && finishOf(last));
      if (fromSheath) Object.assign(move, { fromDraw: true, side: -1 });
      const wind = def.castTime * time * fireAt;
      // (the first of them leaves his guard, a longer way than from the last cut's end)
      const run = last || fromSheath ? 0 : swordPreparation(wind);
      const dur = def.castTime * time + run;
      const stroke = new SwordStroke(wind, dur - wind - run, GAP);
      this.cuts.push({ move, clock: { t: 0, dur, fireAt: wind + run }, run, stroke, chop: move.cut === 'overhead' });
      last = move;
    }
  }

  /** How long the whole chain takes (s). */
  get length(): number {
    return this.cuts.reduce((sum, { clock }) => sum + clock.dur, 0);
  }

  /** The chain `t` seconds in, none once it's over. */
  at(t: number): ChainStep | null {
    let since = t;
    for (const [k, cut] of this.cuts.entries()) {
      if (since < cut.clock.dur) return { cut: k, ...this.posed(cut, since) };
      since -= cut.clock.dur;
    }
    return null;
  }

  private posed({ move, clock, run, stroke, chop }: Cut, t: number): { action: ActionState; beat: number } {
    const { dur, fireAt } = clock;
    const cleave = cleaveBeat(move, t, fireAt, dur, run, 0);
    cleave.stroke = stroke.at(t - run, false, chainLink(move));
    cleave.chained = true;
    cleave.landed = this.meets && t >= fireAt;
    cleave.bodies = [];
    cleave.room = 1;
    if (cleave.landed) checkedInBody(cleave, { t, dur, fireAt }, this.gear, { run, chop });
    return { action: { name: 'swing', t: cleave.beat / 2, cleave, hand: move.side }, beat: cleave.beat };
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
