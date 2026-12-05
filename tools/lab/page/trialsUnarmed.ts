// `lab trials`' hero unarmed in the chamber: a room is shown in the village's place, and the cavern spreads over the
// training yard's ground, where the yard's test said he stood in it: every skill could be cast, the bar was up and the
// yard's dummies' names floated against the cave wall (Kenneth's round 9 of #1130). He's stood there in the chamber,
// over the yard's middle: he must be unarmed and no dummy's name shown. Its canary stands him in the yard itself,
// out of doors, where he must be armed and the names shown.
import type { Lab, Pictured } from './lab';
import { stand } from './houses';
import { G } from '../../../src/state';
import { yardToWorld } from '../../../src/data/village';

/** What the unarmed check found. */
export interface UnarmedFound { lines: string[]; problems: string[] }

/** frames for a dummy's name to fade in or out as he crosses into the yard or out of it */
const FADE_FRAMES = 90;

/** How many of the village's dummies show their names now. */
function namesShown(): number {
  return G.enemies.filter((foe) => foe.meter && foe.meter.readout.shown && foe.meter.readout.alpha > 0.002).length;
}

/** Where he stands, armed or not, and how many dummies' names show. */
async function heldAt(lab: Lab): Promise<{ armed: boolean; names: number }> {
  const [x, z] = yardToWorld(0, 0);
  await stand(lab, [x, z], 0);
  await lab.step(FADE_FRAMES);
  return { armed: G.player.armed, names: namesShown() };
}

/** In the chamber over the yard's ground: unarmed, no dummy's name shown (pictured as the player sees it). */
export async function chamberUnarmed(lab: Lab, moments: Pictured[]): Promise<UnarmedFound> {
  const here = await heldAt(lab);
  const note = 'in the chamber over the yard\'s ground: no skill bar, no dummies\' names';
  moments.push(await lab.screen('trials-chamber-unarmed', [note]));
  const problems: string[] = [];
  if (here.armed) problems.push('in the chamber over the yard\'s ground, he is armed (his skills cast)');
  if (here.names) problems.push(`in the chamber, ${here.names} training dummies' names show`);
  const said = `${here.armed ? 'armed' : 'unarmed'}, ${here.names} dummies' names shown`;
  return { lines: [`in the chamber over the yard's middle: ${said}`], problems };
}

/** The canary, out of doors in the yard itself: armed, and the dummies' names shown (else the check sees nothing). */
export async function yardArmed(lab: Lab): Promise<{ line: string; caught: boolean }> {
  const here = await heldAt(lab);
  const line = `canary: in the yard out of doors, ${here.armed ? 'armed' : 'unarmed'}, ${here.names} names shown`;
  return { line, caught: here.armed && here.names > 0 };
}
