// `heroShade`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { HeroShadeOptions } from '../heroShade';
import type { Lab, Report } from '../lab';

/** The heroes' skin as their merged meshes draw it. */
export async function heroShade(lab: Lab, command: HeroShadeOptions): Promise<Report> {
  const { heroShade: measure } = await import('../heroShade');
  return measure(lab, command);
}
