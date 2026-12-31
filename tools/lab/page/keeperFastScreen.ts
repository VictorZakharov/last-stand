// What `lab keeperday --parts fastscreen` reads: the keeper called off the bar to a game of chess on screens of many
// frames a second. His hand lies on his rag on the bar as he's called, and must come down to his side as he walks.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { selectTable } from '../../../src/world/chessTable';
import { endVisit, invitePlayer, visiting } from '../../../src/world/chessVisit';
import { KEEPER_STEADY } from '../../../src/entities/models/keeper';
import { KEEPER_CALLS, type TavernKeeper } from '../../../src/world/tavernKeeper';

const RATES = [144, 240, 360, 500];
/** how long he's let come to the bar and lay his hand there, and then walk (s) */
const AT_BAR = 8, WALKS = 3;
/** the most he may take to end what the part before left him (ales asked for, mugs to clear) and stand wiping the bar
 *  (s), at the frames of (a s) */
const ANSWERS = { most: 240, rate: 60 };
/** an arm out: its hand this far from under its shoulder, and no further below it (m); for how long at most (s) */
const OUT = { flat: 0.38, below: 0.5, most: 1 };

interface Day {
  tv: TavernKeeper;
  room: { always(dt: number): void; update(dt: number, time: number): void };
  atBar: [number, number, number];
  stand(x: number, z: number, facing: number): void;
}

/** Check the keeper’s response to a quick interruption. */
export function fastScreen(day: Day, canary: boolean): { lines: string[]; problems: string[] } {
  const { tv, room } = day, him = tv.keeper()!, problems: string[] = [], read: string[] = [];
  const shoulder = new Vec3(), hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  const step = (dt: number): void => {
    G.time += dt;
    room.always(dt);
    visiting()?.update(dt);
    room.update(dt, G.time);
  };
  const anyOut = (): boolean => {
    him.root.updateMatrixWorld(true);
    him.hands(hands);
    return [him.joints.shoulderL, him.joints.shoulderR].some((joint, i) => {
      joint.getWorldPosition(shoulder);
      return (
        Math.hypot(shoulder.x - hands[i].x, shoulder.z - hands[i].z) > OUT.flat &&
        shoulder.y - hands[i].y < OUT.below
      );
    });
  };
  // (the canary's: the share an arm may go found to 1/128 alone, as it was)
  KEEPER_STEADY.coarse = canary;
  // (the hero may have had his ale in an earlier part, and one served calls him to the bar no longer: he went on with
  // his work, was called off it with his broom in his hand, and left the next part to begin with that)
  KEEPER_CALLS.servedCalls = true;
  // (an ale asked for and a mug left about come before the bar's call: after `talks` his first 8 s went on those. His
  // job alone may say he's there from before his game of chess: his hand is seen on the bar too)
  day.stand(...day.atBar);
  const before = new Set<string>();
  const wipes = (): boolean => tv.doing().job === 'attend' && tv.doing().step === 'attend' && anyOut();
  let came = 0;
  for (; came < ANSWERS.most * ANSWERS.rate && !wipes(); came++) {
    step(1 / ANSWERS.rate);
    before.add(tv.doing().job);
  }
  const cameBy = `${(came / ANSWERS.rate).toFixed(1)} s, by way of ${[...before].join(', ') || 'nothing'}`;
  if (!wipes()) problems.push(`fast screen: he never came to wipe the bar (${cameBy})`);
  for (const rate of RATES) {
    const dt = 1 / rate;
    day.stand(...day.atBar);
    for (let f = 0; f < AT_BAR * rate; f++) step(dt);
    if (!anyOut()) problems.push(`fast screen: his hand never lay on the bar at ${rate} frames a second`);
    selectTable('tavern');
    invitePlayer('bertram', 'w');
    if (!visiting()) problems.push('fast screen: he never set off for the board');
    let out = 0, longest = 0;
    for (let f = 0; f < WALKS * rate; f++) {
      step(dt);
      out = anyOut() ? out + dt : 0;
      longest = Math.max(longest, out);
    }
    endVisit();
    read.push(`${longest.toFixed(2)} s at ${rate}`);
    if (longest > OUT.most)
      problems.push(
        `fast screen: his arm stayed out ${longest.toFixed(1)} s as he walked off, at ${rate} frames a second`
      );
  }
  KEEPER_STEADY.coarse = KEEPER_CALLS.servedCalls = false;
  const lines = [
    `fast screen: he came to the bar in ${cameBy}`,
    `fast screen: an arm out as he walks off the bar, ${read.join(', ')} frames a second`,
  ];
  if (!canary) return { lines, problems };
  return {
    lines,
    problems: problems.some(one => one.includes('stayed out'))
      ? []
      : ['fast screen canary: his stuck arm went unseen'],
  };
}
