// `lab insights --beside`: Brother Hollis's take of a shelf book and a hero's, side by side at the same moments of
// it, Hollis on the left and the hero on the right, from the same camera at the same distance off each one's hands.
// From Kenneth's "I want EXACT animation from Hollis, not similar": a row a moment (at the case, the reach, the grip,
// the pull, the opening, the read, the book shut and the put-back), each a time into one of his rounds' beats
// (`doing`, world/scholarRounds.ts), which the hero's reader runs by the same code. The hero takes his book at the
// spot Hollis took his from, so the case behind both is alike.
import type { Lab, Pictured } from './lab';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { goTo } from '../../../src/game/village';
import { studying } from '../../../src/game/study';
import { heroSlots, readerOf, sourcePlant, standWorld } from '../../../src/game/studyBooks';
import { shelfClaims } from '../../../src/world/shelfSlots';
import { study } from '../../../src/world/studyBooks';
import { handsOf, turnedTo, worldYaw } from './insightsFilm';

/** A moment pictured on both: its name on the sheet, the beat it falls in and how far into it (s). */
export interface Moment { name: string; beat: string; at: number }

/** The moments, in the take's order. Hollis turns no page and shuts no book by a move of his own: his read is the
 *  open book held, shut again as the read ends (`readStanding`), so the read and the first frame of the put-back
 *  stand in their places. The take's own steps are timed by his `BEAT` (reach 1.0 s, tip 0.5, grasp 0.8, pull 0.6). */
export const MOMENTS: readonly Moment[] = [
  // (his turn to the case is the end of his walk to it, `walking to a case`, the hero's a beat of its own: both look
  // for the book once turned to it)
  { name: 'at the case', beat: 'looking for a book', at: 0.3 },
  { name: 'reach', beat: 'taking a book from the shelf', at: 0.8 },
  { name: 'grip', beat: 'taking a book from the shelf', at: 2.2 },
  { name: 'pull out', beat: 'taking a book from the shelf', at: 2.8 },
  { name: 'open', beat: 'opening a book', at: 0.9 },
  { name: 'read', beat: 'reading a book standing', at: 2 },
  { name: 'shut', beat: 'putting a book back', at: 0.2 },
  { name: 'put back', beat: 'putting a book back', at: 2 },
];
/** the one view both are pictured from (from his right, turned round each one's facing: over the shoulder his body
 *  hid both hands at the case), and how far off (m) */
const VIEW = 'right';
const DISTANCE = 2.4;
/** frames stepped between two looks at the beat (0.05 s), the most a take is followed for, and the most Hollis is
 *  waited for to sit at his table, where his browse begins */
export const STEP = 3;
const MOST = 60 * 60;
const HOLLIS_SEATED = 6000;

/** A taker's beat now and the frames he's been in it, followed frame to frame. */
export class BeatClock {
  beat = '';
  frames = 0;

  /** The beat now: the time in it counted on, or from 0 for a new one. */
  follow(doing: string): void {
    if (doing === this.beat) {
      this.frames += STEP;
      return;
    }
    this.beat = doing;
    this.frames = 0;
  }

  /** The time in its beat (s). */
  get seconds(): number {
    return this.frames / 60;
  }
}

/** The moments still to picture whose time has come now (each once). */
export function dueNow(clock: BeatClock, taken: Map<string, Pictured>): Moment[] {
  return MOMENTS.filter((m) => !taken.has(m.name) && m.beat === clock.beat && clock.seconds >= m.at);
}

