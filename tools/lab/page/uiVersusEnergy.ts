// `lab ui --states versus`' energy (entities/foeMoves.ts `FOE_ENERGY`): a Rift Witch played, its energy full as it's
// taken, its Blink costing what its card says and the right orb reading what's left, then its energy planted at none:
// the Blink's slot dimmed and a press of it refused, until it has filled again. Its canary fills the witch's energy
// before every frame, so the plant never holds.
import { G } from '../../../src/state';
import {
  FOE_ENERGY, energyOf, fillEnergy, makeMove, moveCost, moveIn, movesOf, setEnergy, type MoveAim,
} from '../../../src/entities/foeMoves';
import type { Enemy } from '../../../src/entities/enemy';
import type { Found, Planted } from './uiKit';
import type { Lab } from './lab';

/** the canary's plant: the energy filled before every frame */
export const ENERGY_CANARY: Planted = { name: 'a move it couldn\'t pay for was made', what: 'the energy never spent' };

/** the move whose energy is read: the witch's Blink, her second */
const BLINK = 1;
/** the most frames a move or its cooldown is waited for */
const WAIT_FRAMES = 400;
/** the frames the orb is read after a refusal */
const REFUSED_FRAMES = 40;

/** how far the Blink is aimed, towards the arena's middle (m): open ground, so only its energy refuses it */
const AIM_OFF = 4;

/** Open ground `AIM_OFF` m from foe `foe` towards the arena's middle. */
function aimOpen(foe: Enemy): MoveAim {
  const out = Math.hypot(foe.pos.x, foe.pos.z) || 1;
  const k = Math.max(0, out - AIM_OFF) / out;
  return { x: foe.pos.x * k, z: foe.pos.z * k, hero: null };
}

/** The right orb's reading. */
const orbReads = (): string => document.querySelector('#bottombar .bar.energy .txt')?.textContent?.trim() ?? '';
/** Whether the bottom bar's slot `i` is drawn short of energy. */
const slotShort = (i: number): boolean =>
  document.querySelectorAll<HTMLElement>('#hotbar .slot')[i]?.classList.contains('nomana') ?? false;

/** Frames stepped until `done`, at most `most`; whether it came. */
async function stepUntil(lab: Lab, done: () => boolean, most: number): Promise<boolean> {
  for (let frames = 0; frames < most; frames++) {
    if (done()) return true;
    await lab.step(1);
  }
  return done();
}

/** The canary's hook: the witch's energy filled before every frame. */
function plantFull(lab: Lab, foe: Enemy): () => void {
  const fill = (): void => fillEnergy(foe);
  lab.beforeFrame.push(fill);
  return () => lab.beforeFrame.splice(lab.beforeFrame.indexOf(fill), 1);
}

/** The witch `foe`'s energy read through a Blink paid for and one refused. */
export async function energyShown(lab: Lab, foe: Enemy, canary: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const blink = movesOf(foe)[BLINK];
  if (!blink || blink.name !== 'Blink') {
    found.problems.push(`versus: ${foe.def.name}'s second move isn't Blink`);
    return found;
  }
  const unplant = canary ? plantFull(lab, foe) : () => {};
  try {
    const cost = moveCost(foe, blink, BLINK);
    const full = orbReads();
    // (made as the simulator makes a pressed move: the press itself is `lab coop --scenarios versus`'s)
    const why = foe.action ? `its ${foe.action.name}` : moveIn(foe, BLINK) > 0 ? 'its cooldown' : '';
    const made = makeMove(foe, BLINK, aimOpen(foe)) !== null;
    await lab.step(2);
    const after = energyOf(foe);
    found.lines.push(
      `versus energy: full ${full}, Blink costs ${cost}, after it ${after.toFixed(1)} (orb ${orbReads()})`
    );
    if (!full.startsWith(`${FOE_ENERGY.pool} `))
      found.problems.push(`versus: the orb read ${full} as the foe was taken, not full`);
    if (!made) found.problems.push(`versus: the Blink was never made (${why || 'no spot'})`);
    else if (after > FOE_ENERGY.pool - cost + 1)
      found.problems.push(`versus: the Blink cost nothing (${after.toFixed(1)} left)`);
    await stepUntil(lab, () => moveIn(foe, BLINK) <= 0 && !foe.action, WAIT_FRAMES);
    setEnergy(foe, 0);
    await lab.step(2);
    const short = slotShort(BLINK);
    const time = G.time;
    const refused = makeMove(foe, BLINK, aimOpen(foe)) === null;
    await lab.step(REFUSED_FRAMES);
    found.lines.push(
      `versus energy: at none, the slot ${short ? 'dimmed' : 'lit'}, a press ${refused ? 'refused' : 'made'}` +
        ` (orb ${orbReads()} after ${(G.time - time).toFixed(2)} s)`
    );
    if (!short) found.problems.push("versus: the Blink's slot wasn't dimmed at no energy");
    if (!refused) found.problems.push(`versus: ${ENERGY_CANARY.name}`);
  } finally {
    unplant();
  }
  return found;
}
