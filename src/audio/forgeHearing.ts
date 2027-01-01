import { voice } from '../core/audio';
import { HALL, inHall, TERRACE } from '../data/village';
import { on } from '../events';
import { G } from '../state';
import type { voiceOffset } from './speech';

// The Hall can be walked into without changing rooms. Ease from the direct sound to the opening
// over the first two metres inside. The hero selection screen has its own mute.
function forgeDoor() {
  const p = G.player;
  if (!p || G.arena.room || G.arena.hallShown || !inHall(p.pos.x, p.pos.z) ||
      p.obj.position.y <= TERRACE.high - .1) return null;
  const x = TERRACE.x - p.pos.x, z = HALL.door - p.pos.z;
  const depth = Math.hypot(Math.max(0, Math.abs(x) - HALL.doorHalf), HALL.inFront - p.pos.z);
  return { x, z, inside: Math.hypot(x, z), amount: Math.min(1, depth / 2) };
}

// The forge and cart are short one-shots. Filter each at the strike and cut off any still playing
// when the view changes, without touching other effects or the music.
const active = new Set<GainNode>();
function quiet(): void {
  for (const out of active) out.disconnect();
  active.clear();
}
on('hallShown', quiet);
on('roomShown', quiet);
on('biomeChanged', quiet);

export function forgeEffect(fadeIn: number, wet: number) {
  const door = forgeDoor();
  const lowpass = door ? 16000 * .08 ** door.amount : 0;
  return voice(fadeIn, wet, undefined, { active, lowpass });
}

// The anvil is already 18.3 m from the opening. Apply the existing 2% gate there, then let
// what reaches the door fade over the next 8 m instead of cutting it off at the threshold.
function outside(distance: number, reach: number): number {
  const level = Math.max(0, (reach - distance) / (reach - 4)) ** 2;
  return level > .02 ? Math.min(1, level) : 0;
}

/** The smith's work and the cart stay at full level for the first four metres outdoors. */
export function forgeLevel(dx: number, dz: number, reach: number): number {
  const door = forgeDoor(), direct = outside(Math.hypot(dx, dz), reach);
  if (!door) return direct;
  const atDoor = outside(Math.hypot(dx - door.x, dz - door.z), reach);
  const via = atDoor * Math.max(0, 1 - door.inside / 8) ** 2;
  return direct + (via - direct) * door.amount;
}

/** Keep the path length for falloff while turning the voice toward the open door. */
export function throughForgeDoor(offset: ReturnType<typeof voiceOffset>): number {
  const door = forgeDoor();
  if (!door) return 0;
  const [dx, , dz] = offset, direct = Math.hypot(dx, dz);
  const x = dx * (1 - door.amount) + door.x * direct / door.inside * door.amount;
  const z = dz * (1 - door.amount) + door.z * direct / door.inside * door.amount;
  const via = Math.hypot(dx - door.x, dz - door.z) + door.inside;
  const scale = (direct + (via - direct) * door.amount) / Math.max(.001, Math.hypot(x, z));
  offset[0] = x * scale;
  offset[2] = z * scale;
  return door.amount;
}
