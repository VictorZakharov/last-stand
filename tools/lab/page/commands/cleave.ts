import type { Lab } from '../lab';
import { setTunes } from '../tunes';
import type { Take } from '../cleaveShowcase';

/** `lab cleave` in the page: the tunables set, then the take. */
export async function cleave(lab: Lab, command: Take & { tune?: Record<string, number[]> }) {
  setTunes(command.tune ?? {});
  const { showcase } = await import('../cleaveShowcase');
  return showcase(lab, command);
}
