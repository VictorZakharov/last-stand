// `lab guardianwake`: what wakes the Deepstone Guardian kneeling behind the stone (round 28, Kenneth: "come close, mini
// bosses dealt with, or shoot him"; src/game/trialFight.ts's `wakesBy`). Each trigger is tried in a trial of its own,
// begun by the stone's card as a player begins one, with the Sentinels held asleep meanwhile: first the hero waits
// far off past the old rule's 32 s (it must sleep on: no clock wakes it), then is stood just outside its reach (it
// sleeps) and just inside (it wakes, said `near`); a shot fired at it from far off, a projectile as a bow's arrow
// flies (it must strike it and wake it, `struck`: asleep it was struck-proof, and every shot passed through it);
// every Sentinel dealt with while he stands far off (`sentinels`). Each must rise into its entrance. Its canary
// plays the old rule (`OLD_WAKE`): nearness and a shot must then wake nothing.
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { Vec3 } from './sceneApi.ts';
import { stand } from './houses';
import { toVillage } from './village';
import { begun, foesOf, kept, leftByTheWayBack, type Seen } from './trialFight';
import { G } from '../../../src/state';
import type { Enemy } from '../../../src/entities/enemy';
import { GUARDIAN_WOKEN, OLD_WAKE, TRIAL_FIGHT, type WokenBy } from '../../../src/game/trialFight';
import { spawnProjectile } from '../../../src/combat/projectiles';
import { hitEnemy } from '../../../src/combat/damage';
import { STONE } from '../../../src/data/houses/trials';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { builtRoom } from './roomFrame';

/** `lab guardianwake`'s options. */
export interface GuardianWakeOptions { canary: boolean }

/** the lab's frames a second */
const FPS = 60;
/** how long he waits far off (s): past the old rule's 32 s after the fight began */
const WAIT_FAR = 36;
/** the most frames a trigger may take to wake it */
const WAKES_WITHIN = 12;
/** how far off he stands for the shot and the Sentinels (m from the Guardian), and the way he stands from the stone
 *  (rad, 0 toward the way in): clear of the stone and the columns on the line to it */
const FAR = { reach: 9, angle: 1.9 };
/** how far either side of its reach he's stood for nearness (m) */
const NEAR_BY = 1;
/** the shot's speed (m/s) and the frames it may fly */
const SHOT = { speed: 30, frames: 120 };

/** What one trigger's trial read. */
interface TriggerRead { line: string; problems: string[] }

/** The Guardian of the trial under way, or null. */
const guardianOf = (): Enemy | null => foesOf('deepstone')[0] ?? null;

/** Whether it still kneels asleep. */
const asleep = (e: Enemy): boolean => e.brain.dormant === 1 && e.action?.name === 'dormant';

/** The Sentinels kept asleep for good, so neither their blows nor their falls stand in for a trigger. */
function sentinelsHeld(): void {
  for (const e of foesOf('sentinel')) e.brain.wakeAt = Infinity;
}

/** He's stood `far` m from the Guardian, on the line from it to the spot `FAR.reach` m from the stone at `FAR.angle`,
 *  facing it. */
async function standOff(lab: Lab, guardian: Enemy, far: number): Promise<void> {
  const out = new Vec3(STONE.x + Math.sin(FAR.angle) * FAR.reach, 0, STONE.z + Math.cos(FAR.angle) * FAR.reach);
  const way = out.clone().sub(guardian.pos).setY(0).normalize();
  const at: [number, number] = [guardian.pos.x + way.x * far, guardian.pos.z + way.z * far];
  await stand(lab, at, Math.atan2(-way.x, -way.z));
}

/** Frames stepped till it's awake, at most `frames`: whether it woke. */
async function woke(lab: Lab, guardian: Enemy, frames: number): Promise<boolean> {
  for (let frame = 0; frame < frames && asleep(guardian); frame++) await lab.step(1, kept);
  return !asleep(guardian);
}

/** Whether it woke by `by` and went into its entrance. */
function wokeAs(guardian: Enemy, by: WokenBy, what: string, problems: string[]): string {
  const said = GUARDIAN_WOKEN.by;
  if (asleep(guardian)) {
    problems.push(`${what}: the Guardian slept on`);
    return `${what}: it slept on`;
  }
  if (said !== by) problems.push(`${what}: it woke, by ${said}, not ${by}`);
  const into = guardian.action?.name ?? 'nothing';
  if (into !== 'wake') problems.push(`${what}: it woke into ${into}, not its entrance`);
  return `${what}: woke by ${said}, ${guardian.action?.name ?? 'no action'}`;
}

/** He waits far off past the old clock (`waitFar`: the canary's old rule would wake it so), then is stood outside its
 *  reach and inside it. */
async function byNearness(lab: Lab, guardian: Enemy, waitFar: boolean): Promise<TriggerRead> {
  const problems: string[] = [];
  if (waitFar) {
    await standOff(lab, guardian, FAR.reach + 4);
    const drawing = lab.drawing;
    lab.drawing = false;
    for (let frame = 0; frame < WAIT_FAR * FPS && asleep(guardian); frame++) await lab.step(1, kept);
    lab.drawing = drawing;
    if (!asleep(guardian)) {
      problems.push(`far off ${WAIT_FAR} s: it woke, by ${GUARDIAN_WOKEN.by}`);
      return { line: `far off ${WAIT_FAR} s: it woke by ${GUARDIAN_WOKEN.by}`, problems };
    }
  }
  await standOff(lab, guardian, TRIAL_FIGHT.wakeNear + NEAR_BY);
  if (await woke(lab, guardian, WAKES_WITHIN)) problems.push(`${TRIAL_FIGHT.wakeNear + NEAR_BY} m off: it woke`);
  await standOff(lab, guardian, TRIAL_FIGHT.wakeNear - NEAR_BY);
  await woke(lab, guardian, WAKES_WITHIN);
  const line = wokeAs(guardian, 'near', `${TRIAL_FIGHT.wakeNear - NEAR_BY} m off`, problems);
  const waited = waitFar ? `far off ${WAIT_FAR} s: asleep; ` : '';
  return { line: `${waited}${TRIAL_FIGHT.wakeNear + NEAR_BY} m off: asleep; ${line}`, problems };
}

