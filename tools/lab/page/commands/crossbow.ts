// `crossbow`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CrossbowOptions } from '../crossbowSkills';

/** The crossbow's own skills: the bar it brings, what each deals beside the bow's it replaces, a film of one. */
export async function crossbow(lab: Lab, command: CrossbowOptions): Promise<Report> {
  const { crossbowSkills } = await import('../crossbowSkills');
  return crossbowSkills(lab, command);
}
