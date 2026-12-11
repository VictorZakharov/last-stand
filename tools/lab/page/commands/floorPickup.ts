// `floorPickup`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { FloorPickupOptions } from '../floorPickup';

/** A pickup off the lobby floor with the bag full, the stash with room, and both full. */
export async function floorPickup(lab: Lab, command: FloorPickupOptions): Promise<Report> {
  const { floorPickup: measure } = await import('../floorPickup');
  return measure(lab, command);
}
