// What a hero's own shots struck on its game's screen, for `lab coop`'s judge (`Sample.struck`, page/coop.ts
// `watchArrows`): each foe a shot's flight dealt a blow, once a shot and foe, never a partner's stand-in. Read from
// where a shot ended instead, a mage's split bolt or a bolt into the host's stand-in that ended by a foe it never
// struck counted as struck (#302).

/** A body a shot may strike, as the tally reads it. */
export interface Struck {
  id: number;
  standIn: boolean;
}

/** The foes a hero's own shots struck, by id, gathered until a frame's sample takes them. */
export class StruckTally<Shot extends object, Foe extends Struck> {
  /** the foes each shot has struck, so a foe is counted once a shot */
  private readonly byShot = new WeakMap<Shot, Set<Foe>>();
  private frame: number[] = [];

  /** A blow of `amount` dealt `foe` in `shot`'s flight (null: no shot of the hero's own was flying). */
  blow(shot: Shot | null, foe: Foe, amount: number): void {
    if (!shot || foe.standIn || !(amount > 0)) return;
    let struck = this.byShot.get(shot);
    if (!struck) this.byShot.set(shot, (struck = new Set()));
    if (struck.has(foe)) return;
    struck.add(foe);
    this.frame.push(foe.id);
  }

  /** The foes struck since the last take, by id, one entry a shot and foe; none after. */
  take(): number[] {
    const taken = this.frame;
    this.frame = [];
    return taken;
  }
}
