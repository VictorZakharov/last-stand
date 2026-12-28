// The button tapped on a foe free to move: which way each cut of the Sword's chain shoved it, and how far it went.
import type { Player } from '../../../src/entities/player';
import type { Enemy } from '../../../src/entities/enemy';
import { chainLink } from '../../../src/combat/cleaveMotion';
import { kindOf } from '../../../src/combat/chainLinks';
import { Vec3 } from '../../../src/engine/api/index.ts';

const CUTS = ['across', 'back', 'overhead', 'from the sheath'];
/** the side each cut goes to: his left (1), his right (-1), or straight on */
const SIDES = [1, -1, 0, -1];
/** a cut across must shove it at least this share sideways of its whole shove, an overhead no more than this */
const ASIDE = 0.35;

interface Shove {
  t: number;
  form: number;
  /** the side it was to be driven to: his left (1), his right (-1), or straight on */
  side: number;
  /** its speed as it was struck (m/s): away from the hero, and to his left */
  away: number;
  left: number;
  from: Vec3;
  /** where it stood as the next blow landed, or at the end */
  to: Vec3;
}

/** The place in the chain of the cut `hero` is making, 3 the one drawn from the sheath. */
function cutOf(hero: Player): number {
  const move = hero.casting?.motion;
  return !move ? 0 : move.fromDraw ? 3 : kindOf(chainLink(move) ?? 0);
}

/** The side that cut goes to: a pair's tapped cuts to either by turns, whatever their place in the chain. */
function sideOf(hero: Player): number {
  const move = hero.casting?.motion;
  const paired = move?.style === 'dual' && !move.strike && move.cut !== 'overhead';
  return paired ? move.side : SIDES[cutOf(hero)];
}

/** How far a heavy blow drives each foe. */
export class Shoves {
  private readonly shoves: Shove[] = [];
  private readonly before = new Vec3();

  constructor(private readonly hero: Player, private readonly foe: Enemy) {}

  /** Read the frame at `t` (60ths of a second): `struck` when the foe lost life in it. */
  read(t: number, struck: boolean): void {
    const { hero, foe } = this;
    if (struck) {
      const added = foe.knock.clone().sub(this.before);
      const away = foe.pos.clone().sub(hero.pos).setY(0).normalize();
      this.shoves.push({
        t,
        form: cutOf(hero),
        side: sideOf(hero),
        away: added.dot(away),
        left: added.x * away.z - added.z * away.x,
        from: foe.pos.clone(),
        to: foe.pos.clone(),
      });
    }
    this.shoves.at(-1)?.to.copy(foe.pos);
    this.before.copy(foe.knock);
  }

  report(): string {
    const said = this.shoves.map(({ t, form, away, left, from, to }) =>
      `${CUTS[form] ?? `turn ${form}`} at ${t.toFixed(0)}: ${away.toFixed(2)} m/s away, ${left.toFixed(2)} to his `
        + `left, `
      + `went ${(from.distanceTo(to) * 100).toFixed(0)} cm`);
    return `Tapped on a husk: ${said.join('; ')}`;
  }

  problems(): string[] {
    const faults = this.shoves.length < 3 ? [`only ${this.shoves.length} cuts struck the husk`] : [];
    for (const { t, form, side, away, left } of this.shoves) {
      const aside = left / Math.max(0.001, Math.hypot(away, left));
      const name = `${CUTS[form]} at ${t.toFixed(0)}`;
      if (away <= 0) faults.push(`${name} pulled it towards him`);
      if (side && aside * side < ASIDE) faults.push(`${name} did not drive it to his ${side > 0 ? 'left' : 'right'}`);
      if (!side && Math.abs(aside) > ASIDE) faults.push(`${name} drove it aside`);
    }
    return faults;
  }
}
