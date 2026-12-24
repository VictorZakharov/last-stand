// What `lab tavern` reads of the bar's call (Kenneth's notes on the keeper): a hero given an ale stood at the bar calls
// him no longer, a talk opened with him does ("Opening the talk menu with him should: that alone is his sign").
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { KEEPER_CALLS, keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { PLACES, WALK } from '../../../src/data/tavern';
import { villageObject } from '../../../src/game/village';
import { tavernLink } from '../../../src/net/tavernLink';
import type { Stepper } from './takeAle';

const RATE = 60;
/** the bar's call: how long he's watched not coming for a served hero at the bar, and given to let the bar go (frames) */
const NOT_CALLED_FOR = 6 * RATE, SETTLE_IN = 10 * RATE;
/** a talk opened, how soon he must have left his work for it, and what he's given besides his way at his pace: his turn
 *  to it, setting off, and squaring to the bar (frames). (Given 8 s from wherever he was, he failed for being 7.5 m off,
 *  come to the bar in 8.3 s without a stop, and could have dawdled over a short way, #1689.) */
const HEARD_IN = 0.5 * RATE, BESIDES_HIS_WAY = 2.5 * RATE;
/** how long he's watched waiting there */
const WAITS_FOR = 1.5 * RATE;

/** What a fixture gives `lab tavern`. */
export interface Found { lines: string[]; problems: string[]; moments: Pictured[] }

/** The bar's call once he's served this hero: stood at the bar he calls him no longer, a talk opened does. `shots`:
 *  the two moments pictured as the player sees them. */
export async function barCalls(tv: TavernKeeper, run: Stepper, lab: Lab | null, canary = false): Promise<Found> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const me = tavernLink.self() || 'me';
  if (!tv.served().includes(me)) {
    problems.push(`bar call: the hero was never counted served (served: ${tv.served().join(', ') || 'none'})`);
    return { lines, problems, moments };
  }
  keeperTalk.talking = false;
  standAtBar();
  // (his minding of the bar from before let go first, and a mug in his hand put away, which nothing calls him from: in
  // the canary's run he shelved one for the whole of the watch, and the plant went unseen)
  const minding = () => ['attend', 'clear', 'shelve'].includes(tv.doing().job);
  for (let settled = 0; settled < SETTLE_IN && minding(); settled++) await run(1, () => ({}));
  if (tv.doing().job === 'attend') problems.push('bar call: he never left the bar with a served hero stood at it');
  let came = 0, cameAt = '';
  const jobs = new Set<string>();
  for (let f = 0; f < NOT_CALLED_FOR; f++) {
    await run(1, () => ({}));
    const d = tv.doing();
    jobs.add(d.job);
    if (d.job === 'attend' && !came++) cameAt = `${(f / RATE).toFixed(1)} s on, ${d.step}`;
  }
  if (lab) moments.push(await lab.screen('50-served-at-the-bar', ['a hero already given his ale stood at the bar: he goes on with his work']));
  lines.push(`bar call: a served hero at the bar for ${NOT_CALLED_FOR / RATE} s: ${came ? `he came to the bar (${cameAt})` : 'he went on with his work'} (${[...jobs].join(', ')})`);
  if (came) problems.push(`bar call: a served hero stood at the bar called him back to it (${cameAt})`);
  // (the canary's: the talk unheard, from his work again as the served hero's canary had him at the bar)
  if (canary) {
    KEEPER_CALLS.servedCalls = false;
    KEEPER_CALLS.talkUnheard = true;
    for (let f = 0; f < SETTLE_IN && tv.doing().job === 'attend'; f++) await run(1, () => ({}));
  }
  // (the talk opened: he comes, by the shortest way at his pace)
  const root = tv.keeper()!.root, from = root.parent!.worldToLocal(root.getWorldPosition(new Vec3()));
  const way = lengthOf([from.x, from.z], tv.way([from.x, from.z], [PLACES.tap.x, PLACES.tap.z]));
  const given = Math.round(way / WALK.speed * RATE + BESIDES_HIS_WAY);
  keeperTalk.talking = true;
  let at = -1, heard = -1;
  for (let f = 0; f < given && at < 0; f++) {
    await run(1, () => ({}));
    if (heard < 0 && tv.doing().job === 'attend') heard = f;
    if (tv.doing().step === 'attend') at = f;
  }
  if (at >= 0) await run(WAITS_FOR, () => ({}));
  if (lab) moments.push(await lab.screen('51-talk-calls-him', ['the talk with him opened: he comes to the bar']));
  keeperTalk.talking = false;
  KEEPER_CALLS.talkUnheard = false;
  const off = `${way.toFixed(1)} m off, given ${(given / RATE).toFixed(1)} s`;
  lines.push(`bar call: the talk opened, ${off}: ${at < 0 ? 'he NEVER came to the bar' : `at the bar in ${(at / RATE).toFixed(1)} s`}`);
  if (heard < 0 || heard > HEARD_IN) problems.push('bar call: a talk opened with him left him at his work');
  if (at < 0) problems.push(`bar call: a talk opened with him never brought him to the bar (${tv.doing().job}: ${tv.doing().step}, ${off})`);
  return { lines, problems, moments };
}

/** How long a way is, from `from` through its points (m) */
function lengthOf(from: readonly [number, number], points: readonly (readonly [number, number])[]): number {
  let long = 0, [x, z] = from;
  for (const [toX, toZ] of points) {
    long += Math.hypot(toX - x, toZ - z);
    [x, z] = [toX, toZ];
  }
  return long;
}

/** The hero stood before the tap at the bar, facing the keeper's stand there. */
function standAtBar(): void {
  const him = villageObject('keeper')!;
  G.player.walkTo = null;
  G.player.place(new Vec3(him.stand[0], 0, him.stand[1]), Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
}
