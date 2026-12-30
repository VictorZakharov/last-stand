// A hero's grown head under what covers it: his ears pressed to his skull by a helm, his hair lying flat under a hood.
import { Attribute, Geometry } from '../../../engine/api/index.ts';

/** how much of what an ear stands out further is left of it under a helm */
const PRESSED = 0.08;
/** His skin with nothing of his head further than `within` from its middle but the little `PRESSED` leaves: his ears. */
export function underHelm(bare: Geometry, within: number): Geometry {
  const pressed = Object.assign(new Geometry(), { index: bare.index });
  Object.assign(pressed.attributes, bare.attributes);
  const places = (bare.attributes.position.array as Float32Array).slice();
  for (let at = 0; at < places.length; at += 3) {
    const over = Math.abs(places[at]) - within;
    if (over > 0) places[at] = Math.sign(places[at]) * (within + PRESSED * over);
  }
  pressed.setAttribute('position', new Attribute(places, 3));
  return pressed;
}

/** How far his head's skin is from its middle each way over his eyes: the way as two turns of 15 degrees. */
export interface Skull { up: number; far: Float32Array }
const TURNS = 24, RISES = 12;
const wayOf = (x: number, y: number, z: number, away: number): [number, number] =>
  [(Math.atan2(x, z) / (2 * Math.PI) + 0.5) * TURNS, Math.acos(Math.max(-1, Math.min(1, y / away))) / Math.PI * RISES];
/** the middle of his head behind his eyes (m) */
const BEHIND = -0.02;
export function skullOf(skin: Float32Array, up: number): Skull {
  const far = new Float32Array(TURNS * RISES);
  for (let at = 0; at < skin.length; at += 3) {
    const [x, y, z] = [skin[at], skin[at + 1] - up, skin[at + 2] - BEHIND], away = Math.hypot(x, y, z);
    // (his ears stand out of it)
    if (y < 0 || (Math.abs(x) > 0.08 && y < 0.03)) continue;
    const [turn, rise] = wayOf(x, y, z, away), cell = Math.min(RISES - 1, Math.floor(rise)) * TURNS + Math.floor(turn) % TURNS;
    far[cell] = Math.max(far[cell], away);
  }
  return { up, far };
}

/** A scalp's hair lying as flat as under a hood: what stands further off his skull than `LYING.whole` brought down to it
 *  but for `LYING.left` of it. */
const LYING = { whole: 0.003, left: 0.12 };
export function flattened(bare: Geometry, { up, far }: Skull): Geometry {
  const flat = Object.assign(new Geometry(), { index: bare.index });
  Object.assign(flat.attributes, bare.attributes);
  const places = (bare.attributes.position.array as Float32Array).slice();
  const cell = (turn: number, rise: number): number => far[Math.min(RISES - 1, Math.max(0, rise)) * TURNS + (turn + TURNS) % TURNS];
  for (let at = 0; at < places.length; at += 3) {
    const [x, y, z] = [places[at], places[at + 1] - up, places[at + 2] - BEHIND], away = Math.hypot(x, y, z);
    if (y <= 0) continue;
    // (between the four ways next to it: by one alone, each made a step in his hair)
    const [turn, rise] = wayOf(x, y, z, away), [t, r] = [turn - 0.5, rise - 0.5], [t0, r0] = [Math.floor(t), Math.floor(r)];
    const across = (row: number): number => cell(t0, row) + (cell(t0 + 1, row) - cell(t0, row)) * (t - t0);
    const skin = across(r0) + (across(r0 + 1) - across(r0)) * (r - r0), over = away - skin - LYING.whole;
    if (over <= 0 || skin <= 0) continue;
    const by = 1 - over * (1 - LYING.left) * Math.min(1, y / 0.03) / away;
    places[at] = x * by;
    places[at + 1] = y * by + up;
    places[at + 2] = z * by + BEHIND;
  }
  flat.setAttribute('position', new Attribute(places, 3));
  return flat;
}
