// The walls of a place whose floor goes on past them: what the walk's grid covers is said, not read. A wall's own reach is
// the first thing each ray from the middle meets, which in the keep is a room's inner wall: the grid ended 12.4 m out, and
// in every room along the outer walls he was sent straight at what he'd asked for, whatever stood between ("here I press
// sit, he approaches but does not sit").
import { Wall } from '../wall';

export class FloorWall extends Wall {
  /** `outTo`: how far out a body may go; `covers`: how far the floor reaches either way of the middle (m) */
  constructor(outTo: number, private readonly covers: number) {
    super('village', outTo);
  }

  override get most(): number {
    return this.covers;
  }
}
