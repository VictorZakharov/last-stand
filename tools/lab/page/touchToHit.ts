// How long a foe takes to be hit once the drawn blade is in its drawn
// body. A blow that lands late reads as a sword passing through a ghost.
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import { chainHeld } from '../../../src/entities/models/swordChain';
import { nearestLink, silhouette } from '../../../src/entities/models/cleaveBody';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { syncCrowdUnder } from '../../../src/engine/crowd';

/** The game stands a stopped blade a centimetre off the body, past its
 *  own 2.2 cm of thickness: this near is a touch (m). */
const TOUCH = 0.045;

interface Blow {
  touched?: number;
  hit: number;
  damage: number;
  /** how far the blade was off the body as the hit came (m) */
  gap: number;
  /** how steeply the blade pointed up as the hit came (deg) */
  rise: number;
  /** and over the frames before it: a blade drawn late still points up here as the blow is due */
  before: string;
}

/** How steeply the hero's blade points up (deg): an overhead that hurts with it upright has not come down yet. */
export function bladeRise(hero: Player): number {
  const blade = hero.model.swung?.[0];
  if (!blade) return NaN;
  const way = blade.to.getWorldPosition(new Vec3()).sub(blade.from.getWorldPosition(new Vec3()));
  return Math.asin(way.y / way.length()) * 180 / Math.PI;
}

/** The blade's rise as drawn, as the chain asks for it, the beat it's asked at and how far his hand is from there: a
 *  blow that hurts before the blade is down is either early or its arm is held off the pose it was given. */
export function bladeAsked(hero: Player): string {
  const cast = hero.casting;
  if (!cast?.motion) return 'over';
  const run = cast.run ?? 0;
  const before = cast.t < cast.fireAt;
  const beat = before ? (cast.t - run) / (cast.fireAt - run) : 1 + (cast.t - cast.fireAt) / (cast.dur - cast.fireAt);
  const { blade } = chainHeld(cast.form ?? 0, beat);
  const asked = Math.asin(blade.y) * 180 / Math.PI;
  return `${beat.toFixed(2)}: ${bladeRise(hero).toFixed(0)}/${asked.toFixed(0)}`;
}

/** Follows the blade a frame at a time, from each touch to the hit it makes. */
export class TouchToHit {
  private touched?: number;
  /** The blade is still in the body from the last blow. */
  private spent = false;
  private readonly blows: Blow[] = [];
  /** the nearest the blade came on each approach, and when: a pass that hits nothing says how far it fell short */
  private readonly passes: { t: number; gap: number }[] = [];
  private readonly last: { t: number; gap: number }[] = [];

  private readonly rises: string[] = [];

  constructor(private readonly hero: Player, private readonly foe: Enemy) {}

  /** Read the frame at `t` (60ths of a second), and the life it took. */
  read(t: number, damage: number): void {
    const gap = this.gap();
    const touching = gap <= TOUCH;
    this.last.push({ t, gap });
    this.rises.push(bladeAsked(this.hero));
    const [before, middle, after] = this.last.slice(-3);
    if (after && middle.gap < before.gap && middle.gap <= after.gap && middle.gap < 1) this.passes.push(middle);
    if (touching && !this.spent) this.touched ??= t;
    if (damage > 0) {
      this.blows.push({ touched: this.touched, hit: t, damage, gap, rise: bladeRise(this.hero),
        before: this.rises.slice(-7).join(', ') });
      this.spent = true;
    }
    // (a touch the blade then left again, on its way up, isn't a blow's)
    if (!touching) this.spent = false;
    if (!touching || this.spent) this.touched = undefined;
  }

  /** What a line of the command's report says of the blows. */
  report(): string {
    const passes = this.passes.map(({ t, gap }) => `${(gap * 100).toFixed(0)} cm at ${t.toFixed(0)}`).join(', ');
    return this.blows.map(({ touched, hit, damage, gap, rise, before }) => {
      const contact = touched === undefined ? `with the blade ${(gap * 100).toFixed(0)} cm off the body`
        : `touched at ${touched.toFixed(1)}`;
      return `; hit ${damage.toFixed(1)} at ${hit.toFixed(1)}, ${contact}, pointing ${rise.toFixed(0)} deg up (the `
        + `beat, its rise as drawn and as asked: ${before})`;
    }).join('') + `; the blade's nearest passes: ${passes}`;
  }

  /** The least way between the blade and the body as drawn (m). */
  private gap(): number {
    const blade = this.hero.model.swung?.[0];
    const joints = this.foe.model.joints;
    if (!blade || !joints) return Infinity;
    syncCrowdUnder(this.foe.model.root);
    const from = blade.from.getWorldPosition(new Vec3());
    const to = blade.to.getWorldPosition(new Vec3());
    const onBlade = new Vec3();
    const onBody = new Vec3();
    let least = Infinity;
    for (const link of silhouette(joints)) {
      nearestLink(from, to, link, onBlade, onBody);
      least = Math.min(least, onBlade.distanceTo(onBody) - link.r);
    }
    return least;
  }
}