/** A shot fired at it from far off, as a bow's arrow flies, dealing a skill's hit where it strikes. */
async function byShot(lab: Lab, guardian: Enemy): Promise<TriggerRead> {
  const problems: string[] = [];
  await standOff(lab, guardian, FAR.reach);
  const from = G.player.pos.clone().setY(1.4);
  const dir = guardian.pos.clone().setY(1.4).sub(from).normalize();
  const skill = G.player.skillAt(SKILL_KEYS[0])!.def;
  let struck = false;
  const shot = spawnProjectile({
    pos: from, dir, speed: SHOT.speed, radius: 0.2, life: 3, color: 0xffffff, by: G.player, swept: true,
    onHit: (target) => {
      if (target !== guardian) return;
      struck = true;
      hitEnemy(guardian, 10, { by: G.player, skill, type: 'physical', from });
    },
  });
  for (let frame = 0; frame < SHOT.frames && shot.alive && !struck; frame++) await lab.step(1, kept);
  if (!struck) problems.push('the shot passed it by');
  await woke(lab, guardian, WAKES_WITHIN);
  const line = wokeAs(guardian, 'struck', 'a shot from far off', problems);
  return { line: `${line}, the shot ${struck ? 'struck it' : 'passed it by'}`, problems };
}

/** Every Sentinel dealt with while he stands far off. */
async function bySentinels(lab: Lab, guardian: Enemy): Promise<TriggerRead> {
  const problems: string[] = [];
  await standOff(lab, guardian, FAR.reach + 4);
  const sentinels = foesOf('sentinel');
  for (const [n, e] of sentinels.entries()) {
    e.takeDamage(e.maxLife * 4);
    await lab.step(1, kept);
    const last = n === sentinels.length - 1;
    if (!last && !asleep(guardian)) problems.push(`${n + 1} Sentinels down: it woke`);
  }
  await woke(lab, guardian, WAKES_WITHIN);
  return { line: wokeAs(guardian, 'sentinels', `all ${sentinels.length} Sentinels down`, problems), problems };
}

/** One trial begun, its Sentinels held asleep, `trigger` tried on its Guardian, then left by the way back. */
async function trial(lab: Lab, seen: Seen, label: string, trigger: (guardian: Enemy) => Promise<TriggerRead>,
  ): Promise<TriggerRead | null> {
  if (!await begun(lab, seen)) return null;
  sentinelsHeld();
  const guardian = guardianOf();
  if (!guardian) {
    seen.problems.push(`${label}: no Guardian in the Deep`);
    return null;
  }
  if (!asleep(guardian)) seen.problems.push(`${label}: the Guardian wasn't kneeling as the fight began`);
  if (guardian.invulnerable && !OLD_WAKE.on) seen.problems.push(`${label}: asleep, the Guardian is struck-proof`);
  const read = await trigger(guardian);
  seen.moments.push(await lab.screen(`guardian-wake-${label}`, [`${label}: ${read.line}`]));
  await leftByTheWayBack(lab, seen);
  return read;
}

/** The canary: the old rule played, nearness and a shot waking nothing. */
async function canaryRun(lab: Lab, seen: Seen): Promise<void> {
  OLD_WAKE.on = true;
  try {
    const near = await trial(lab, seen, 'canary-near', (guardian) => byNearness(lab, guardian, false));
    const shot = await trial(lab, seen, 'canary-shot', (guardian) => byShot(lab, guardian));
    const missed = [near, shot].filter((read) => read && !read.problems.length).length;
    seen.lines.push(`canary (the old rule): ${near?.line ?? 'not run'}; ${shot?.line ?? 'not run'}`);
    if (missed || !near || !shot) {
      seen.problems.push('canary missed: the old rule read as waking by nearness or a shot');
    } else {
      seen.lines.push('canary caught: under the old rule nearness and a shot woke nothing');
    }
  } finally {
    OLD_WAKE.on = false;
  }
}

/** Each trigger tried in a trial of its own (and the canary's). */
export async function guardianWake(lab: Lab, options: GuardianWakeOptions): Promise<Report> {
  await toVillage(lab);
  if (!builtRoom('trials')) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const seen: Seen = { lines: [], problems: [], moments: [] as Pictured[] };
  await intoChamber(lab);
  const tries: [string, (guardian: Enemy) => Promise<TriggerRead>][] = [
    ['near', (guardian) => byNearness(lab, guardian, true)],
    ['shot', (guardian) => byShot(lab, guardian)],
    ['sentinels', (guardian) => bySentinels(lab, guardian)],
  ];
  for (const [label, trigger] of tries) {
    const read = await trial(lab, seen, label, trigger);
    if (!read) continue;
    seen.lines.push(read.line);
    seen.problems.push(...read.problems);
  }
  if (options.canary) await canaryRun(lab, seen);
  return { text: seen.lines.join('\n'), problems: seen.problems, moments: seen.moments };
}
