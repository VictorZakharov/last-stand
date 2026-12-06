// Shared mutable game state. Systems read/write through this object instead of
// passing long parameter lists around. Keep it flat and documented.
import type { PerspectiveCamera, World } from './engine/api/index.ts';
import type { Arena } from './world/arena';
import type { Player } from './entities/player';
import type { Enemy } from './entities/enemy';
import type { Projectile } from './combat/projectiles';
import type { RunState } from './game/run';
import type { Profile } from './types';
import type { GameScreen } from './core/screen';

export interface GameState {
  time: number;                 // seconds since start (unpaused)
  dt: number;                   // frame delta (seconds, clamped)
  /** the game is stopped (solo pause) */
  paused: boolean;
  /** the pause menu is open: solo it stops the game, in co-op the game carries on behind it */
  menuOpen: boolean;
  /** a talk with one of the village's folk is up: his face's place in the world (m), or none (game/talkCam.ts) */
  talkFace: { x: number; y: number; z: number } | null;
  mode: 'menu' | 'run';

  // three.js core (set by core/renderer)
  scene: World;
  camera: PerspectiveCamera;
  /** the page's canvas and its size (the engine's: core/screen.ts) */
  renderer: GameScreen;

  // world
  arena: Arena;
  /** the local player (the one this game controls) */
  player: Player;
  /** every player, the local one first; co-op partners are remote */
  players: Player[];
  enemies: Enemy[];
  projectiles: Projectile[];

  // run / meta
  run: RunState | null;
  profile: Profile;
}

// Core references (scene, player, ...) are assigned during boot before the
// first frame, so they are typed as always present.
export const G = {
  time: 0,
  dt: 0,
  paused: false,
  menuOpen: false,

  mode: 'menu',
  talkFace: null,
  enemies: [],
  players: [],
  projectiles: [],
  run: null,
} as unknown as GameState;
