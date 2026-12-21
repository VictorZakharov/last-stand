// `lab ui --states versus`' reflexes: a possessed foe never ducks or blinks out of a hero's attack by itself, its
// player's key alone does (`canEvade` in entities/evade.ts; from play: "mushrooms have autohide that doesn't trigger a
// cooldown.... when possessed it should be up to player to autohide, check witches too... they should not
// autoteleport"). The played witch, turned to the hero, is shot at by him in her sight again and again, each roll as
// the game rolls it (`evades`): none may take her out of it. Its canary lets a played foe evade as it did
// (`EVADE_PLAYED.left` off), which at her even chance blinks her out of the first rolls.
import { G } from '../../../src/state';
import { EVADE_PLAYED, evades, type Threat } from '../../../src/entities/evade';
import type { Enemy } from '../../../src/entities/enemy';
import type { Found, Planted } from './uiKit';
import type { Lab } from './lab';

/** the canary's plant: a played foe evading by itself */
export const EVADE_CANARY: Planted = { name: 'a played foe evaded a shot by itself', what: 'the reflexes left on' };

/** the shots rolled at her: at an even chance, one in 4096 would pass the canary by */
const SHOTS = 12;
/** a shot's half width (m), an arrow's */
const SHOT_HALF = 0.3;

/** A shot from the hero at foe `foe`, flying straight at her. */
function shotAt(foe: Enemy): Threat {
  const from = G.player.pos;
  const dx = foe.pos.x - from.x;
  const dz = foe.pos.z - from.z;
  const far = Math.hypot(dx, dz) || 1;
  return { kind: 'shot', x: from.x, z: from.z, way: { x: dx / far, z: dz / far }, half: SHOT_HALF };
}

/** The played witch `foe` shot at `SHOTS` times in her sight: the times she got out of it. */
export async function evadeLeft(lab: Lab, foe: Enemy, canary: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  EVADE_PLAYED.left = !canary;
  let evaded = 0;
  try {
    for (let shot = 0; shot < SHOTS; shot++) {
      foe.faceTo(G.player.pos.x, G.player.pos.z);
      if (evades(foe, G.player, shotAt(foe))) evaded++;
      await lab.step(1);
    }
  } finally {
    EVADE_PLAYED.left = true;
  }
  found.lines.push(`versus reflexes: the played ${foe.def.name} shot at ${SHOTS} times in her sight, evaded ${evaded}`);
  if (evaded > 0) found.problems.push(`versus: ${EVADE_CANARY.name}`);
  return found;
}
