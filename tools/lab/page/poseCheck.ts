// `lab posecheck`: a hero posed in the pose worker (`src/entities/poseApart.ts`, `models/pose.worker.ts`) held to the
// same pose made on the page. With `POSE_APART.check` the local hero's every plain pose is made twice from the same
// plain inputs: by a twin of his model on the page and by his mirror in a worker, and each pose the worker sends back
// (every joint's place, turn, size and shown, every cloth and bow buffer written) is compared with the twin's to the
// bit, his grown body's joints among them, and what hangs of its clothes to `HANGS_MOST`. The hero is put through
// `range`'s scenarios, every skill he can cast and a sit. Its canary moves one number of
// one pose the worker sends back by 0.01, which must be caught.
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { POSE_APART, POSE_APART_CHECK, dropPoseApart, poseApartSettled } from '../../../src/entities/poseApart';
import type { WeaponStyle } from '../../../src/loot/loadout';

/** What `lab posecheck` is asked for. */
export interface PoseCheckOptions {
  gear?: WeaponStyle;
  weapon?: string;
  /** the sitting part left out */
  noSit?: boolean;
  /** the skills' casts left out */
  noSkills?: boolean;
  canary?: boolean;
}

/** the frame of the check whose pose back the canary spoils */
const CANARY_FRAME = 40;

/** the most what hangs of his clothes may be apart at the middle pose (mm): 14 as it's right, the first second after
 *  each scene's start far apart (each side lets it down by its own clock), then 0 to 5 */
const HANGS_MOST = 60;

/** The names of the skills the hero may cast now, by their behaviour. */
function usableSkills(): string[] {
  const hero = G.player;
  const names: string[] = [];
  for (const known of hero.known.values()) {
    if (hero.usable(known.def)) names.push(known.def.impl);
  }
  return [...new Set(names)];
}

/** The count started again, the worker's mirror made afresh. */
function startCount(canary: boolean): void {
  dropPoseApart();
  Object.assign(POSE_APART_CHECK, {
    compared: 0, worst: 0, where: '', firstApart: -1, errors: [], unfit: 0, bodies: 0, hangs: [], workerMs: 0,
    pageMs: 0, laid: 0, sent: 0,
  });
  POSE_APART.plant = canary ? CANARY_FRAME : -1;
}

/** A part's line: the poses it compared and the worst difference so far. */
async function partLine(name: string, compared: number): Promise<string> {
  await poseApartSettled();
  const { worst, where } = POSE_APART_CHECK;
  const worstSoFar = worst > 0 ? `${worst.toExponential(2)} in ${where}` : 'none';
  return `  ${name}: ${POSE_APART_CHECK.compared - compared} poses, worst so far ${worstSoFar}`;
}

/** The hero put through range's scenarios and every skill, over the shoulder. */
async function scenarios(lab: Lab, options: PoseCheckOptions, lines: string[]): Promise<void> {
  const { range } = await import('./range');
  const base = { gear: options.gear, weapon: options.weapon, view: 'third' as const };
  let compared = POSE_APART_CHECK.compared;
  await range(lab, base);
  lines.push(await partLine('range\'s scenarios', compared));
  if (options.noSkills) return;
  for (const skill of usableSkills()) {
    compared = POSE_APART_CHECK.compared;
    try {
      await range(lab, { ...base, scenarios: ['cast'], skill });
      lines.push(await partLine(`${skill} cast`, compared));
    } catch (error) {
      lines.push(`  ${skill} not cast (${(error as Error).message})`);
    }
  }
}

/** The problems of the count: none compared, a worker's error, a pose apart (or, for the canary, none apart). */
function problemsOf(canary: boolean, agree: boolean): string[] {
  const problems: string[] = [];
  const { compared, sent, errors, worst, where } = POSE_APART_CHECK;
  if (compared === 0) problems.push('no pose was compared');
  if (compared !== sent) problems.push(`compared ${compared} of ${sent} poses sent`);
  if (errors.length) problems.push(`the worker failed: ${errors[0].split('\n')[0]}`);
  const hung = [...POSE_APART_CHECK.hangs].sort((a, b) => a - b)[POSE_APART_CHECK.hangs.length >> 1] ?? 0;
  if (hung > HANGS_MOST) problems.push(`what hangs of his clothes is ${hung.toFixed(0)} mm apart at the middle pose`);
  if (canary && agree) problems.push('the canary went unseen');
  if (!canary && !agree)
    problems.push(`the worker's poses differ from the page's by ${worst.toExponential(2)} (${where})`);
  return problems;
}

/** Every plain pose made both ways over the hero's moves, and whether they agree. */
export async function poseCheck(lab: Lab, options: PoseCheckOptions): Promise<Report> {
  const checkWas = POSE_APART.check;
  POSE_APART.check = 1;
  startCount(Boolean(options.canary));
  const lines: string[] = [`${lab.player.cls.id}, every plain pose made by the pose worker and on the page, compared:`];
  try {
    await scenarios(lab, options, lines);
    if (!options.noSit) {
      const { sit } = await import('./sit');
      const compared = POSE_APART_CHECK.compared;
      await sit(lab, { fixture: { gear: options.gear, weapon: options.weapon } });
      lines.push(await partLine('sitting', compared));
    }
    await poseApartSettled();
  } finally {
    POSE_APART.check = checkWas;
    POSE_APART.plant = -1;
    dropPoseApart();
  }
  const { compared, sent, worst, where, workerMs, errors, bodies, hangs } = POSE_APART_CHECK;
  const agree = worst === 0;
  lines.push(`${compared} poses of ${sent} sent, the worker's and the page's `
    + `${agree ? 'the same to the bit' : `apart by ${worst.toExponential(2)} in ${where}`}`);
  if (bodies) {
    const by = [...hangs].sort((a, b) => a - b);
    const at = (share: number) => `${by[Math.floor(share * (by.length - 1))].toFixed(1)} mm`;
    lines.push(`${bodies} of them with his grown body's joints too; what hangs of its clothes apart by ${
      at(0.5)} at the middle pose, `
      + `${at(0.95)} at the 95th of 100, ${at(1)} at most`);
  }
  lines.push(`posing: ${(workerMs / Math.max(1, compared)).toFixed(3)} ms a pose in the worker (its own clock)`);
  if (errors.length) lines.push(`worker errors: ${errors.length}, the first: ${errors[0]}`);
  if (options.canary)
    lines.push(`canary, frame ${CANARY_FRAME}'s pose back moved by 0.01: ${agree ? 'MISSED' : 'caught'}`);
  return { text: lines.join('\n'), problems: problemsOf(Boolean(options.canary), agree) };
}
