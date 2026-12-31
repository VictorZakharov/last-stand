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
import { readAtBook } from './insightsWalk';
import { readerOf, standWorld } from '../../../src/game/studyBooks';
import { study } from '../../../src/world/studyBooks';
import { viewAs } from './houses';
import { hollisNeck } from './insightsHold';
import { builtRoom } from './roomFrame';

/** frames between two pictures (0.25 s at the lab's 60 a second), and the most frames a film runs */
const EVERY = 15;
const MOST = 60 * 40;
/** the beat both films start their close pictures at, Hollis's and a hero's alike (world/scholarRounds.ts's
 *  `doing`), so the two run side by side picture for picture: his look along the shelf before he takes his book */
const FROM_BEAT = 'looking for a book';
/** how far each film's close camera stands off the book he holds (m), the heroes and Hollis alike, for the two side
 *  by side: framed on his chest at 1.8 m from behind, his back hid the book */
const CLOSE = 2.4;
/** where both films aim, up his root and ahead of it (m: `handsOf`), and
 *  the most frames he's waited for to sit at his table, where a round begins */
const HIS_HANDS = { up: 1.2, ahead: 0.3 };
const HOLLIS_SEATED = 6000;
/** the close views: over his shoulder (behind, to his left and above him), from his left and from his right, each
 *  turned round the one filmed's facing (from one side alone, Hollis's book was hidden behind the globe by his case) */
const VIEWS: ('above' | 'left' | 'right')[] = ['above', 'left', 'right'];

/** what a picture of the study says it was: its time, the study's beat and his reader's (Hollis's `doing`) */
function beatSaid(t: number): string {
  const s = studying(), doing = readerOf(G.player)?.rounds.doing;
  return `${(t / 60).toFixed(2)} s: ${s ? `${s.phase}, book ${s.done + 1} of ${s.books}` : 'no study'}`
    + `${doing ? `, ${doing}` : ''}`;
}

/** where a film's close camera is aimed (world): where the hands are, up `root` and ahead of it (`HIS_HANDS`, its
 *  frame), the same point of Hollis's and of a hero's every frame. Aimed at the book, the camera went into the case
 *  with it as it came off its shelf, and both films' take showed the inside of a bookcase. */
export function handsOf(root: Node): Vec3 {
  return root.localToWorld(new Vec3(0, HIS_HANDS.up, HIS_HANDS.ahead));
}

/** a yaw of the room's (his rounds' `at.yaw`, as a hero reading is turned by: game/study.ts) in the world */
export function worldYaw(yaw: number): number {
  const way = new Vec3(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(study.group!.matrixWorld);
  return Math.atan2(way.x, way.z);
}

/** `picture` taken with the lab's views turned round `facing` (they turn round the hero's), and the hero's put back */
export function turnedTo<T>(facing: number, picture: () => T): T {
  const was = G.player.facing;
  G.player.facing = facing;
  try {
    return picture();
  } finally {
    G.player.facing = was;
  }
}

/** The study under way from its walk through its first book's put-back, the game's own walk sent to each lit
 *  book: over his shoulder and from his side close, every 0.25 s from his look along the shelf on (`FROM_BEAT`, as
 *  Hollis's film starts), and the screen as the player sees it over the shoulder as
 * each beat begins (a page holding some 140 of the screen's
 *  pictures ran out of memory and reloaded, the ranger's every time). */
export async function filmStudy(lab: Lab, who: string): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  // (over his shoulder as the game's own camera has it: V pressed once, as a player does)
  await viewAs(lab, 'third');
  let beat = '', begun = false;
  for (let t = 0; t < MOST && studying(); t += EVERY) {
    const s = studying()!;
    // (his first book done, as Hollis's film ends as he leaves the case: with three views a picture, filmed on into the
    // walk to the next book the page ran out of memory and reloaded)
    if (s.done >= 1) break;
    if (s.phase === 'walk' && !G.player.walkTo) {
      const at = standWorld(s.src);
      goTo(at.x, at.z);
    }
    readAtBook();
    const label = `film-${who}-${String(t / EVERY).padStart(3, '0')}`;
    if (s.phase !== beat) {
      beat = s.phase;
      console.info(`lab film: ${beatSaid(t)}`);
      moments.push(await lab.screen(`${label}-screen`, [`${beatSaid(t)}, as the player sees it`]));
    }
    if (readerOf(G.player)?.rounds.doing === FROM_BEAT) begun = true;
    if (begun) {
      moments.push(lab.picture(label, VIEWS, [beatSaid(t)], { at: handsOf(G.player.model.root), distance: CLOSE }));
    }
    await lab.step(EVERY);
  }
  return moments;
}

/** Hollis's browse (a book taken down, read standing and put back) filmed close as the heroes are, at the film's
 *  pace. */
export async function filmHollis(lab: Lab, lines: string[] = []): Promise<Pictured[]> {
  const room = builtRoom('library'), rounds = room.rounds?.(), scholar = room.folk?.();
  if (!rounds || !scholar) return [];
  const moments: Pictured[] = [];
  // (begun from his table: a round is begun only there)
  rounds.hold = false;
  await lab.until(() => rounds.doing === 'reading at his table', HOLLIS_SEATED, 'Hollis never sat back down');
  rounds.begin('browse');
  let begun = false;
  const necks: number[] = [];
  for (let t = 0; t < MOST * 2; t += EVERY) {
    const doing = rounds.doing;
    if (doing === 'reading a book standing') necks.push(hollisNeck(scholar.root));
    // (from his look along the shelf to his putting the book back)
    if (doing === FROM_BEAT) begun = true;
    if (begun) {
      if (doing === 'going back to his table') break;
      const at = handsOf(scholar.root);
      const label = `film-hollis-${String(moments.length).padStart(3, '0')}`;
      moments.push(turnedTo(worldYaw(rounds.at.yaw), () =>
        lab.picture(label, VIEWS, [`${(t / 60).toFixed(2)} s: ${doing}`], { at, distance: CLOSE })));
    }
    await lab.step(EVERY);
  }
  if (necks.length) {
    lines.push(`Hollis reading standing: his neck bowed ${Math.min(...necks).toFixed(0)} to `
      + `${Math.max(...necks).toFixed(0)}° from his chest`);
  }
  return moments;
}
