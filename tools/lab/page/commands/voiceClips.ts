import type { Villager } from '../../../../src/chess/villagers';
import type { Lab, Report } from '../lab';

/** Film one villager at work and on the way to the board. */
export async function voiceClips(
  lab: Lab,
  options: { id: Villager; greetings: boolean }
): Promise<Report & { clips: Record<string, string> }> {
  const { voiceClips: record } = await import('../voiceClips');
  return record(lab, options);
}
