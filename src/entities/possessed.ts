// A foe a Versus mob player possesses (net/versus.ts), driven where the fight is simulated by the controls its player
// sends: he walks it where he steers it, it faces where he aims, and each of its moves is on a key of his (`foeMoves.ts`:
// a husk's swing, a caster's bolt and blink, a brute's slam and throw, a boss's kit), made where he aims as he presses
// it, held to its own cooldown; every one still through `fx` in enemyAI.ts, each game judging its own hero. A way of
// fighting with no moves given (a boss whose kit isn't yet) runs its own AI at the hero nearest his aim while he holds
// its first key.
// A lure draws it no more, and the Rust swarm's fast path never takes it (`Enemy.updatePreWasm`).
import { G } from '../state';
import { AI } from './enemyAI';
import { energyOf, fillEnergy, makeMove, movesOf, ownFrame } from './foeMoves';
import type { Enemy } from './enemy';
import type { Player } from './player';

/** A possessed foe's player's controls: his steering (unit, the world's x and z), his aim on the floor, attack held. */
export interface Control {
  /** the player's peer id */
  by: string;
  mx: number;
  mz: number;
  ax: number;
  az: number;
  /** the move held (its place in `movesOf`), -1 none */
  move: number;
  /** when they were last heard (game time) */
  heard: number;
}

/** how far from the aim a hero may stand and still be the one attacked (m, past his body) */
const AIM_NEAR = 6;

/** every possessed foe by id, on the game that simulates the fight */
const controls = new Map<number, Control>();

/** Every possessed foe's controls (the simulator's). */
export const controlled = (): ReadonlyMap<number, Control> => controls;
/** A possessed foe's controls (none: not possessed here). */
export const controlFor = (id: number): Control | undefined => controls.get(id);
/** Whether foe `e` is driven by a player here. */
export const possessed = (e: Enemy): boolean => controls.has(e.id);

/** Foe `e` taken over by the player with peer id `by`, standing still till his controls come. */
export function takeOver(e: Enemy, by: string): void {
  controls.set(e.id, { by, mx: 0, mz: 0, ax: e.pos.x + Math.sin(e.facing), az: e.pos.z + Math.cos(e.facing), move: -1, heard: G.time });
  e.lure = null;
  fillEnergy(e);
}

/** told a move made, its seconds till it's ready again and the foe's energy left, as it's made (net/versus.ts) */
export const moveMade = { tell: (_e: Enemy, _move: number, _every: number, _energy: number): void => {} };

/** Foe `id` let go: its own AI again. */
export function letGoOf(id: number): void { controls.delete(id); }

/** The hero in the fight nearest the aim (x, z), within `AIM_NEAR` past his body, or null. */
function aimedHero(x: number, z: number): Player | null {
  let best: Player | null = null, bd = Infinity;
  for (const p of G.players) {
    if (!p.active) continue;
    const d = Math.hypot(p.pos.x - x, p.pos.z - z) - p.radius;
    if (d < bd) { bd = d; best = p; }
  }
  return bd <= AIM_NEAR ? best : null;
}

/**
 * A frame of foe `e`'s mind, where the fight is simulated: false if no player drives it (its own AI thinks), else
 * driven here by its player's controls, as `Enemy.tickAi` would have it think.
 */
export function drive(e: Enemy, dt: number): boolean {
  const c = controls.get(e.id);
  if (!c) return false;
  if (ownFrame(e, dt)) return true;
  const hero = aimedHero(c.ax, c.az);
  const moves = movesOf(e).length > 0;
  const byAI = !moves && c.move === 0 && !!hero;
  if (byAI) {
    e.target = hero;
    AI[e.def.ai](e, dt);
  } else if (moves && c.move >= 0) {
    const every = makeMove(e, c.move, { x: c.ax, z: c.az, hero });
    if (every !== null) moveMade.tell(e, c.move, every, energyOf(e));
  }
  if (!byAI && !e.action) {
    // (turned to the aim, or to where it walks with none)
    const ax = c.ax - e.pos.x, az = c.az - e.pos.z;
    if (ax * ax + az * az > 0.04) e.faceTo(c.ax, c.az);
    else if (c.mx || c.mz) e.faceTo(e.pos.x + c.mx, e.pos.z + c.mz);
  }
  // (his steering over the AI's; with none, the AI's own walk into reach as he attacks, else standing)
  const steer = Math.hypot(c.mx, c.mz);
  if (steer > 0.05) {
    const k = Math.min(1, steer) / steer;
    e.desired.set(c.mx * k * e.speed, 0, c.mz * k * e.speed);
  } else if (!byAI) e.desired.set(0, 0, 0);
  return true;
}
