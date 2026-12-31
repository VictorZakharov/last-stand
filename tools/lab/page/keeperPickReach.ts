// What `lab tavern` reads every frame of the keeper taking a dirty mug up from a table: how far his body is from it as
// his hand closes on it (Victor's review of #1062: from beyond the long table's bench he bent right over it).
import { Vec3 } from './sceneApi.ts';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { Worst } from './keeperKit';

/** collecting a mug from a table: the most his body may be from the mug as
 * he takes it (m, across the floor: from beyond
 *  the long table's bench, some 0.9 m, he bent right over it, Victor's review of #1062) */
export const PICK_REACH_MOST = 0.75;

/** What every frame of his day must keep as he takes a mug up from a table: his body near it. */
export class PickReachWatch {
  private readonly v = new Vec3();
  /** collecting from a table: the mugs taken, and his body's furthest from the mug as his hand took it */
  picks = 0;
  readonly reach = new Worst();
  private carried = false;
  /** the mugs on the tables last frame, by id: where each stood (room m) */
  private readonly onTable = new Map<number, { x: number; z: number }>();

  /** a mug taken up from a table: how far his body was from it as his hand closed on it */
  read(tv: TavernKeeper, keeper: Keeper, doing: string): void {
    const step = tv.doing().step;
    // (the mug's place on its table read until he takes it: his body's distance to it then is how far he had to reach,
    // where his hand's distance is held to his arm's length however far over the table he bent: from beyond the bench
    // his hand read 62 cm out, from beside the table 59)
    const carried = tv.mugs.mugs.find((m) => m.place.at === 'keeper');
    const took = !!carried && !this.carried && step === 'collect' ? this.onTable.get(carried.id) : undefined;
    this.carried = !!carried;
    this.onTable.clear();
    for (const m of tv.mugs.mugs) if (m.place.at === 'table') this.onTable.set(m.id, { x: m.place.x, z: m.place.z });
    if (!took) return;
    const room = keeper.root.parent!;
    // His stance stays outside the bench as he transfers weight onto his hand.
    const me = room.worldToLocal(keeper.joints.hips.getWorldPosition(this.v));
    this.picks++;
    const reach = Math.hypot(took.x - me.x, took.z - me.z);
    this.reach.see(
      reach,
      () => `the mug ${(reach * 100).toFixed(0)} cm from his body across the floor as he took it, ${doing}`
    );
  }

  problems(): string[] {
    return this.reach.value > PICK_REACH_MOST
      ? [`pick reach: he bent over the table collecting a mug: ${this.reach.at}`]
      : [];
  }

  said(): string {
    const reach = this.reach.value === -Infinity ? '-' : `${(this.reach.value * 100).toFixed(0)} cm (${this.reach.at})`;
    return `pick reach: ${this.picks} mugs collected from tables, at most ${reach} from his body as he took one`;
  }
}
