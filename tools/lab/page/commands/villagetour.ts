// `villagetour`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { VillageTourOptions } from '../villagetour';

/** `lab villagetour`: the village tour as a player meets it; a path with a whip, a stop out of place, a cut in
 *  speech, a panel left over after Skip, a program compiled, or a canary missed, is a problem. */
export async function villagetour(lab: Lab, command: VillageTourOptions): Promise<Report> {
  const { villagetour: measure } = await import('../villagetour');
  return measure(lab, command);
}
