// What `lab tavern` reads of the bar's call (Kenneth's notes on the keeper): a hero given an ale stood at the bar calls
// him no longer, and a talk opened with him is answered from wherever he is (from the owner: "he will respond from
// wherever he is").
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { KEEPER_CALLS, keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { PLACES } from '../../../src/data/tavern';
import { villageObject } from '../../../src/game/village';
import { tavernLink } from '../../../src/net/tavernLink';
import type { Stepper } from './takeAle';

const RATE = 60;
/** the bar's call: how long he's watched not coming for a served hero at
 * the bar, and given to let the bar go (frames) */
const NOT_CALLED_FOR = 6 * RATE, SETTLE_IN = 10 * RATE;
/** a talk opened away from the tap (m): how long he's given to stop and
 * turn (frames; a mug's step ended first), how far
 *  he may go on and how far off the hero he may face (m, rad) */
const AWAY_FROM_TAP = 0.8, HEARD_IN = 3 * RATE, STAYS_WITHIN = 0.6, FACES_WITHIN = 0.4;

/** What a fixture gives `lab tavern`. */
export interface Found { lines: string[]; problems: string[]; moments: Pictured[] }

/** The bar's call once he's served this hero: stood at the bar he calls him no longer, and a talk
 *  opened has him stay where he is, turned to the hero. `shots`:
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
  if (lab)
    moments.push(
      await lab.screen('50-served-at-the-bar', [
        'a hero already given his ale stood at the bar: he goes on with his work',
      ])
    );
  lines.push(
    `bar call: a served hero at the bar for ${NOT_CALLED_FOR / RATE} s: ` +
    `${came ? `he came to the bar (${cameAt})` : 'he went on with his work'} (${[...jobs].join(', ')})`
  );
  if (came) problems.push(`bar call: a served hero stood at the bar called him back to it (${cameAt})`);
  // (the canary's: the talk unheard, from his work again as the served hero's canary had him at the bar)
  if (canary) {
    KEEPER_CALLS.servedCalls = false;
    KEEPER_CALLS.talkUnheard = true;
    for (let f = 0; f < SETTLE_IN && tv.doing().job === 'attend'; f++) await run(1, () => ({}));
  }
  // (the talk opened off at his work: he answers from there)
  const root = tv.keeper()!.root;
  const placeNow = () => root.parent!.worldToLocal(root.getWorldPosition(new Vec3()));
  const offTap = () => Math.hypot(placeNow().x - PLACES.tap.x, placeNow().z - PLACES.tap.z);
  for (let f = 0; f < SETTLE_IN && offTap() < AWAY_FROM_TAP; f++) await run(1, () => ({}));
  const met = placeNow();
  keeperTalk.talking = true;
  await run(HEARD_IN, () => ({}));
  const moved = Math.hypot(placeNow().x - met.x, placeNow().z - met.z);
  const hero = root.parent!.worldToLocal(G.player.pos.clone()).sub(placeNow());
  const off = Math.abs(
    Math.atan2(
      Math.sin(Math.atan2(hero.x, hero.z) - root.rotation.y),
      Math.cos(Math.atan2(hero.x, hero.z) - root.rotation.y)
    )
  );
  if (lab)
    moments.push(
      await lab.screen('51-talk-where-he-is', ['the talk with him opened: he stays and turns to the hero'])
    );
  keeperTalk.talking = false;
  KEEPER_CALLS.talkUnheard = false;
  lines.push(
    `bar call: the talk opened, he went ${moved.toFixed(2)} m on and faces ${off.toFixed(2)} rad off the hero`
  );
  if (moved > STAYS_WITHIN || off > FACES_WITHIN) {
    problems.push(`bar call: a talk opened with him left him at his work (${tv.doing().job}: ${tv.doing().step})`);
  }
  return { lines, problems, moments };
}

/** The hero stood before the tap at the bar, facing the keeper's stand there. */
function standAtBar(): void {
  const him = villageObject('keeper')!;
  G.player.walkTo = null;
  G.player.place(
    new Vec3(him.stand[0], 0, him.stand[1]),
    Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1])
  );
}
