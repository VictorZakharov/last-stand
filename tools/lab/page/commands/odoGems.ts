// `odoGems`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** Odo's bowl of gems as the player sees it walking up to his counter: each gem drawn at its size, before, while and
 *  after he weighs one. */
export async function odoGems(lab: Lab, command: { canary: boolean }): Promise<Report> {
  const { odoGems: measure } = await import('../odoGems');
  return measure(lab, command);
}
