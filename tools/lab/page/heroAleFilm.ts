// The ale drunk through the eyes as a normal-speed clip (`lab tavern --film eyesDrink`): the hero at the bar takes the
// mug slid to him and drinks it, filmed through his own eyes from the mug on the bar till it's set down again. What
// changed for him in #1689 is its first moment: the warrior's mug lay on the frame's foot as he began to drink.
import type { Frame, Lab } from './lab';
import { G } from '../../../src/state';
import { faceCamera } from '../../../src/core/renderer';
import { villageObject } from '../../../src/game/village';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { builtRoom } from './roomFrame';
import { choosingAle, pickAle, takeMug, waitingMug } from './takeAle';
import { stand, viewAs } from './houses';
import type { Film } from './keeperWorkFilm';

const RATE = 60, EVERY = 2;
/** the frames a serving (the keeper's poker or broom put back first), the choice of the mug and a drink are given */
const SERVED_IN = 2400, CHOICE_IN = 90, DRUNK_IN = 600;
/** how long the clip goes on once he's drunk (frames) */
const AFTER = 30;

/** The hero's ale, filmed through his eyes. */
export async function eyesDrinkFilm(lab: Lab, tv: TavernKeeper): Promise<Film> {
  const frames: string[] = [], fps = RATE / EVERY;
  const result = (...problems: string[]): Film => ({
    text: `eyesDrink: ${frames.length} frames at ${fps} fps (${(frames.length / fps).toFixed(2)} s)`,
    problems,
    frames,
    fps,
  });
  const him = villageObject('keeper')!;
  const facing = Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]);
  await stand(lab, him.stand, facing);
  await viewAs(lab, 'first');
  const hold = () => faceCamera(facing);
  lab.beforeFrame.push(hold);
  let stepped = 0;
  /** steps the game, each second frame of it filmed */
  const filmed = async (count: number, input: () => Frame): Promise<void> => {
    for (let f = 0; f < count; f++) {
      await lab.step(1, input);
      if (++stepped % EVERY) continue;
      const [shot] = lab.drawn(['eyes']);
      frames.push(shot.canvas.toDataURL('image/jpeg', 0.94).split(',')[1]);
    }
  };
  const nothing = (): Frame => ({});
  try {
    builtRoom('tavern').serveAle?.(G.player);
    for (let f = 0; f < SERVED_IN && waitingMug(tv) < 0; f++) await lab.step(1);
    if (!await takeMug(lab, tv, waitingMug(tv), filmed)) {
      return result(`eyesDrink: he was never served (the keeper at ${tv.doing().job}: ${tv.doing().step})`);
    }
    for (let f = 0; f < CHOICE_IN && !choosingAle(); f++) await filmed(1, nothing);
    if (!await pickAle(lab, 'drink', filmed)) return result('eyesDrink: he never drank it');
    let after = 0;
    for (let f = 0; f < DRUNK_IN && after < AFTER; f++) {
      await filmed(1, nothing);
      if (!drinking()) after++;
    }
    return result(...(after < AFTER ? ['eyesDrink: he never finished it'] : []));
  } finally {
    lab.beforeFrame.splice(lab.beforeFrame.indexOf(hold), 1);
    await viewAs(lab, 'third');
  }
}

/** Whether the hero is at his drink still. */
const drinking = (): boolean => !!G.player.casting?.skill.def.ale;
