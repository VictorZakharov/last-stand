// `foeLook`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { FoeLookOptions } from '../foeLook';

/** `lab foelook`: each foe pictured alone and as it's played; one not drawn, or a canary missed, is a problem. */
export async function foeLook(lab: Lab, command: FoeLookOptions): Promise<Report> {
  const { foeLook: picture } = await import('../foeLook');
  return picture(lab, command);
}
