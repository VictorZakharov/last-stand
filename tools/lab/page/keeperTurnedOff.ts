// What `lab keeperday --parts hops` reads of the keeper's planted foot as
// he turns off at a walk's end: it stands as his
// last stride left it, turned along his way, and goes round on its ball after his hips. His legs kept it so turned till
// its place moved in his own frame, half way round, and then swung it 33 degrees and its ankle 9 to 11 cm in one frame,
// 9.8 cm from the other boot at the nearest. Which walks end on such a foot goes by their length, so twenty are walked:
// ten lengths, each turned to his left and to his right at its end.
import { KEEPER_TURNS, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { FOOT_SWINGS_MOST, GaitWatch } from './keeperGait';
import { START, type Hops } from './keeperHops';
import { builtRoom } from './roomFrame';

/** the walks' lengths: the shortest, how much longer each next one is (m), and how many */
const WALKS = { shortest: 0.9, longer: 0.1, count: 10 };
/** how long each is given, and how long he stands at its start (frames) */
const WALK_IN = 600, STOOD = 30;

/** Steps frames the watch reads: `most` at most, until `done`. */
type Frames = (most: number, done?: () => boolean) => Promise<number>;

/** Each walk and its turn, his feet read; `canary` turns a planted foot's place ahead as far as a stepping one's. */
export async function turnedOff(tv: TavernKeeper, frames: Frames, canary: boolean): Promise<Hops> {
  const gait = new GaitWatch(), problems: string[] = [];
  KEEPER_TURNS.leadsPlanted = canary;
  try {
    for (let walk = 0; walk < WALKS.count; walk++) {
      for (const turn of [Math.PI / 2, -Math.PI / 2]) {
        const problem = await walkAndTurn(tv, frames, gait, WALKS.shortest + WALKS.longer * walk, turn);
        if (problem) problems.push(problem);
      }
    }
  } finally {
    KEEPER_TURNS.leadsPlanted = false;
  }
  const swung = `${gait.swung.value.toFixed(0)}° in a frame (${gait.swung.at})`,
    over = gait.swung.value > FOOT_SWINGS_MOST;
  if (canary) {
    if (over) return { lines: [`turned off canary: caught a planted foot swung ${swung}`], problems };
    return {
      lines: [],
      problems: [...problems, 'turned off canary: a planted foot swung round in a frame went unseen'],
    };
  }
  if (over)
    problems.push(`turned off at a walk's end, a planted foot swung ${swung}, at most ${FOOT_SWINGS_MOST}°`);
  return {
    lines: [`turned off at the end of ${WALKS.count * 2} walks: a planted foot turned at most ${swung}`],
    problems,
  };
}

/** One walk of `long` m along the room from `START`, turned by `turn` at its end: what went wrong with it, or null. */
async function walkAndTurn(
  tv: TavernKeeper,
  frames: Frames,
  gait: GaitWatch,
  long: number,
  turn: number
): Promise<string | null> {
  const keeper = tv.keeper()!,
    seats = builtRoom('tavern').seats,
    waits = () => tv.doing().step === 'hop wait';
  const name = `a walk of ${long.toFixed(1)} m turned to his ${turn > 0 ? 'left' : 'right'}`;
  tv.hop(START);
  if (await frames(WALK_IN, waits) < 0) return `turned off: he never came to the start of ${name}`;
  await frames(STOOD);
  gait.forget();
  tv.hop({ x: START.x, z: START.z + long, facing: START.facing + turn });
  let begun = false;
  const ended = await frames(WALK_IN, () => {
    begun ||= tv.doing().step === 'walk';
    gait.read(tv, keeper, seats, `${name}: ${tv.doing().foot}`);
    return begun && waits();
  });
  return ended < 0 ? `turned off: ${name} never ended` : null;
}
