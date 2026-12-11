// `trialGlow`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialGlowOptions } from '../trialGlow';
import type { Lab, Report } from '../lab';

/** The chamber's seam and fall, how much light each adds. */
export async function trialGlow(lab: Lab, command: TrialGlowOptions): Promise<Report> {
  const { trialGlow: measure } = await import('../trialGlow');
  return measure(lab, command);
}
