// `lab folkheads --cost`: what Bertram behind his bar, Odo in his shop and
// Hollis at his table cost, each in the head and
// body grown for him, where the tree has them: what they're drawn with and hold, each one's pose a frame, and what each
// adds to his room's frame (`personCost.ts`). With `--ab`, beside main's.
import type { Lab, Report } from './lab';
import { enterRoom } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { FOLK } from './folkBodies';
import type { FolkHeadsOptions } from './folkHeads';
import { drawnSaid, placesCost, poseSaid } from './personCost';
import { builtRoom } from './roomFrame';
import { wearGrown } from './wearGrown';

/** Each of them as his room has him, and his pose a frame by the browser's clock. */
const HIM = {
  bertram: () => builtRoom('tavern').keeper!()!,
  odo: () => builtRoom('merchant').odo!()!,
  hollis: () => builtRoom('library').folk!()!,
} as const;
const POSE = {
  bertram: (lab: Lab) => poseSaid(lab, HIM.bertram(), 'pose'),
  odo: (lab: Lab) => poseSaid(lab, HIM.odo(), 'update'),
  hollis: (lab: Lab) => poseSaid(lab, HIM.hollis(), 'update'),
} as const;

/** Each of them, or one; the canary hides him throughout, which must be found. */
export async function folkCost(lab: Lab, options: FolkHeadsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [];
  for (const who of ['bertram', 'odo', 'hollis'] as const) {
    if (options.who && options.who !== who) continue;
    const { room, head } = FOLK[who];
    if (G.arena.room !== room) enterRoom(room);
    await lab.until(() => G.arena.room === room, 600, `${room} never opened`);
    await lab.step(30);
    const { root, worn } = HIM[who](), joint = root.getObjectByName(head);
    if (!joint) throw new Error(`lab: folkheads --cost: ${who} has no head to stand before`);
    const person = { root, joint, worn };
    const grown = worn ? await wearGrown(lab, who, worn, problems, true) : null;
    const posed = await POSE[who](lab);
    const met = await placesCost(lab, person, options.canary);
    lines.push(grown ?? `${who} in the head he was built with`, drawnSaid(person), posed, ...met.lines);
    problems.push(...met.problems.map((problem) => `${who}: ${problem}`));
  }
  return { text: lines.join('\n'), problems };
}
