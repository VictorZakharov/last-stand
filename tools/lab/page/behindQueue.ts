// What's left queued behind the lobby (game/behind.ts) as `lab behind` and `lab village`'s building measures read it:
// the heroes' builds, counted in frames, and the guide's pictures queued after them, which wait on the browser's own
// compiles and so are waited for by its clock. Counted in frames with the heroes, the lent 4080 laptop's slower
// compiles ran the frames out with only the guide's pictures left ("still building", the heroes long built).
import { CLASS_IDS } from '../../../src/data/classes/index';
import * as behind from '../../../src/game/behind';
import * as hall from '../../../src/game/hall';
import { realWait } from './lab';

/** the guide's pictures' job (`JOB` in ui/guide/portraits.ts) */
const GUIDE_JOB = 'guide portraits';
/** the most the guide's pictures are waited for once the heroes are built (ms, the browser's clock): their compiles
 *  took up to 9.5 s on this PC, below normal priority */
export const GUIDE_WAIT_MS = 60000;
/** the least the heroes' builds are given (ms, the browser's clock), past their frames: a slow piece is paid back
 *  over the frames after it (`owed` in game/behind.ts), so a loaded machine takes more frames (the village's 8
 *  shards side by side on the lent laptop: the hall's mage still building after 1500) */
const HEROES_WAIT_MS = 45000;

/** the frames in a row with nothing to build that end the wait: the queue takes up the spares a few frames after the last
 *  hero of the plinths is built */
const QUIET_FRAMES = 60;

/** Whether anything but the guide's pictures is queued. */
export const heroesQueued = (): boolean => behind.queuedBehind().some((job) => !job.startsWith(GUIDE_JOB));

/** Whether a hero is queued or being built for the village's plinths, whose builds have a pace of their own
 *  (`prepareDais` in game/hall.ts) and hold the queue back until they stand. */
export const buildingHeroes = (): boolean => hall.daisBuilding() || heroesQueued();

/** Every hero queued or half built finished, each worker's reply waited for, so that letting them all go leaves none
 *  on his way. `finishNow` leaves one whose pieces a worker is merging in the queue: he came of it after the rest were
 *  let go, but was counted before (`Player.built` counts a hero in his constructor), 4 heroes built for 5. */
export async function finishHeroesQueued(): Promise<void> {
  for (const id of CLASS_IDS) {
    await behind.finishInSlices(`hall ${id}`, () => realWait(0));
    await behind.finishInSlices(`spare ${id}`, () => realWait(0));
  }
}

/** Every queued hero, the hall's and the spares, built in one piece. */
function* allAtOnce(): Generator<void, void, undefined> {
  for (const id of CLASS_IDS) behind.finishNow(`hall ${id}`);
  for (const id of CLASS_IDS) behind.finishNow(`spare ${id}`);
}

/** A canary's plant: every hero queued and built in one piece of one frame. The lobby hands its own time to
 *  `buildBehind`, so a raised default (`BEHIND`) forces no stall; one long piece does, the frame's budget as it is. */
export function queueAllAtOnce(): void {
  hall.queueHallBehind();
  behind.buildLater('all heroes', allAtOnce(), () => {});
  behind.buildFirst('all heroes');
}

/** A wait for the building: the heroes' within `mostFrames` (or `HEROES_WAIT_MS`, whichever is later), then the
 *  guide's within `GUIDE_WAIT_MS` of their end. */
export class BuildingWait {
  private guideUntil = Infinity;
  private quiet = 0;
  private readonly heroesUntil: number;

  constructor(private readonly mostFrames: number, private readonly realNow: () => number) {
    this.heroesUntil = realNow() + HEROES_WAIT_MS;
  }

  /** Whether to run another frame, `frames` run so far. */
  more(frames: number): boolean {
    const building = behind.buildingBehind() || hall.daisBuilding();
    this.quiet = building ? 0 : this.quiet + 1;
    if (frames > 0 && !building) return this.quiet < QUIET_FRAMES;
    if (buildingHeroes()) return frames < this.mostFrames || this.realNow() < this.heroesUntil;
    if (this.guideUntil === Infinity) this.guideUntil = this.realNow() + GUIDE_WAIT_MS;
    return this.realNow() < this.guideUntil;
  }

  /** What's still queued, said for a failure: the heroes' builds past their frames, or the guide's past its wait. */
  left(): string {
    const queued = behind.queuedBehind().join('; ');
    if (buildingHeroes()) {
      return `still building after ${this.mostFrames} frames and ${HEROES_WAIT_MS / 1000} s: ${queued}`;
    }
    return `the guide's pictures still building ${GUIDE_WAIT_MS / 1000} s after the heroes: ${queued}`;
  }
}
