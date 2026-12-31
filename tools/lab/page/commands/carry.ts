// `carry`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Fixture, Pictured, Report } from '../lab';
import { photoLayersOnly } from '../../../../src/ui/photoSheet';

/** Page arguments for the ranger’s bow clearance check. */
export interface CarryCommand {
  fixture: Fixture;
  canary?: boolean;
  film?: boolean;
  /** list every frame with a clip */
  frames?: boolean;
}

/** `lab carry`: the carried bow against the body; a canary it missed is a problem. */
export async function carry(lab: Lab, command: CarryCommand): Promise<Report> {
  const { carry: carryRound, describeCarry } = await import('../carry');
  const setup = await lab.setup({ ...command.fixture, nocked: true });
  const moments: Pictured[] = [];
  const facing = lab.player.facing + 0.77;
  const picture = command.film ? (frame: number) => {
    const at = lab.player.pos.clone();
    at.y += 1.04;
    document.body.classList.add('photo');
    photoLayersOnly(true);
    try {
      moments.push(lab.picture(`carry-${frame}`, ['front'], [], { at, facing, distance: 5.85 }));
    } finally {
      photoLayersOnly(false);
      document.body.classList.remove('photo');
    }
  } : undefined;
  const report = await carryRound(lab, { canary: command.canary, frames: command.frames, picture });
  const problems: string[] = [];
  for (const [phase, reading] of Object.entries(report.phases)) {
    for (const [joint, excess] of Object.entries(reading.pastRange)) {
      if (joint.startsWith('shoulder') && excess > 5) problems.push(phase + ': ' + joint + ' +' + excess + '°');
    }
  }
  if (report.canary && report.canary[0] < report.canary[1]) {
    problems.push(`the canary was caught on ${report.canary[0]} of ${report.canary[1]} planted frames`);
  }
  if (!lab.player.eyes) {
    const { checkRangerCarry, checkRangerInterruptions } = await import('../rangerCarry');
    const reset = checkRangerCarry(lab.model);
    report.checks.push(...reset.checks);
    problems.push(...reset.problems);
    const cut = checkRangerInterruptions(lab.model);
    report.checks.push(...cut.checks);
    problems.push(...cut.problems);
  }
  return { text: `${JSON.stringify(setup)}\n${describeCarry(report)}`, problems, moments };
}
