// What `lab tavern` and `lab keeperday` read of the keeper waiting for his own hand: a step that takes a mug up or lets
// it go waits for his hand to be there, and gives up after 2.5 s. A rule that keeps his hand off the mug by a few cm
// shows nowhere else: he stands over it, still and well posed, then takes it anyway, and each ale after it comes later
// (#1689: 2.5 s more a mug cleared, seen only as a co-op check timing out).
import { Worst } from './keeperKit';

/** how long a reach may wait for his hand (s) */
export const REACH_WAIT_MOST = 1;

/** The longest a step of his waited for his hand, frame by frame. */
export class ReachWait {
  readonly longest = new Worst();

  /** `waited` s so far, at what he's `doing`. */
  read(waited: number, doing: string): void {
    this.longest.see(waited, () => `${waited.toFixed(2)} s, ${doing}`);
  }

  problems(): string[] {
    return this.longest.value > REACH_WAIT_MOST
      ? [`he stood waiting for his own hand to reach: ${this.longest.at}`]
      : [];
  }

  said(): string {
    return `his waits for his own hand to reach: at most ${this.longest.at || 'none'}`;
  }
}
