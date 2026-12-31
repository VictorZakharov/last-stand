// What `lab tavern --parts sweepoff` reads of the keeper called off as he sweeps (#1689): sent to sweep, given other
// work so many frames into his stroke, and read frame by frame as he takes the broom from both hands to his side, turns
// and walks off with it to its corner. His day leaves a sweep 1.5 s in and no other time, and where his hands, the
// broom and his feet stand then decides what follows: the broom went 3.8 cm into his thigh in one hero's run and 5.6 cm
// into his chest in another's, his forearm 2.8 cm into his chest, and his hips sank 10 cm as he set off.
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { KEEPER_BROOM, SWEEP_HOLD } from '../../../src/world/tavernKeeper';
import { BROOM_CARRY } from './keeperBroomCarry';
import { KEEPER_ARMS } from '../../../src/entities/models/keeper';
import { FOLK_SETS_OFF } from '../../../src/entities/models/folkGait';

/** how many frames into his stroke he's called off: near its start, along it, and by its turn at the far end */
const CALLED_OFF_AT = [30, 75, 110, 160, 240, 300] as const;
/** the frames given him to reach his stroke, and to put the broom back after */
const SWEEPS_IN = 1500, PUTS_BACK_IN = 900;

/** The broom held as near him as it was before his wrists were kept
 * straight, or as it is now: held further out, neither
 *  the broom stood upright at once nor his hand let near reached his body, and both plants went unseen. */
const HELD_NEAR = { carried: [0.39, -0.34, 0.06], swept: [0.36, 1.2, 0.1] };
const holdNow = { carried: BROOM_CARRY.at, swept: SWEEP_HOLD.top };
function holdNear(on: boolean): void {
  const { carried, swept } = on ? HELD_NEAR : holdNow;
  BROOM_CARRY.at = carried;
  SWEEP_HOLD.top = swept;
}

/** what's planted for `--canary`, and what its problem must say */
const PLANTED: readonly { fault: string; said: string; set: (on: boolean) => void }[] = [
  {
    fault: 'the broom stood upright under his hand at once', said: 'a tool went',
    set: (on) => { KEEPER_BROOM.uprightAtOnce = on; },
  },
  {
    fault: 'his hand on the broom as near his body as an empty one', said: 'his arm went',
    set: (on) => { KEEPER_ARMS.heldNear = on; },
  },
  {
    fault: 'his walk begun from wherever its cycle stood', said: 'his hips sank',
    set: (on) => { FOLK_SETS_OFF.on = !on; },
  },
  {
    fault: 'the broom turned about its stick by its lean', said: 'a tool turned round its stick',
    set: (on) => { KEEPER_ARMS.rollByLean = on; },
  },
];

/** What it gives `lab tavern`. */
export interface SweepsOff { lines: string[]; problems: string[] }

/** What it drives him by: the day's frames (each read by its watch), and that watch's lines and problems. */
export interface SweepOffDay {
  frames: (most: number, done?: () => boolean) => Promise<number>;
  forget: () => void;
  said: () => string[];
  problems: () => string[];
}

/** Him called off his sweep at each of `CALLED_OFF_AT`; with `canary`, every fault planted at once, each to be said. */
export async function sweepsOff(tv: TavernKeeper, day: SweepOffDay, canary: boolean): Promise<SweepsOff> {
  const lines: string[] = [], problems: string[] = [];
  day.forget();
  holdNear(canary);
  for (const plant of PLANTED) plant.set(canary);
  try {
    for (const after of CALLED_OFF_AT) {
      tv.setTask('sweep');
      if (await day.frames(SWEEPS_IN, () => tv.doing().step === 'sweep') < 0) {
        problems.push(`sweep off: he never got to his stroke (${tv.doing().job}: ${tv.doing().step})`);
        continue;
      }
      await day.frames(after);
      if (tv.doing().step !== 'sweep') {
        problems.push(`sweep off: his stroke was over before he was called off it ${after} frames in`);
        continue;
      }
      tv.setTask('stoke');
      const put = await day.frames(PUTS_BACK_IN, () => tv.doing().job === 'stoke');
      if (put < 0) {
        problems.push(`sweep off: called off ${after} frames in, he never put his broom back (${tv.doing().where})`);
      }
    }
  } finally {
    for (const plant of PLANTED) plant.set(false);
    holdNear(false);
  }
  lines.push(`sweep off: called off his stroke at ${CALLED_OFF_AT.join(', ')} frames in`, ...day.said());
  const found = day.problems();
  if (!canary) return { lines, problems: [...problems, ...found] };
  for (const { fault, said } of PLANTED) {
    if (found.some((problem) => problem.includes(said))) lines.push(`sweep off canary: caught ${fault}`);
    else problems.push(`sweep off canary: ${fault} went unseen`);
  }
  return { lines, problems };
}
