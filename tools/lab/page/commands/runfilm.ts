// `runfilm`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { RunTake } from '../runShowcase';

/** `lab runfilm`: the hero's run filmed over the shoulder, from standing to a stop. */
export async function runfilm(lab: Lab, command: RunTake): Promise<Report> {
  const { runShowcase } = await import('../runShowcase');
  return runShowcase(lab, command);
}
