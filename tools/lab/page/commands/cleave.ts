import { setTunes, type Lab } from '../lab';
import type { Take } from '../cleaveShowcase';

export async function cleave(lab: Lab, command: Take & { tune?: Record<string, number[]> }) {
  setTunes(command.tune ?? {});
  const { showcase } = await import('../cleaveShowcase');
  return showcase(lab, command);
}
