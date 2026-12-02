// `lab insights --film`: one book of a study filmed as the player sees it over the shoulder, a picture every 0.25 s
// from the walk to the lit book through its take, its reading and its put-back to the walk to the next; and Brother
// Hollis taking a book down, reading it standing and putting it back, filmed from behind him at the same pace, for the
// two side by side. From Kenneth's clip of the mage studying ("there are a bunch of issues with it, fix it"): looked at
// as the player sees it first (src/entities/models/AGENTS.md), measured after.
import { Vec3, type Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { goTo } from '../../../src/game/village';
import { studying } from '../../../src/game/study';
import { standWorld } from '../../../src/game/studyBooks';
import { study } from '../../../src/world/studyBooks';
import { viewAs } from './houses';

/** frames between two pictures (0.25 s at the lab's 60 a second), and the most frames a film runs */
const EVERY = 15;
/** frames between two pictures of a walk (a second) */
const WALK_EVERY = 60;
const MOST = 60 * 40;
/** how long the film runs on past the book's put-back, to see what he does next (frames) */
const AFTER = 90;
/** how far each film's close camera stands off the book he holds (m), the heroes and Hollis alike, for the two side
 *  by side: framed on his chest at 1.8 m from behind, his back hid the book */
const CLOSE = 2.4;
/** where the book is when he holds none, up his root and ahead of it (m: Hollis's, his rig's joints no hero's), and
 *  the most frames he's waited for to sit at his table, where a round begins */
const HIS_HANDS = { up: 1.2, ahead: 0.3 };
const HOLLIS_SEATED = 6000;
/** the close views: over his shoulder (behind, to his left and above him) and from his left, each turned round the
 *  one filmed's facing */
const VIEWS: ('above' | 'left')[] = ['above', 'left'];

/** what a picture of the study says it was: the beat and its time */
function beatSaid(t: number): string {
  const s = studying();
  return `${(t / 60).toFixed(2)} s: ${s ? `${s.phase}, book ${s.done + 1} of ${s.books}` : 'no study'}`;
}

/** the hero's book where it is (world): the open one or the closed one, whichever shows */
function heroBook(): Vec3 {
  const k = G.player.slot % 4, open = study.open[k], closed = study.closed[k];
  return (open.visible ? open : closed).getWorldPosition(new Vec3());
}

/** a facing (rad, as the hero's: 0 along +z) of `node` in the world */
function facingOf(node: Node): number {
  const ahead = new Vec3(0, 0, 1).transformDirection(node.matrixWorld);
  return Math.atan2(ahead.x, ahead.z);
}

/** `picture` taken with the lab's views turned round `facing` (they turn round the hero's), and the hero's put back */
function turnedTo<T>(facing: number, picture: () => T): T {
  const was = G.player.facing;
  G.player.facing = facing;
  try {
    return picture();
  } finally {
    G.player.facing = was;
  }
}

/** The study under way from its walk through its first book's put-back and on, the game's own walk sent to each lit
 *  book: over his shoulder and from his side close, every 0.25 s from the take on and every second of the walk, and
 *  the screen as the player sees it over the shoulder as each beat begins (a page holding some 140 of the screen's
 *  pictures ran out of memory and reloaded, the ranger's every time). */
export async function filmStudy(lab: Lab, who: string): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  // (over his shoulder as the game's own camera has it: V pressed once, as a player does)
  await viewAs(lab, 'third');
  let after = -1, beat = '';
  for (let t = 0; t < MOST && studying(); t += EVERY) {
    const s = studying()!;
    if (s.phase === 'walk' && !G.player.walkTo) {
      const at = standWorld(s.src);
      goTo(at.x, at.z);
    }
    const label = `film-${who}-${String(t / EVERY).padStart(3, '0')}`;
    if (s.phase !== beat) {
      beat = s.phase;
      console.info(`lab film: ${beatSaid(t)}`);
      moments.push(await lab.screen(`${label}-screen`, [`${beatSaid(t)}, as the player sees it`]));
    }
    if (s.phase !== 'walk' || t % WALK_EVERY === 0) {
      moments.push(lab.picture(label, VIEWS, [beatSaid(t)], { at: heroBook(), distance: CLOSE }));
    }
    if (after < 0 && s.done >= 1) after = t;
    if (after >= 0 && t - after >= AFTER) break;
    await lab.step(EVERY);
  }
  return moments;
}

/** Hollis's browse (a book taken down, read standing and put back) filmed close as the heroes are, at the film's
 *  pace. */
export async function filmHollis(lab: Lab): Promise<Pictured[]> {
  const room = G.arena.rooms.library, rounds = room.rounds?.(), scholar = room.folk?.();
  if (!rounds || !scholar) return [];
  const moments: Pictured[] = [];
  // (begun from his table: a round is begun only there)
  rounds.hold = false;
  await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_SEATED, 'Hollis never sat back down');
  rounds.begin('browse');
  let begun = false;
  for (let t = 0; t < MOST * 2; t += EVERY) {
    const doing = rounds.doing;
    // (from his taking the book down to his putting it back)
    if (doing === 'taking a book from the shelf') begun = true;
    if (begun) {
      if (doing === 'going back to his table') break;
      const held = rounds.carried ?? G.scene.getObjectByName('library open held book');
      const at = held?.visible ? held.getWorldPosition(new Vec3())
        : scholar.root.localToWorld(new Vec3(0, HIS_HANDS.up, HIS_HANDS.ahead));
      const label = `film-hollis-${String(moments.length).padStart(3, '0')}`;
      moments.push(turnedTo(facingOf(scholar.root), () =>
        lab.picture(label, VIEWS, [`${(t / 60).toFixed(2)} s: ${doing}`], { at, distance: CLOSE })));
    }
    await lab.step(EVERY);
  }
  return moments;
}
