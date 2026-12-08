// The ruins behind the hall of heroes on the village's minimap (world/places/ruins.ts): the sunken stair as a dark
// well with its steps across it and its pale walls round, the court of paving before it, its two gate pillars, and the
// flagstones along the ways round either side of the hall to it, so the way down reads on the minimap and the map
// (Kenneth's round 14: "make sure accesible from both sides"). From the stair's own data (data/trials.ts), so it
// follows the stair where it's moved.
import { alongPath, BACK_PATHS, CRACK, STAIR } from '../data/trials';

/** the stair's parts' inks: its well's dark, its steps' edges, its walls' and the court's stone, the edge round each */
const INK = { well: '#1d1c1a', step: 'rgba(150,146,136,.75)', wall: '#b9b2a2', court: 'rgba(196,188,170,.7)',
  edge: 'rgba(20,12,6,.85)' };
/** the court's reach either side of the stair's middle and up toward the hall from its top step (m), a pillar's side
 *  and how far out from the middle each stands (m), and a flagstone's side (m) */
const COURT = { half: 4.6, up: 3.3 };
const PILLAR = { side: 0.7, out: STAIR.half + STAIR.wall + 0.42, up: 0.5 };
const FLAG = 0.55;

/** A point `across` m across the stair and `up` m up from its top step toward the hall, in px. */
function at(s: number, across: number, up: number): [number, number] {
  const sin = Math.sin(CRACK.facing), cos = Math.cos(CRACK.facing);
  return [(CRACK.x + cos * across + sin * up) * s, (CRACK.z - sin * across + cos * up) * s];
}

/** A box in the stair's frame, from `across0`, `up0` to `across1`, `up1` (m), filled and edged. */
function box(c: CanvasRenderingContext2D, s: number, corners: readonly [number, number, number, number], fill: string,
  edge = true): void {
  const [a0, u0, a1, u1] = corners;
  c.beginPath();
  for (const [across, up] of [[a0, u0], [a1, u0], [a1, u1], [a0, u1]] as const) c.lineTo(...at(s, across, up));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (!edge) return;
  c.lineWidth = Math.max(0.6, 0.06 * s);
  c.strokeStyle = INK.edge;
  c.stroke();
}

/** The ruins' stair, court, pillars and paths, `s` px a metre. */
export function drawRuins(c: CanvasRenderingContext2D, s: number): void {
  for (const way of BACK_PATHS) {
    for (const [x, z] of alongPath(way, 0.85)) {
      c.fillStyle = INK.court;
      c.fillRect((x - FLAG / 2) * s, (z - FLAG / 2) * s, FLAG * s, FLAG * s);
    }
  }
  box(c, s, [-COURT.half, 0, COURT.half, COURT.up], INK.court, false);
  const run = STAIR.steps * STAIR.tread + STAIR.landing, side = STAIR.half + STAIR.wall;
  box(c, s, [-side, -run - STAIR.wall, side, 0], INK.wall);
  box(c, s, [-STAIR.half, -run, STAIR.half, 0], INK.well);
  c.strokeStyle = INK.step;
  c.lineWidth = Math.max(0.5, 0.05 * s);
  for (let k = 1; k <= STAIR.steps; k++) {
    c.beginPath();
    c.moveTo(...at(s, -STAIR.half, -k * STAIR.tread));
    c.lineTo(...at(s, STAIR.half, -k * STAIR.tread));
    c.stroke();
  }
  for (const sign of [-1, 1]) {
    const middle = sign * PILLAR.out, half = PILLAR.side / 2;
    box(c, s, [middle - half, PILLAR.up - half, middle + half, PILLAR.up + half], INK.wall);
  }
}
