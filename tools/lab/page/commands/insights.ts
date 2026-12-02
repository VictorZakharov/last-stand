// `insights`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** The library's Insights: the bonus, the budget, the cap, a study by real input, the leave prompt, the menus. */
export async function insights(lab: Lab, command: { canary: boolean; pose: boolean; film: boolean; hollis: boolean; beside: boolean }): Promise<Report> {
  const { insights: measure } = await import('../insights');
  return measure(lab, command);
}
