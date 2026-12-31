// The Warrior's demonstration is a pose only. It never casts, hits a target or changes combat timing.
import { chainLink, cleaveBeat, type CleaveMove, type Style } from '../combat/cleaveMotion';
import { BRACE, bracing, heldPower, STRIKES } from '../combat/heldStrikes';
import { SwordStroke } from '../combat/swordStroke';
import type { ActionState, Gear } from '../types';

const PUNCH = 0.5 / 0.455;
// Seconds from the first reach for the hilt. The hand closes slowly, then the cut accelerates
// straight through contact and the blade eases back to guard (tools/pose/motions/hall-swing.json).
const GRIP = 0.64, IMPACT = 0.81, GUARD = 1.36;

function styleOf(gear: Gear): Style {
  if (gear.offWeapon) return 'dual';
  if (gear.shield) return 'shield';
  if (gear.weapon === 'Greatsword') return 'greatsword';
  if (gear.weapon === 'Greataxe') return 'greataxe';
  if (gear.weapon === 'Maul') return 'maul';
  return 'single';
}

/** Time for the action and the return to rest. */
export const warriorShowTime = (gear: Gear): number => (gear.weapon ? GUARD : PUNCH) + 0.9;

export function warriorShow(gear: Gear, elapsed: number): ActionState | null {
  if (!gear.weapon) return elapsed < PUNCH ? { name: 'punch', hand: -1, t: elapsed / PUNCH } : null;
  if (elapsed >= GUARD) return null;
  const move: CleaveMove = { style: styleOf(gear), cut: 'hew', side: 1 };
  const { beat, wind, out } = STRIKES.right;
  const held = elapsed < GRIP;
  const grip = Math.min(1, elapsed / GRIP);
  const time = held ? wind * beat * grip : elapsed < IMPACT
    ? wind * (beat + (1 - beat) * (elapsed - GRIP) / (IMPACT - GRIP))
    : wind + out * (elapsed - IMPACT) / (GUARD - IMPACT);
  if (!held) {
    move.strike = 'right';
    move.power = heldPower(GRIP);
  }
  const cleave = cleaveBeat(move, time, wind, wind + out, 0, 0);
  cleave.stroke = new SwordStroke(wind, out, 1.26).at(time, false, chainLink(move));
  cleave.chained = true;
  cleave.bodies = [];
  cleave.room = 1;
  if (held) {
    cleave.brace = {
      ...bracing('right', GRIP / BRACE.settle), held: elapsed, since: elapsed, chosen: true, shown: true, pulled: 'right',
    };
  }
  return { name: 'swing', t: cleave.beat / 2, cleave, hand: 1 };
}
