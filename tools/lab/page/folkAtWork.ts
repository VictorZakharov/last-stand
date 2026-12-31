// `lab folkheads --work`: Bertram and Odo in the bodies made for them, each through his jobs, watched for what his
// clothes are told of a chair. They sit nowhere but at their chess boards, so at work there is none: guessed from how
// low his hips were, one was put under Odo each time he lowered himself to his crate; his apron, up on his thighs,
// happened to clear it. Each is pictured from four sides once he's down.
import { Vec3 } from './sceneApi.ts';
import type { FolkHeadsOptions } from './folkHeads';
import type { Lab, Pictured, Report } from './lab';
import type { SatOn, Worn } from '../../../src/entities/models/person/worn';
import { enterRoom } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { type Him, FOLK, pictured } from './folkBodies';
import { builtRoom } from './roomFrame';
import { wearGrown } from './wearGrown';

/** the jobs each lowers himself for, first */
const JOBS = {
  bertram: ['stoke', 'cask', 'sweep', 'longTable'],
  odo: ['stock'],
} as const;
type Worker = keyof typeof JOBS;
/** how long each job is watched (frames) */
const WATCHED = { bertram: 700, odo: 1500 };
/** who lowers himself far enough for a chair to have been guessed: Bertram's hips stay over 90% of their height */
const LOWERS_HIMSELF: Worker = 'odo';
/** down: his hips under this much of their height stood, for so many frames */
const DOWN = { share: 0.8, frames: 20 };
/** the canary's chair: its top's height, its half width and half depth (m) */
const PLANTED = { top: 0.46, wide: 0.25, deep: 0.24 };

/** What the lab sends each to his jobs by. */
interface Sent { setTask?(job: string): void; life?: { force(job: string): void } }

/** `who` sent to `job` by his own day. */
function sentTo(who: Worker, job: string, him: Him & Sent): void {
  if (who === 'bertram') {
    const tavern = (builtRoom('tavern') as unknown as { tavern(): Required<Pick<Sent, 'setTask'>> }).tavern();
    tavern.setTask(job);
    return;
  }
  him.life!.force(job);
}

/** A chair under `him` where he stands: the canary's. */
function chairUnder(him: Him): SatOn {
  const at = him.root.getWorldPosition(new Vec3());
  return [at.x, PLANTED.top, at.z, 0, PLANTED.wide, PLANTED.deep];
}

/** What was seen of one of them through his jobs. */
interface Seen { lowest: number; down: number; told: number; jobs: Set<string>; moments: Pictured[] }

/** `who` through one of his jobs, what's seen of it added to `seen`. */
async function watched(lab: Lab, who: Worker, job: string, him: Him, canary: boolean, seen: Seen): Promise<void> {
  const body = him.worn.real!.body!;
  const { hips, P: { hipY: stood } } = body['him'].joints;
  const at = new Vec3();
  let held = 0;
  sentTo(who, job, him);
  for (let frame = 0; frame < WATCHED[who]; frame++) {
    if (canary) him.worn.satOn = chairUnder(him);
    await lab.step(1);
    const floor = him.root.getWorldPosition(at).y;
    const share = (hips.getWorldPosition(at).y - floor) / stood;
    seen.lowest = Math.min(seen.lowest, share);
    held = share < DOWN.share ? held + 1 : 0;
    if (held) seen.down++;
    if (body.seat[4] > 0) {
      seen.told++;
      seen.jobs.add(job);
    }
    if (held !== DOWN.frames || seen.moments.length) continue;
    him.root.getWorldPosition(at);
    const ahead = new Vec3(0, 0, 1).transformDirection(him.root.matrixWorld);
    seen.moments.push(pictured(lab, at, Math.atan2(ahead.x, ahead.z), `${who}-down at ${job}`));
  }
  him.worn.satOn = null;
}

/** Each of them, or one. */
export async function folkAtWork(lab: Lab, options: FolkHeadsOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  for (const [who, jobs] of Object.entries(JOBS) as [Worker, readonly string[]][]) {
    if (options.who && options.who !== who) continue;
    const { room, of } = FOLK[who];
    if (G.arena.room !== room) enterRoom(room);
    await lab.until(() => G.arena.room === room, 900, `${room} never opened`);
    await lab.step(30);
    const him = (builtRoom(room) as unknown as Record<string, () => Him & { worn: Worn }>)[of]();
    lines.push(await wearGrown(lab, who, him.worn, problems, true) ?? `${who}: no head is grown here`);
    if (!him.worn.real?.body) {
      problems.push(`${who} has no body of his own here: nothing was read`);
      continue;
    }
    const seen: Seen = { lowest: 1, down: 0, told: 0, jobs: new Set(), moments: [] };
    G.player.obj.visible = false;
    for (const job of jobs) await watched(lab, who, job, him, options.canary, seen);
    G.player.obj.visible = true;
    moments.push(...seen.moments);
    lines.push(
      `${who} at ${jobs.join(', ')}: his hips at ${(100 * seen.lowest).toFixed(0)}% of their height at the lowest, ` +
        `down in ${seen.down} frames, his clothes told of a chair in ${seen.told}`
    );
    const found = seen.told > 0;
    if (!seen.down && who === LOWERS_HIMSELF) problems.push(`${who} never lowered himself: nothing was read`);
    if (options.canary && !found && seen.down)
      problems.push(`the canary: a chair put under ${who} at work went unseen`);
    if (!options.canary && found) {
      problems.push(
        `${who}'s clothes are told of a chair he hasn't got, in ${seen.told} frames of ${[...seen.jobs].join(', ')}`
      );
    }
  }
  return { text: lines.join('\n'), problems, moments };
}
