// `aiHeroes`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { AiHeroesOptions } from '../aiHeroes';
import type { PartsOptions } from '../aiHeroParts';

/** What the command line asks: the ranking, or one of its other runs. */
type Command = AiHeroesOptions & Partial<Pick<PartsOptions, 'parts' | 'without' | 'settings'>> & { blows?: boolean };

/**
 * `lab aiheroes`: a Versus room's AI hero played at each level against the same ring of husks, what he dealt, felled
 * and took said a level a line, the levels ranked as their names are.
 */
export async function aiHeroes(lab: Lab, command: Command): Promise<Report> {
  if (command.blows) {
    const { aiHeroBlows } = await import('../aiHeroBlows');
    return aiHeroBlows(lab, command);
  }
  if (command.parts) {
    const { aiHeroParts } = await import('../aiHeroParts');
    return aiHeroParts(lab, { ...command, parts: command.parts });
  }
  const { aiHeroes: measure } = await import('../aiHeroes');
  return measure(lab, command);
}
