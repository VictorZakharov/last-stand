// `crossing`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CrossingOptions } from '../crossing';

/** `lab crossing`: whether every foe of a crowd sets off after a hero across the arena, in each biome. */
export async function crossing(lab: Lab, command: CrossingOptions): Promise<Report> {
  const { crossing: crossingOf } = await import('../crossing');
  return crossingOf(lab, command);
}
