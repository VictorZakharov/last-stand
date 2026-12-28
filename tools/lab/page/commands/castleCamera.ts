// `castleCamera`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleCameraOptions } from '../castleCamera';

/** `lab castlecamera`'s work on the page. */
export async function castleCamera(lab: Lab, command: CastleCameraOptions): Promise<Report> {
  const { castleCamera: measure } = await import('../castleCamera');
  return measure(lab, command);
}
