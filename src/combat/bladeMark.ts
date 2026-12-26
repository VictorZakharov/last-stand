// What a skill's blade leaves where it lands on a foe, as Rending Cleave's does: the slash and its sparks, and a wound burning
// on the body it cut (`fx/strikeMark.ts`, `fx/wound.ts`); a mace or a maul crushes, and leaves none.
import { Vec3 } from '../engine/api/index.ts';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import { cutLine } from '../fx/cutLine';
import { strikeMark } from '../fx/strikeMark';
import { openWound, woundedPart } from '../fx/wound';

interface Blade {
  /** the way it goes where it lands (the world's) */
  way: Vec3;
  /** which hand's (0 the right's) */
  hand?: number;
  colour: number;
  /** how large its mark is and how deep its wound, a quick one-handed cut's 1 */
  size?: number;
  /** what it dealt: a blow that did nothing leaves no wound */
  dealt: number;
}

const CHIPS = 0x8f887a;
/** how far up a foe it lands (a share of its height) */
const HIGH = 0.62;

export function markBlade(player: Player, foe: Enemy, { way, hand = 0, colour, size = 1, dealt }: Blade): void {
  const weapon = hand === 1 ? player.gear.offWeapon ?? player.gear.weapon : player.gear.weapon;
  const blunt = weapon === 'Mace' || weapon === 'Maul', great = player.gear.twoHanded ? 1.3 : 1;
  const into = new Vec3(foe.pos.x - player.pos.x, 0, foe.pos.z - player.pos.z);
  if (into.lengthSq() < 1e-4) into.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  into.normalize();
  const goes = way.clone().normalize(), line = blunt ? undefined : cutLine(goes, into);
  const at = new Vec3(foe.pos.x - into.x * foe.radius, foe.worldY + foe.height * HIGH, foe.pos.z - into.z * foe.radius);
  const on = foe.model.joints?.chest ?? foe.model.head ?? foe.obj;
  strikeMark({ form: blunt ? 'crush' : 'cut', at, way: goes, line, colour, on, chips: CHIPS, size: size * great * (player.eyes ? 0.6 : 1) });
  if (!line || dealt <= 0) return;
  openWound({ kit: foe.model.kit.u, on: foe.model.joints ? woundedPart(foe.model.joints, at) : on, at, way: line, into, tall: foe.height,
    clear: foe.radius * (player.eyes ? 0.4 : 1), hard: 0.9 * size * great });
}
