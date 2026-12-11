// `biomeIntroHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** What `lab biomeintro` asks: the canary leaves E unheard by the scene. */
export interface BiomeIntroCommand {
  canary: boolean;
}

/** `lab biomeintro`: each battleground's first-visit scene played, skipped and played again. */
export async function biomeIntroHere(lab: Lab, command: BiomeIntroCommand): Promise<Report> {
  const { biomeIntro } = await import('../biomeIntro');
  return biomeIntro(lab, command.canary);
}
