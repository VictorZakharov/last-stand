// `insights`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** What `lab insights` asks of the page (its switches). */
export interface InsightsCommand {
  canary: boolean; pose: boolean; film: boolean; hollis: boolean; beside: boolean; eyes: boolean; gap: boolean;
  hands: boolean; look: boolean; shake: boolean; read: boolean; reach: boolean;
}

/** The library's Insights: the bonus, the budget, the cap, a study by real input, the leave prompt, the menus. */
export async function insights(lab: Lab, command: InsightsCommand): Promise<Report> {
  const { insights: measure } = await import('../insights');
  return measure(lab, command);
}
