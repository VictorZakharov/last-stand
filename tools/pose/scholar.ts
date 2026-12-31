// The library's scholar on the pose studio's page: Brother Hollis sent on one of his rounds in his library alone,
// and the moments of it pictured from any side of his table. `npm run lab -- scholarday` reads his numbers, with no
// picture.
import { Vec3 } from '../../src/engine/api/index.ts';
import type { Scholar } from '../../src/entities/models/scholar';
import type { Rounds } from '../../src/world/scholarRounds';
import { placeLife } from '../../src/net/placeLife';
import { G } from '../../src/state';
import { atHisHands, facingOf, load, roomAlone, shoot, type Part } from './looking';

/** where the hero stands, off the door and clear of his ways (room m) */
const AWAY = [1.6, 2.5];
/** the frames he's given to be sat at his table before a round, and then to come to the beat asked for */
const COMES_IN = 6000;
/** how fast a view of his hands comes round after him as he turns (a share of what's left, a second) */
const COMES_ROUND = 1.8;
/** what's looked at close up: his joint (none, where he stands), how far over it, how far off the eye is and how near
 *  him the picture begins (m) */
const CLOSE_ON: Record<string, { joint: string | null; up: number; far?: number; cleared?: number }> = {
  legs: { joint: null, up: 0.45, far: 1.8, cleared: 0.9 },
  left: { joint: 'handL', up: 0 }, right: { joint: 'handR', up: 0 },
};

/** Requested library task and staging. */
export interface ScholarAsked {
  /** the round he's sent on (`browse`, `keep`...), the beat of it that's pictured first, and frames into that beat */
  task: string;
  from: string;
  after: number;
  seconds: number;
  views: string[];
  moments?: number[];
  film?: number;
  /** tunable values of his code set for this play alone (`tunable`, src/core/tuning.ts) */
  sets: { path: string; value: number[] }[];
  /** a part of his looked at close up (`legs`, his `left` or `right` hand) */
  near?: string;
  /** what's pictured is played on frames of uneven lengths, `lab scholarday`'s, from this one of them (0 to 3) */
  uneven?: number;
}

/** The scholar’s performance and measurements. */
export interface ScholarPlayed {
  pictures: Record<string, string[]>;
  /** each beat he was at, and when it began (s from the first picture) */
  steps: { at: number; step: string }[];
  read: string[];
}

interface Room {
  update: (dt: number, t: number) => void;
  cutAway: (eye: Vec3, whole: boolean) => void;
  group: { localToWorld: (at: Vec3) => Vec3 };
  folk: () => Scholar;
  rounds: () => Rounds;
}

let staged: Promise<{ room: Room; frame: number }> | null = null;

/** His library alone, him sat in it (once a page). */
async function library(): Promise<{ room: Room; frame: number }> {
  // (what's tuned is named as its module loads, and is set before he's built)
  await load('/src/world/scholarRounds.ts');
  placeLife.enter('library');
  const { room, frame } = await roomAlone('library');
  G.player.place(room.group.localToWorld(new Vec3(AWAY[0], 0, AWAY[1])), Math.PI);
  return { room, frame };
}

/** What `asked` says, played and pictured, its values set for that long. */
export async function playScholar(asked: ScholarAsked): Promise<ScholarPlayed> {
  const { room, frame } = await (staged ??= library());
  const were = asked.sets.map(({ path }) => ({ path, value: window.__tuned!(path) }));
  for (const { path, value } of asked.sets) window.__tune!(path, value);
  try {
    return await played(asked, room, frame);
  } finally {
    for (const { path, value } of were) window.__tune!(path, value);
  }
}

async function played(asked: ScholarAsked, room: Room, frame: number): Promise<ScholarPlayed> {
  const scholar = room.folk();
  const rounds = room.rounds();
  const step = (dt = frame): void => {
    G.time += dt;
    // (his rounds go on by the place's own time, stepped before its room as the arena does: unstepped, he sat on)
    placeLife.step(dt);
    room.update(dt, G.time);
  };
  // (home from the round the play before left him on, and none of his own begun)
  rounds.hold = true;
  for (let k = 0; k < COMES_IN && scholar.act.sit < 1; k++) step();
  step();
  if (asked.task === 'restock' && !rounds.gaps) {
    // (a book goes back to its shelf only once one is off it: he keeps one first)
    const kept = (): boolean => rounds.gaps > 0 && scholar.act.sit === 1 && rounds.doing === 'reading at his table';
    rounds.hold = false;
    rounds.begin('keep');
    for (let k = 0; k < COMES_IN && !kept(); k++) step();
    rounds.hold = true;
    step();
  }
  rounds.hold = false;
  rounds.begin(asked.task as Parameters<Rounds['begin']>[0]);
  for (let waited = 0; rounds.doing !== asked.from; waited++) {
    if (waited > COMES_IN) throw new Error(`he never came to "${asked.from}" of ${asked.task}`);
    step();
  }
  for (let k = 0; k < asked.after; k++) step();
  return pictured(asked, scholar, room, rounds, { lengths: await lengthsOf(asked, frame), step });
}

/** The lengths of the frames pictured (s), in turn. */
async function lengthsOf({ uneven }: ScholarAsked, frame: number): Promise<readonly number[]> {
  if (uneven === undefined) return [frame];
  const { UNEVEN } = await load('/tools/lab/page/scholarRounds.ts');
  return UNEVEN.map((_: number, k: number) => UNEVEN[(k + uneven) % UNEVEN.length]);
}

/** The part of his called `name`, or none. */
function partOf(scholar: Scholar, name?: string): Part | undefined {
  if (!name) return undefined;
  const part = CLOSE_ON[name];
  if (!part) throw new Error(`nothing of his is called ${name} (${Object.keys(CLOSE_ON).join(', ')})`);
  const joint = part.joint ? scholar.root.getObjectByName(`scholar ${part.joint}`)! : scholar.root;
  return { ...part, joint };
}

/** The moments asked for, from the sides of his table, as he comes to it from any way; his hands, from beside him. */
async function pictured(asked: ScholarAsked, scholar: Scholar, room: Room, rounds: Rounds,
  { lengths, step }: { lengths: readonly number[]; step: (dt: number) => void }): Promise<ScholarPlayed> {
  const pictures: Record<string, string[]> = Object.fromEntries(asked.views.map((view) => [view, []]));
  const steps: ScholarPlayed['steps'] = [];
  const left = [...(asked.moments ?? [])].sort((a, b) => a - b);
  const near = partOf(scholar, asked.near);
  let facing = facingOf(scholar.root);
  const comeRound = (dt: number): void => {
    const off = facingOf(scholar.root) - facing;
    facing += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, COMES_ROUND * dt);
  };
  const pictureNow = async (): Promise<void> => {
    for (const view of asked.views) {
      const from = atHisHands(view) ? facing : 0;
      pictures[view].push(await shoot({ root: scholar.root, room }, view, from, near));
    }
  };
  let filmed = 0;
  for (let k = 0, at = 0; at <= asked.seconds + 1e-6; k++) {
    if (steps.at(-1)?.step !== rounds.doing) steps.push({ at, step: rounds.doing });
    // (a film's pictures come at its own pace, a long frame shown for as many of them as it lasts)
    for (; asked.film && at >= filmed / asked.film - 1e-6; filmed++) await pictureNow();
    if (!asked.film && left.length > 0 && at >= left[0] - 1e-6) {
      left.shift();
      await pictureNow();
    }
    const dt = lengths[k % lengths.length];
    step(dt);
    comeRound(dt);
    at += dt;
  }
  return { pictures, steps, read: [] };
}
