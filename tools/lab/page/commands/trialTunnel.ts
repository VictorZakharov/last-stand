// `trialTunnel`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialTunnelOptions } from '../trialTunnel';
import type { Lab, Report } from '../lab';

/** The dark round the Trials' tunnel read from every way along it. */
export async function trialTunnel(lab: Lab, command: TrialTunnelOptions): Promise<Report> {
  const { trialTunnel: measure } = await import('../trialTunnel');
  return measure(lab, command);
}