/** Hollis's browse from his table to his walk back, each moment pictured as it comes. */
async function hollisMoments(lab: Lab, problems: string[]): Promise<Map<string, Pictured>> {
  const taken = new Map<string, Pictured>();
  const rounds = G.arena.rooms.library.rounds?.();
  const scholar = G.arena.rooms.library.folk?.();
  if (!rounds || !scholar) {
    problems.push('the library has no Hollis to picture');
    return taken;
  }
  // (the hero out of the pictures and away from the scroll shelf, whose prompt lay over Hollis's: the room's middle)
  const middle = study.group!.localToWorld(new Vec3());
  G.player.walkTo = null;
  G.player.pos.x = middle.x;
  G.player.pos.z = middle.z;
  rounds.hold = false;
  await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_SEATED, 'Hollis never sat back down');
  rounds.begin('browse');
  const clock = new BeatClock();
  for (let t = 0; t < MOST && rounds.doing !== 'going back to his table'; t += STEP) {
    clock.follow(rounds.doing);
    for (const m of dueNow(clock, taken)) {
      const notes = [`Hollis: ${m.beat}, ${clock.seconds.toFixed(2)} s in`];
      taken.set(m.name, turnedTo(worldYaw(rounds.at.yaw), () =>
        lab.picture(`beside-hollis-${m.name}`, [VIEW], notes, { at: handsOf(scholar.root), distance: DISTANCE })));
    }
    await lab.step(STEP);
  }
  return taken;
}

/** The slot of the hero's nearest the spot Hollis last went to (none: no hero's slot there). */
function slotByHollis(): number | null {
  const at = shelfClaims.hollis;
  if (!at) return null;
  let best: number | null = null;
  let bestFar = Infinity;
  heroSlots().forEach((slot, i) => {
    const far = slot.stand.distanceTo(at);
    if (far < bestFar) {
      best = i;
      bestFar = far;
    }
  });
  return best;
}

/** The hero's first book of a study, walked to by the game's own walk, each moment pictured as it comes. `begin`
 *  starts the study (its first book the one given to `sourcePlant.first`). */
async function heroMoments(lab: Lab, problems: string[], begin: () => boolean): Promise<Map<string, Pictured>> {
  const taken = new Map<string, Pictured>();
  const slot = slotByHollis();
  if (slot === null) problems.push('no hero\'s book by the spot Hollis took his from: the hero\'s is at random');
  else sourcePlant.first = { kind: 'shelf', id: slot };
  if (!begin()) {
    problems.push('no study began with a shelf\'s book');
    return taken;
  }
  const clock = new BeatClock();
  for (let t = 0; t < MOST && studying() && studying()!.done < 1; t += STEP) {
    const s = studying()!;
    if (s.phase === 'walk' && !G.player.walkTo) {
      const at = standWorld(s.src);
      goTo(at.x, at.z);
    }
    clock.follow(readerOf(G.player)?.rounds.doing ?? '');
    for (const m of dueNow(clock, taken)) {
      const notes = [`the hero: ${m.beat}, ${clock.seconds.toFixed(2)} s in`];
      taken.set(m.name, lab.picture(`beside-hero-${m.name}`, [VIEW], notes,
        { at: handsOf(G.player.model.root), distance: DISTANCE }));
    }
    await lab.step(STEP);
  }
  return taken;
}

/** Hollis's take and the hero's, a row a moment: Hollis's picture on the left, the hero's on the right, a moment
 *  either missed named as a problem. The library must be open, Hollis at his table and the hero in the room. */
export async function besideHollis(lab: Lab, lines: string[], problems: string[],
  begin: () => boolean): Promise<Pictured[]> {
  const hollis = await hollisMoments(lab, problems);
  const hero = await heroMoments(lab, problems, begin);
  const rows: Pictured[] = [];
  for (const m of MOMENTS) {
    const left = hollis.get(m.name);
    const right = hero.get(m.name);
    if (!left || !right) {
      problems.push(`${m.name}: ${left ? '' : 'Hollis '}${!left && !right ? 'and ' : ''}${right ? '' : 'the hero '}`
        + `never came to it (${m.beat}, ${m.at} s in)`);
      continue;
    }
    rows.push({ label: `beside-${m.name.replace(/ /g, '-')}`, tiles: [...left.tiles, ...right.tiles],
      notes: [`${m.name}: Hollis on the left, the hero on the right`, ...left.notes, ...right.notes] });
  }
  lines.push(`side by side: ${rows.length} of ${MOMENTS.length} moments, `
    + `from ${VIEW} at ${DISTANCE} m off each one's hands`);
  return rows;
}
