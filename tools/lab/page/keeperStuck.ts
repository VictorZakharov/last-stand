// The keeper's day with a hero stood in each of his narrow ways in turn, for `lab tavern`: never standing still on a
// walk for long, never put back at his stand; the canary's wall across his way in must be caught and put him back
// (Kenneth's notes, #704: "Got stuck while walking back").
import { Node, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { BAR, BAR_STOOL_X, BAR_STOOLS, MUG_COUNT } from '../../../src/data/tavern';
import { KEEPER_STUCK, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { mulberry } from '../../../src/util';
import type { Stepper } from './takeAle';
import type { Found } from './keeperKit';

/** his walks: the longest he may stand still on one (s) */
export const STILL_MOST = 3;
const RATE = 60;

/** where he's sent before the canary's wall drops, before the bar (room m), and how long he's given to come (frames) */
// (before the bar by its end, clear of the stools: between bar stools 3 and 4 his ways never reached it, and the wall
// never stood in his way in, round 8)
/** his jobs with a mug left about */
const CLEARING = new Set(['clear', 'shelve', 'wash for ale']);
const WALL_FROM = { x: BAR.x - BAR.half - 1.5, z: BAR.to + 0.6, facing: Math.PI / 2 }, WALL_FROM_IN = 1800;

/** His day with a hero stood in each of his narrow ways in turn, and his tasks broken into at seeded random frames
 *  (ale asked, a task set): the longest he stood still on a walk, and how often he was put back at his stand. With the
 *  canary's wall across his way in behind the bar, both must show it. */
export async function stuckRuns(tv: TavernKeeper, run: Stepper, roomOf: () => Node, forget: () => void,
  wall: boolean): Promise<Found> {
  const lines: string[] = [], problems: string[] = [];
  const random = mulberry(704);
  const resetsWere = KEEPER_STUCK.resets;
  const parks: { name: string; at: [number, number] }[] = wall ? [{ name: 'by the door', at: [-4.6, 3.3] }] : [
    { name: "at the bar's end, in the room", at: [BAR.x - 0.2, BAR.to + 0.55] },
    { name: "at the bar's end, behind it", at: [BAR.x + 0.75, BAR.to + 0.6] },
    { name: 'between the tables', at: [-1.6, 0.7] },
    { name: 'by the door', at: [-4.6, 3.3] },
    ...BAR_STOOLS.map((z, i) => ({ name: `on bar stool ${i + 1}'s spot`, at: [BAR_STOOL_X, z] as [number, number] })),
  ];
  let longest = 0, longestAt = '';
  /** the walks he was sent on, in turn (said with the canary's wall: what came after his stall) */
  const walks: string[] = [];
  // (the cask's with the hero by the door, away from the bar: stood by it, he attends him and wipes nothing)
  const tasks = ['smallTable', 'longTable', 'sweep', 'cask', 'stoke', 'wipeBar'];
  // (with the canary's wall, he's sent out before the bar first and the wall dropped behind him, then set to wipe the
  // bar, his way in across it: taken from wherever his day left him, he was behind the bar already as it dropped, and
  // it never stood in his way, Bertram's round 6)
  if (wall) {
    // (a talk with him left open by the E checks before shut first: open, it calls him back to the tap from his hop)
    document.querySelector<HTMLButtonElement>('#talk:not(.hidden) .tk-close')?.click();
    // (and every mug cleared first: one left about from the checks before broke his hop off at once, a job of its own,
    // and he went on to his next task behind the bar, round 8)
    for (let f = 0; f < WALL_FROM_IN && (tv.mugs.left().length || CLEARING.has(tv.doing().job)); f++)
      await run(1, () => ({}));
    tv.hop(WALL_FROM);
    for (let f = 0; f < WALL_FROM_IN && tv.doing().step !== 'hop wait'; f++) await run(1, () => ({}));
    if (tv.doing().step !== 'hop wait')
      problems.push(
        `in his way: he never came out before the bar for the canary's wall (${tv.doing().job}: ${tv.doing().step}; ${
          tv.doing().where
        })`
      );
  }
  KEEPER_STUCK.wall = wall;
  try {
    for (const park of parks) {
      G.player.walkTo = null;
      G.player.place(roomOf().localToWorld(new Vec3(park.at[0], 0, park.at[1])), 0);
      // (each task in turn, so every one is walked to with a hero in a way: the cask's among them; the bar's with the
      // canary's wall, behind it)
      tv.setTask(wall ? 'wipeBar' : tasks[parks.indexOf(park) % tasks.length]);
      forget();
      // (no progress on a walk: his way's end come no nearer, whether he stands or walks to and fro)
      let still = 0, best = Infinity, goalWas = '';
      // (where he was each quarter second, said with his longest stall: what he did meanwhile)
      const trail: string[] = [];
      for (let f = 0; f < (wall ? WALL_PARK : PARK_FOR); f++) {
        // (his work broken into now and then: ale asked, or another task set; not against the canary's wall, where each
        // new walk would start his watch again before it put him back)
        const roll = random();
        if (!wall && roll < 0.002) tv.serve(G.player);
        else if (!wall && roll < 0.004) tv.setTask(tasks[Math.floor(random() * tasks.length)]);
        await run(1, () => ({}));
        const d = tv.doing();
        const goalNow = d.goal ? d.goal.join(',') : '';
        if (goalNow !== goalWas) {
          goalWas = goalNow;
          best = Infinity;
          still = 0;
          walks.push(
            `${(f / RATE).toFixed(1)} s ${d.job}: ${d.step}` +
            `${d.goal ? ` to ${d.goal.map(v => v.toFixed(2)).join(', ')}` : ''}`
          );
        }
        if (d.goal) {
          // (along his way, as his own watch reads it: round the bar's end it leads away from where it ends a while)
          const left = d.wayLeft;
          if (left < best - 0.1 || left < 0.1) {
            best = Math.min(best, left);
            still = 0;
          } else still++;
        } else still = 0;
        if (f % TRAIL_EVERY === 0) {
          const at = tv.keeper()?.root.position;
          trail.push(`${(f / RATE).toFixed(2)}s ${d.step || '-'} ${at ? `${at.x.toFixed(2)},${at.z.toFixed(2)}` : '-'} `
            + `facing ${d.facing.toFixed(2)} left ${d.wayLeft.toFixed(2)}`);
          if (trail.length > TRAIL_MOST) trail.shift();
        }
        if (still > longest) {
          longest = still;
          longestAt = `${park.name}: ${d.job}: ${d.step}, ${d.where}; his last ${
            (TRAIL_MOST * TRAIL_EVERY) / RATE
          } s: ${
            trail.join(' | ')
          }`;
        }
      }
    }
  } finally {
    KEEPER_STUCK.wall = false;
  }
  const resets = KEEPER_STUCK.resets - resetsWere;
  lines.push(
    `in his way: a hero in his way (${parks.length} places${
      wall ? ", the canary's wall" : ''
    }): the longest he got no nearer on a walk ${
      (longest / RATE).toFixed(1)
    } s (${
      longestAt
    }), put back at his stand ${
      resets
    } times${
      resets ? ` (the last: ${KEEPER_STUCK.lastReset})` : ''
    }`
  );
  if (wall) lines.push(`in his way: with the canary's wall his walks were: ${walks.slice(-8).join('; ')}`);
  if (longest / RATE > STILL_MOST)
    problems.push(
      `in his way: he was stuck: no nearer on a walk for ${(longest / RATE).toFixed(1)} s (${longestAt})`
    );
  if (resets) problems.push(`in his way: he was put back at his stand ${resets} times (${KEEPER_STUCK.lastReset})`);
  // (put back, every mug still counted and none in the air: the room left as it should be)
  const counts = tv.mugs.counts();
  if (counts.total !== MUG_COUNT)
    problems.push(
      `in his way: after his walks with a hero in his way, ${counts.total} of ${MUG_COUNT} mugs counted`
    );
  forget();
  return { lines, problems };
}
const PARK_FOR = 12 * RATE;
/** his trail said with a stall: a point every `TRAIL_EVERY` frames, the last `TRAIL_MOST` of them */
const TRAIL_EVERY = 15, TRAIL_MOST = 20;
/** with the canary's wall, long enough for his watch to put him back at his stand (`KEEPER_STUCK.resetAfter`) */
const WALL_PARK = 30 * RATE;
