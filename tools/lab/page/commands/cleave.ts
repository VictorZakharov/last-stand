import type { Lab } from '../lab';
import type { Take } from '../cleaveShowcase';

export async function cleave(lab: Lab, command: Take) {
  const { showcase } = await import('../cleaveShowcase');
  return showcase(lab, command);
}
