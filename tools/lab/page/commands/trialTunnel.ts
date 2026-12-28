// `trialTunnel`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialTunnelOptions } from '../trialTunnel';
import type { Lab, Report } from '../lab';
import { setTunes } from '../tunes';

/** The dark round the Trials' tunnel read from every way along it, its tunes set first (`--tune air.on=0`: what a
 *  glow where he can't see comes from). */
export async function trialTunnel(lab: Lab, command: TrialTunnelOptions & { tune?: Record<string, number[]> },
): Promise<Report> {
  setTunes(command.tune ?? {});
  const { trialTunnel: measure } = await import('../trialTunnel');
  return measure(lab, command);
}
