// `shots`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { ShotsOptions } from '../shots';

/** `lab shots`: the hero's basic attack loosed over each biome's boss and the foes round it, in each view; a shot
 *  that strikes other than the first foe on its line is a problem. */
interface ShotModes extends ShotsOptions {
  close?: boolean;
  pointBlank?: boolean;
  drawArm?: boolean;
  film?: boolean;
}

/** Choose the scene for the hero's basic attack. */
export async function shots(lab: Lab, command: ShotModes): Promise<Report> {
  if (command.drawArm) {
    const { drawArm } = await import('../drawArm');
    return drawArm(lab, command);
  }
  if (command.pointBlank) {
    const { pointBlankShots } = await import('../closeShots');
    return pointBlankShots(lab, command);
  }
  if (command.close) {
    const { closeShots } = await import('../closeShots');
    return closeShots(lab, command.canary);
  }
  const { shots: shotsRound } = await import('../shots');
  return shotsRound(lab, command);
}
