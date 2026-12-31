// `lab armik`: the engine's arm IK (Bulwark's port of `solveArm`, `src/entities/models/rustArms.ts`) held to the
// script's own. Every solve is done both ways on the same arm (`ARMS_RUST.check`): the engine's first, its answer
// kept aside, then the script's, which poses the arm, and every number of the two compared (the shoulder's place,
// the three joints' turns, what the solve gives back). The hero is put through `range`'s scenarios (standing, walking,
// attacking, reversals, a stagger) and every skill he has cast, over the shoulder and through the eyes, then sat
// on every seat `sit` tries. Its canary spoils one call's engine answer by 0.01, which must be caught.
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { ARM_CHECK } from '../../../src/entities/models/armIK';
import { ARMS_RUST, armsByEngine } from '../../../src/entities/models/rustArms';
import type { WeaponStyle } from '../../../src/loot/loadout';
import type { ViewMode } from '../../../src/core/renderer';

/** What `lab armik` is asked for. */
export interface ArmIkOptions {
  gear?: WeaponStyle;
  weapon?: string;
  /** the views the scenarios run in (third person and through the eyes by default) */
  views?: ViewMode[];
  /** the sitting part left out */
  noSit?: boolean;
  canary?: boolean;
}

/** the largest difference between the two solves' numbers taken as the same (the legs' port: 3e-13) */
const SAME_WITHIN = 1e-9;
/** the call whose engine answer the canary spoils */
const CANARY_CALL = 200;
/** the views run by default */
const VIEWS: ViewMode[] = ['third', 'first'];

/** The names of the skills the hero may cast now, by their behaviour. */
function usableSkills(): string[] {
  const hero = G.player;
  const names: string[] = [];
  for (const known of hero.known.values()) {
    if (hero.usable(known.def)) names.push(known.def.impl);
  }
  return [...new Set(names)];
}

/** The calls checked since the last `startCount`, and the worst difference. */
function counted(): { calls: number; worst: number; worstIn: string } {
  return { calls: ARM_CHECK.calls, worst: ARM_CHECK.worst, worstIn: ARM_CHECK.worstIn };
}

function startCount(canary: boolean): void {
  ARM_CHECK.calls = 0;
  ARM_CHECK.worst = 0;
  ARM_CHECK.worstIn = '';
  ARM_CHECK.first = '';
  ARM_CHECK.drift = 0;
  ARM_CHECK.unlike = 0;
  ARM_CHECK.unlikeIn = '';
  ARM_CHECK.plant = canary ? CANARY_CALL : -1;
  ARM_CHECK.round++;
}

/** A part's line: its calls and its worst difference. */
function partLine(name: string, before: number, after: { calls: number; worst: number; worstIn: string }): string {
  const worst = after.worst > 0 ? `${after.worst.toExponential(2)} in ${after.worstIn}` : 'none';
  return `  ${name}: ${after.calls - before} calls, worst difference so far ${worst}`;
}

/** The hero put through range's scenarios and every skill, in `view`. */
async function inView(lab: Lab, options: ArmIkOptions, view: ViewMode, lines: string[]): Promise<void> {
  const { range } = await import('./range');
  const base = { gear: options.gear, weapon: options.weapon, view };
  let before = ARM_CHECK.calls;
  await range(lab, base);
  lines.push(partLine(`${view}: range's scenarios`, before, counted()));
  for (const skill of usableSkills()) {
    before = ARM_CHECK.calls;
    try {
      await range(lab, { ...base, scenarios: ['cast'], skill });
      lines.push(partLine(`${view}: ${skill} cast`, before, counted()));
    } catch (error) {
      lines.push(`  ${view}: ${skill} not cast (${(error as Error).message})`);
    }
  }
}

/** Every arm solve both ways over the hero's moves, and whether they agree. */
export async function armIk(lab: Lab, options: ArmIkOptions): Promise<Report> {
  if (!armsByEngine()) throw new Error('lab: armik: the arms aren\'t solved by the engine (armsRust.on, its module)');
  const checkWas = ARMS_RUST.check;
  ARMS_RUST.check = 1;
  startCount(Boolean(options.canary));
  const lines: string[] = [`${lab.player.cls.id}, every arm solve by the engine and by the script, compared:`];
  try {
    for (const view of options.views ?? VIEWS) await inView(lab, options, view, lines);
    if (!options.noSit) {
      const { sit } = await import('./sit');
      const before = ARM_CHECK.calls;
      await sit(lab, { fixture: { gear: options.gear, weapon: options.weapon } });
      lines.push(partLine('sitting', before, counted()));
    }
  } finally {
    ARMS_RUST.check = checkWas;
  }
  const { calls, worst, worstIn } = counted();
  const problems: string[] = [];
  if (calls === 0) problems.push('no arm was solved');
  const agree = worst <= SAME_WITHIN;
  const verdict = agree ? 'the same' : `apart by ${worst.toExponential(2)} in ${worstIn}`;
  lines.push(`${calls} solves, the engine's and the script's ${verdict} (within ${SAME_WITHIN})`);
  if (ARM_CHECK.first) lines.push(`first apart: ${ARM_CHECK.first}`);
  // (each call starts the engine from the script's memory: the two left alone drift apart by rounding fed back)
  lines.push(
    `each call from the script's memory; the two had drifted at most ${ARM_CHECK.drift.toExponential(2)} apart`
  );
  if (ARM_CHECK.unlike > 0 && !options.canary) {
    const where = ARM_CHECK.unlikeIn;
    problems.push(`the engine's memory kept another thing than the script's in ${ARM_CHECK.unlike} calls (${where})`);
  }
  if (options.canary) {
    lines.push(`canary, call ${CANARY_CALL}'s engine answer spoilt by 0.01: ${agree ? 'MISSED' : 'caught'}`);
    if (agree) problems.push('the canary went unseen');
    const forgotten = ARM_CHECK.unlike > 0;
    lines.push(`canary, the engine's memory of an arm forgotten once: ${forgotten ? 'caught' : 'MISSED'}`);
    if (!forgotten) problems.push('the memory canary went unseen');
  } else if (!agree) {
    problems.push(`the engine's arms differ from the script's by ${worst.toExponential(2)} (${worstIn})`);
  }
  return { text: lines.join('\n'), problems };
}
