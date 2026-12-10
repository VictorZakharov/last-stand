// `skillsKept`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Report } from '../lab';
import type { SkillsKeptOptions } from '../skillsKept';

/** `lab skillskept`: every skill another commit's classes had still in this tree's, pickable and bound as before. */
export async function skillsKept(_lab: unknown, command: SkillsKeptOptions): Promise<Report> {
  const { skillsKept: held } = await import('../skillsKept');
  return held(command);
}
