// `aiHeroes`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { AiHeroesOptions } from '../aiHeroes';

/**
 * `lab aiheroes`: a Versus room's AI hero played at each level against the same ring of husks, what he dealt, felled
 * and took said a level a line, the levels ranked as their names are.
 */
export async function aiHeroes(lab: Lab, command: AiHeroesOptions & { blows?: boolean }): Promise<Report> {
  if (command.blows) {
    const { aiHeroBlows } = await import('../aiHeroBlows');
    return aiHeroBlows(lab, command);
  }
  const { aiHeroes: measure } = await import('../aiHeroes');
  return measure(lab, command);
}
