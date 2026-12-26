// `lab folkheads --cost`: what Bertram behind his bar and Odo in his shop cost, each in the head grown for him, where the
// tree has it: what they're drawn with and what each adds to his room's frame (`personCost.ts`). With `--ab`, beside
// main's.
import type { Lab, Report } from './lab';
import { enterRoom } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import type { FolkHeadsOptions } from './folkHeads';
import { drawnSaid, placesCost } from './personCost';
import { builtRoom } from './roomFrame';
import { wearGrown } from './wearGrown';

const FOLK = [
  { who: 'bertram', room: 'tavern', him: () => builtRoom('tavern').keeper!()! },
  { who: 'odo', room: 'merchant', him: () => builtRoom('merchant').odo!()! },
] as const;

/** Each of them, or one; the canary hides him throughout, which must be found. */
export async function folkCost(lab: Lab, options: FolkHeadsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  for (const { who, room, him } of FOLK) {
    if (options.who && options.who !== who) continue;
    if (G.arena.room !== room) enterRoom(room);
    await lab.until(() => G.arena.room === room, 600, `${room} never opened`);
    await lab.step(30);
    const { root, joints, worn } = him(), person = { root, joint: joints.head, worn };
    const grown = worn ? await wearGrown(lab, who, worn, problems, true) : null;
    const met = await placesCost(lab, person, options.canary);
    lines.push(grown ?? `${who} in the head he was built with`, drawnSaid(person), ...met.lines);
    problems.push(...met.problems.map((problem) => `${who}: ${problem}`));
  }
  return { text: lines.join('\n'), problems };
}
