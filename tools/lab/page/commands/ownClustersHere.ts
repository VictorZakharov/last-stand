// `ownClustersHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { OwnClustersCommand } from '../ownClusters';

/** `lab ownclusters` (TEST ONLY): the game's own meshes as clusters against as they were. */
export async function ownClustersHere(lab: Lab, command: OwnClustersCommand): Promise<Report> {
  const { ownClusters } = await import('../ownClusters');
  return ownClusters(lab, command);
}
