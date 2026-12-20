// `versusViewsHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** What `lab versusviews` asks: the foes whose name or id holds `only` (all of them when empty). */
export interface VersusViewsCommand {
  only: string;
  /** each possessed frame drawn grey, which every view must catch */
  canary: boolean;
}

/** `lab versusviews`: every foe possessed and pictured in each view, a line a foe and view. */
export async function versusViewsHere(lab: Lab, command: VersusViewsCommand): Promise<Report> {
  const { versusViews } = await import('../versusViews');
  return versusViews(lab, command.only, command.canary);
}
