// What `lab tavern` and `lab keeperday` read of the keeper's lean: how sharply the speed his trunk bends forward at
// changes from one frame to the next. A body gathers speed and sheds it;
// eased by a share of what's left each frame, his
// lean set off at its fastest the frame a step began, and his hands were
// thrown with it. His hands' own snap caught that
// only through another fault added to it: with his slide at the counters gone (#1689), it read 4.0 cm of 4.5 allowed.
import { Quat, Vec3 } from './sceneApi.ts';
import type { Keeper } from '../../../src/entities/models/keeper';
import { Worst } from './keeperKit';

/** the most his lean's speed may change in a frame (degrees a frame, each frame: 1.3 through all his tasks, 6.8 with
 *  his lean eased by a share of what's left) */
export const LEAN_SNAP_MOST = 2.5;

/** His lean from frame to frame. */
export class LeanWatch {
  private readonly snap = new Worst();
  private was: number | null = null;
  private movedWas: number | null = null;
  private readonly up = new Vec3();
  private readonly turn = new Quat();

  /** what it last saw forgotten (frames the lab stepped unread) */
  forget(): void {
    this.was = this.movedWas = null;
  }

  read(keeper: Keeper, doing: string): void {
    const toHim = keeper.root.getWorldQuaternion(this.turn).invert();
    this.up.set(0, 1, 0).applyQuaternion(keeper.joints.chest.getWorldQuaternion(new Quat())).applyQuaternion(toHim);
    const lean = Math.atan2(this.up.z, this.up.y) * 180 / Math.PI;
    if (this.was !== null) {
      const moved = lean - this.was;
      if (this.movedWas !== null) {
        const change = Math.abs(moved - this.movedWas);
        this.snap.see(change, () => doing);
      }
      this.movedWas = moved;
    }
    this.was = lean;
  }

  said(): string {
    return `his lean: its speed's sharpest change ${this.snap.value.toFixed(2)}° a frame (${this.snap.at})`;
  }

  problems(): string[] {
    if (this.snap.value <= LEAN_SNAP_MOST) return [];
    return [
      `his lean snapped: its speed changed ${this.snap.value.toFixed(2)}° in a frame (${this.snap.at}; at most ` +
      `${LEAN_SNAP_MOST})`,
    ];
  }
}
