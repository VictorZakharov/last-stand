// `discovery`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { DiscoveryOptions } from '../discovery';
import type { Lab, Report } from '../lab';

/** The Trials' discovery scenes played once for the player, not once a hero. */
export async function discovery(lab: Lab, command: DiscoveryOptions): Promise<Report> {
  const { discovery: measure } = await import('../discovery');
  return measure(lab, command);
}
