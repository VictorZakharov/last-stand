// `trialTunnel`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialTunnelOptions } from '../trialTunnel';
import type { Lab, Report } from '../lab';

/** The camera tried every way along the Trials' tunnel, kept inside it. */
export async function trialTunnel(lab: Lab, command: TrialTunnelOptions): Promise<Report> {
  const { trialTunnel: measure } = await import('../trialTunnel');
  return measure(lab, command);
}
