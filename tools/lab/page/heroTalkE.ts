// E with a mug in hand and the pointer on Bertram, for `lab tavern`: his talk opens and nothing is drunk; the talk put
// away by E, the mug is still held; the pointer off him, E drinks (#1689: one E opened the talk and drank the ale too,
// the card left open over the hero's drink, and the next E at the bar closed it where it should have opened it).
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { drinkChoice } from '../../../src/game/drinkChoice';
import { dialogOpen } from '../../../src/ui/dialogs';
import { objectPointedNow } from '../../../src/game/village';
import { talkOpen } from '../../../src/ui/screens/talk/talk';
import type { Keeper } from '../../../src/entities/models/keeper';
import { KEEPER_TAKE, keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Frame } from './lab';
import type { Found } from './keeperKit';
import { besideHim, offOthers, type Stepper } from './takeAle';

/** the frames the mug is given to come to his hand, the talk to settle, and the drink to its end */
const IN_HAND_IN = 60, TALK_FOR = 30, DRUNK_IN = 480;
/** the frames he's given to come to the bar, from anywhere in the room */
const COMES_IN = 1500;
/** the height on Bertram the pointer is put at (m: his chest, over the bar's top as it's seen from above) */
const HIS_CHEST = 1.35;

/** What the case is given: the watched stepper, and the hero's share of his drink. */
export interface TalkECase {
  tv: TavernKeeper;
  keeper: Keeper;
  run: Stepper;
  frames: (most: number, done?: () => boolean, input?: () => Frame) => Promise<number>;
  drinkShare: () => number;
  myId: string;
  canary: boolean;
}

/** What E is for as the drink waits, said with a drink that never came. */
function eNow(c: TalkECase): string {
  const sitting = G.player.sitting;
  const seat = sitting.pointed ? 'pointed at' : sitting.asking ? 'asked for' : 'not asked for';
  return (
    `the choice ${drinkChoice.shown ? 'shown' : 'not shown'}, E ${drinkChoice.eDrinks ? '' : 'not '}the drink's, ` +
    `a window ${dialogOpen() ? 'open' : 'shut'}, a seat ${seat}, ` +
    `the pointer on ${objectPointedNow()?.id ?? "nothing of the village's"}, ` +
    `his drink ${(c.drinkShare() * 100).toFixed(0)}%, a mug offered ${c.tv.doing().offered}, Bertram at ` +
    `${c.tv.doing().where}`
  );
}

/** Bertram brought to the bar, as a talk with him brings him: a hero he
 * has served calls him no longer, and on some runs
 *  he was off sweeping as the pointer was put on him, out of a talk's reach. */
async function comesToTheBar(c: TalkECase): Promise<boolean> {
  keeperTalk.toBar = true;
  const came = await c.frames(COMES_IN, () => {
    keeperTalk.toBar = true;
    return c.tv.doing().step === 'attend';
  });
  keeperTalk.toBar = false;
  return came >= 0;
}

/** The hero stood at the bar, seen from above, a full mug put in his hand and E pressed with the pointer on Bertram. */
export async function talkE(c: TalkECase): Promise<Found> {
  const lines: string[] = [], problems: string[] = [];
  const id = c.tv.mugs.mugs.find((mug) => mug.place.at === 'shelf')?.id;
  if (id === undefined) return { lines, problems: ['talk E: no mug on the shelf to put in his hand'] };
  if (!(await comesToTheBar(c)))
    problems.push(`talk E: he never came to the bar (${c.tv.doing().job}: ${c.tv.doing().step})`);
  const onHim = (): Frame => ({ aim: c.keeper.root.getWorldPosition(new Vec3()).setY(HIS_CHEST) });
  const held = () => c.tv.mugs.get(id).held === true && c.drinkShare() >= 0;
  c.tv.mugs.move(id, { at: 'hero', who: c.myId }, { full: 1, dirty: false, held: true });
  const chosen = await c.frames(IN_HAND_IN, () => drinkChoice.shown && !drinkChoice.eDrinks, onHim);
  if (chosen < 0)
    problems.push(
      `talk E: with a mug in hand and the pointer on Bertram, E still read as the drink's (${eNow(c)})`
    );
  KEEPER_TAKE.behindDialog = c.canary;
  try {
    await c.run(1, () => ({ ...onHim(), keys: ['e'] }));
    await c.frames(TALK_FOR, undefined, onHim);
    const opened = talkOpen(), kept = held();
    lines.push(`talk E: E on Bertram with a mug in hand: the talk ${opened ? 'open' : 'NOT open'}, `
      + `the ale ${kept ? 'still held' : 'drunk too'}`);
    if (!opened) problems.push('talk E: E on Bertram with a mug in hand opened no talk');
    if (!kept) problems.push('talk E: E on Bertram with a mug in hand drank the ale too');
  } finally {
    KEEPER_TAKE.behindDialog = false;
  }
  await c.run(1, () => ({ ...onHim(), keys: ['e'] }));
  await c.frames(TALK_FOR, undefined, onHim);
  if (talkOpen()) problems.push('talk E: E again never put the talk away');
  const mayDrink = held() && await offOthers(c.run);
  const before = eNow(c);
  if (mayDrink) await c.run(1, () => ({ keys: ['e'], aim: besideHim() }));
  const drank = await c.frames(DRUNK_IN, () => c.drinkShare() < 0);
  const never = drank < 0;
  lines.push(
    `talk E: the talk put away and the pointer off him, E ${never ? 'NEVER drank it' : 'drank it'} (${before})`
  );
  if (never) problems.push(`talk E: the pointer off Bertram, E never drank the ale (${before}; after: ${eNow(c)})`);
  return { lines, problems };
}
