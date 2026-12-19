// `lab chairfield`'s tape round the chair field (data/houses/chairs.ts' `TAPE`, game/chairFieldEdge.ts): pictured
// from inside, a countdown begun past it and called off stepping back in, and S held from where he arrives till the
// countdown takes him back to the village, out on the square; the countdown stands where it's read, the camera at
// its own distance and wheeled in close. Its canary leaves a countdown running once begun, said over his head.
import { putAway } from '../../../src/perf/consent';
import type { Lab, Pictured } from './lab';
import { stand, viewAs } from './houses';
import { G } from '../../../src/state';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { ARRIVE, HOUSE, TAPE } from '../../../src/data/houses/chairs';
import { CHAIR_EDGE, pastTape } from '../../../src/game/chairFieldEdge';
import { CHAIR_SAY, TELEPORT_TITLE, teleportSaid, teleportSaidDown } from '../../../src/ui/chairFieldSay';

/** the most frames S is held for */
const MOST_FRAMES = 1500;
/** how far from the room's way out on the square he may be put (m) */
const ON_SQUARE = 3;
/** where the countdown's foot may stand, down the screen as a share of its height: clear of its top, over the hero */
const SAID_DOWN = { least: 0.15, most: 0.4 };

/** The game's clock now (s). */
const now = (): number => G.time;

/** The tape pictured, a countdown called off, and the walk out to the village: what it said, what's wrong, the
 *  pictures. `canary` leaves the countdown running once begun. Leaves him in the village. */
export async function tapeProbe(lab: Lab, canary: boolean): Promise<{ lines: string[]; problems: string[];
  pictures: Pictured[] }> {
  const lines: string[] = [], problems: string[] = [], pictures: Pictured[] = [];
  CHAIR_EDGE.cancels = !canary;
  CHAIR_SAY.onScreen = !canary;
  try {
    await viewAs(lab, 'third');
    // (the tape, from just inside it, looking out)
    await stand(lab, [ARRIVE.x, -TAPE.at + 1.2], Math.PI);
    faceCamera(Math.PI);
    settleCamera(G.player.pos);
    putAway();
    pictures.push(await lab.screen('the tape, from inside'));
    // (the tape from outside, low, a few metres along: the chairs' legs through it)
    await stand(lab, [ARRIVE.x - 6, -TAPE.at - 2.5], 0);
    faceCamera(0);
    settleCamera(G.player.pos);
    putAway();
    pictures.push(await lab.screen('the tape, from outside'));
    // (back inside a moment, which calls off the countdown that picture began)
    await stand(lab, [ARRIVE.x, ARRIVE.z], 0);
    // (a countdown called off: past the tape half its time, facing the field, then back inside for longer than it)
    await stand(lab, [ARRIVE.x, -TAPE.at - 1.5], 0);
    faceCamera(0);
    settleCamera(G.player.pos);
    const began = now();
    while (now() - began < TAPE.seconds / 2) await lab.step(1);
    const warned = teleportSaid();
    putAway();
    pictures.push(await lab.screen('past the tape, the countdown'));
    const down = teleportSaidDown();
    // (the camera wheeled in close behind him, as in play where it stood at the screen's top edge)
    for (let i = 0; i < 12; i++) await lab.wheel({ x: innerWidth / 2, y: innerHeight / 2 }, -100);
    await lab.step(30);
    const closeDown = teleportSaidDown();
    putAway();
    pictures.push(await lab.screen('past the tape, the countdown, the camera close'));
    for (let i = 0; i < 12; i++) await lab.wheel({ x: innerWidth / 2, y: innerHeight / 2 }, 100);
    lines.push(`  the countdown's foot ${(down * 100).toFixed(0)}% down the screen, ${(closeDown * 100).toFixed(0)}% `
      + `with the camera wheeled in close`);
    for (const [what, at] of [['', down], [' with the camera close', closeDown]] as const) {
      if (at < SAID_DOWN.least || at > SAID_DOWN.most) {
        problems.push(`the countdown${what} ${(at * 100).toFixed(0)}% down the screen, not `
          + `${SAID_DOWN.least * 100} to ${SAID_DOWN.most * 100}%`);
      }
    }
    await stand(lab, [ARRIVE.x, ARRIVE.z], 0);
    const back = now();
    while (now() - back < TAPE.seconds + 1) await lab.step(1);
    const stayed = G.arena.room === 'chairs';
    const after = teleportSaid();
    lines.push(`  past the tape ${(TAPE.seconds / 2).toFixed(1)} s: over him "${warned || 'nothing'}"; back inside `
      + `${TAPE.seconds + 1} s: in ${G.arena.room ?? 'the village'}, over him "${after || 'nothing'}"`);
    if (!warned.startsWith(TELEPORT_TITLE)) problems.push('past the tape: no countdown said');
    if (!stayed) problems.push('back inside the tape: taken to the village all the same');
    if (stayed && after) problems.push(`back inside the tape: "${after}" still said`);
    // (the walk out: S held from where he arrives, till he's taken back)
    if (G.arena.room !== 'chairs') return { lines, problems, pictures };
    await stand(lab, [ARRIVE.x, ARRIVE.z], 0);
    faceCamera(0);
    settleCamera(G.player.pos);
    let crossed = -1, frames = 0;
    for (; frames < MOST_FRAMES && G.arena.room === 'chairs'; frames++) {
      await lab.step(1, () => ({ keys: ['s'] }));
      faceCamera(0);
      if (crossed < 0 && pastTape(G.player.pos.x, G.player.pos.z)) crossed = now();
    }
    const way = HOUSE.way!;
    const off = Math.hypot(G.player.pos.x - way.x, G.player.pos.z - way.z);
    const took = crossed < 0 ? -1 : now() - crossed;
    lines.push(`  S held from where he arrives: past the tape ${crossed < 0 ? 'never' : `then ${took.toFixed(2)} s`} `
      + `to ${G.arena.room ?? 'the village'}, ${off.toFixed(1)} m from the room's way out on the square`);
    if (G.arena.room !== null) {
      problems.push(`walked out past the tape: still in ${G.arena.room} after ${frames} frames`);
    } else if (off > ON_SQUARE) {
      problems.push(`taken back to the village ${off.toFixed(1)} m from the square's way out`);
    }
    if (took >= 0 && Math.abs(took - TAPE.seconds) > 0.25) {
      problems.push(`past the tape ${took.toFixed(2)} s before he was taken back, not ${TAPE.seconds}`);
    }
  } finally {
    CHAIR_EDGE.cancels = true;
    CHAIR_SAY.onScreen = true;
  }
  return { lines, problems, pictures };
}
