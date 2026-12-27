// A Versus mob player's run, on his own game (net/versus.ts): his hero out of it from its start, he begins as a free
// camera with no body, seen from above, the world drawn in black and white (from the owner: "human players playing as
// mobs spawn in black/white, top down view... free cam mode"). WASD or the move stick fly it; the foe under the cursor
// (on touch, the one nearest the screen's middle) is outlined, and a click, E or the HUD's Possess asks for it ("they
// can point to any enemy and possess it"). Possessed, the colour comes back and he plays it ("once possessed, color
// returns, and they play from that enemy, in any mode, top down, first person or 3rd person"): the camera on it, in
// the view he picks (V), WASD steering it, the aim where the cursor points, and every move it has on a key of its own
// (entities/foeMoves.ts: 1 to 6, the left button or Space its first, the right its second, or the bar's slots), each
// held to its cooldown. R or the HUD's Let go gives it up; its
// death does too. Either way he's the free camera again, over where it stood. Every possessed foe wears its player's
// name tag over it, on every game (`updateVersusTags`), so the heroes can tell it.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { ARENA } from '../data/balance';
import { input, isDown, overPanels, wasPressed } from '../core/input';
import { cameraYaw, frameShoulderOf, viewMode } from '../core/renderer';
import { outlineTargets } from '../combat/skills/targetOutline';
import { anchorLabel, removeLabel } from '../ui/floaters';
import { ORDER, type Label } from '../ui/overlay/layer';
import { createBarParts, updateBarShare, FOE_NAME, HERO_FOE_BAR, type ComposedBar } from '../ui/overlay/bars';
import { banner } from '../ui/hud';
import { greyView } from '../engine/greyGrade';
import type { Enemy } from '../entities/enemy';
import type { Watch } from './spectate';
import {
  askPossess, cannotPossess, letGo, playsMobs, possessedFoes, possessedHere, possessionAsked, sendControls, versusRunReset,
} from '../net/versus';

/** how fast the free camera flies (m/s), and the height it's framed at (m) */
const FLY = 13;
const EYE = 1.7;
/** how near the aim a foe is pointed at when the cursor isn't on its body (m, past its body); on touch, the screen's
 *  middle */
const POINT_NEAR = { cursor: 1.5, touch: 5 } as const;
/** how fast the world's colour drains and comes back (a share a second) */
const GREY_RATE = 2.5;

const state = {
  /** whether this game was a mob player's run last frame (its start and end found by the change) */
  on: false,
  freeAt: new Vec3(),
  /** the foe pointed at now (none: nothing to possess) */
  pointed: null as Enemy | null,
  /** the foes a card or a row of the HUD's points at, the one it would take first (ui/screens/warband) */
  hud: [] as readonly Enemy[],
  /** how grey the world is drawn (0 to 1) */
  grey: 0,
  /** a move asked for by the bar (a click or a tap), held a moment so the controls sent carry it: its place, -1 none */
  asked: -1,
  askedUntil: 0,
  /** the run begun: its view from above, which main.ts's view takes (`takeTopView`) */
  fromAbove: false,
  /** the foe played through its eyes, its body hidden (its head and arms filled the view, as a hero's would) */
  unseen: null as Enemy | null,
};

/** Whether a mob player's run has just begun, so the game's view goes top-down (once: main.ts's `syncView`, whose
 *  view V cycles; set straight on the camera, it was put back to the view before on the next frame). */
export function takeTopView(): boolean {
  const want = state.fromAbove;
  state.fromAbove = false;
  return want;
}

/** Whether this game's player plays the foes with none possessed, his free camera a ghost over the field: seen from
 *  above alone (from play: "being killed in 3rd person or 1st, should move back to top down view.... while in ghost
 *  mode should not be possible to change to 3rd or 1st"). `GHOST_VIEW.kept` off is the lab's canary (the view V
 *  picked kept through a foe's death, and V free as a ghost, as it was). */
export const ghostSeesFromAbove = (): boolean => GHOST_VIEW.kept && playsMobs() && !possessedHere();
/** a lab canary's switch */
export const GHOST_VIEW = { kept: true };

/** How grey the world is drawn for this game's player (0: as ever, 1: black and white), read by the engine's grade. */
export const versusGrey = (): number => state.grey;
/** The foe this mob player points at now (the HUD's Possess, the lab). */
export const pointedFoe = (): Enemy | null => state.pointed;
/** The HUD points at `foes` (the first the one it takes; none: at nobody): they're outlined, and E takes the first. */
export function hudPoints(foes: readonly Enemy[]): void { state.hud = foes; }
/** the marker at (x, y) css px of the screen's edge, its foe (ui/screens/warband/pointers.ts) */
let atEdge: ((x: number, y: number, touch: boolean) => Enemy | null) | null = null;
/** The markers at the screen's edge picked by `pick`: the mouse over one points at its foe, a finger's tap takes it. */
export function pickAtEdge(pick: (x: number, y: number, touch: boolean) => Enemy | null): void {
  atEdge = pick;
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !ghostHere() || G.menuOpen || overPanels.at(e.clientX, e.clientY)) return;
    const foe = pick(e.clientX, e.clientY, true);
    if (!foe) return;
    // (the finger is the marker's: the move stick's pad under it hears nothing)
    e.stopPropagation();
    e.preventDefault();
    askPossess(foe);
  }, true);
}
const ghostHere = (): boolean => state.on && !possessedHere();
/** how long a move asked for by the bar is held in the controls (s): past a send's spacing, so none is lost */
const ASKED_FOR = 0.15;
/** The bar's slot `i` pressed: the foe's move `i` asked for. */
export function pressMove(i: number): void {
  state.asked = i;
  state.askedUntil = G.time + ASKED_FOR;
}
/**
 * the keys of a foe's moves, in their order: the left button (or Space) its first, the right its second, then 1, 2, 3
 * and 4 the rest, as a hero's bar has them (from the owner: "why skills are on 3-4, and leaving 1-2 empty... move them
 * to 1-2 instead": the third was on 3, 1 and 2 doubling the buttons)
 */
export const MOVE_KEYS = ['mouse0', 'mouse2', '1', '2', '3', '4'] as const;
/** Each move's key as its slot names it. */
export const MOVE_KEY_NAMES = ['LMB', 'RMB', '1', '2', '3', '4'] as const;

/** The move this game's player presses now (-1 none). */
function movePressed(keys: boolean): number {
  if (state.asked >= 0 && G.time < state.askedUntil) return state.asked;
  state.asked = -1;
  if (!keys) return -1;
  for (let i = 2; i < MOVE_KEYS.length; i++) if (isDown(MOVE_KEYS[i])) return i;
  const mouse = !input.mouse.overUI && !input.touchMode;
  if ((mouse && isDown('mouse0')) || isDown('space')) return 0;
  if (mouse && isDown('mouse2')) return 1;
  return -1;
}
/** The HUD's Possess: the foe pointed at asked for. */
export function possessPointed(): void { if (state.pointed) askPossess(state.pointed); }

/** The free camera put over `at` (the lab's set-ups, a foe let go). */
export function flyTo(at: { x: number; z: number }): void { state.freeAt.set(at.x, 0, at.z); }
/** Where the free camera is now. */
export const freeCamAt = (): Vec3 => state.freeAt;

/** WASD or the move stick as a way on the floor, as the camera faces (unit at most). */
function steering(out: { x: number; z: number }): void {
  let mx = 0, mz = 0;
  if (isDown('w') || isDown('arrowup')) mz -= 1;
  if (isDown('s') || isDown('arrowdown')) mz += 1;
  if (isDown('a') || isDown('arrowleft')) mx -= 1;
  if (isDown('d') || isDown('arrowright')) mx += 1;
  if (!mx && !mz) { mx = input.stick.x; mz = input.stick.y; }
  const len = Math.hypot(mx, mz);
  const k = len > 1 ? 1 / len : 1;
  const yaw = cameraYaw(), cy = Math.cos(yaw), sy = Math.sin(yaw);
  out.x = (mx * cy + mz * sy) * k;
  out.z = (mz * cy - mx * sy) * k;
}
const _way = { x: 0, z: 0 };

/** The foe pointed at: the one under the cursor, else the nearest the aim on the floor (on touch, the screen's
 *  middle, where the free camera looks), within reach of it. */
function pointAt(): Enemy | null {
  const byHud = state.hud.find((e) => !cannotPossess(e));
  if (byHud) return byHud;
  if (!input.touchMode) {
    // (over the HUD the cursor points at nothing behind it)
    if (input.mouse.overUI) return null;
    const marked = atEdge?.(input.mouse.x, input.mouse.y, false);
    if (marked) return marked;
  }
  if (!input.touchMode && input.foe && input.foe.alive && !cannotPossess(input.foe)) return input.foe;
  const at = input.touchMode ? state.freeAt : input.ground, near = input.touchMode ? POINT_NEAR.touch : POINT_NEAR.cursor;
  let best: Enemy | null = null, bd = Infinity;
  for (const e of G.enemies) {
    if (cannotPossess(e)) continue;
    const d = Math.hypot(e.pos.x - at.x, e.pos.z - at.z) - e.radius;
    if (d < bd) { bd = d; best = e; }
  }
  return bd <= near ? best : null;
}

/** A mob player's run begun: from above, over the battleground's middle. */
function begin(): void {
  state.on = true;
  state.grey = 1;
  state.pointed = null;
  versusRunReset();
  state.fromAbove = true;
  state.freeAt.set(0, 0, 0);
  banner('Versus · You play the foes', 'Pick a foe: in the arena, on its card or by its marker at the edge');
}

function end(): void {
  state.on = false;
  state.pointed = null;
  state.hud = [];
  state.grey = greyView.share = 0;
  hideThroughEyes(null);
  frameShoulderOf(null);
  versusRunReset();
}

/** The foe `foe`'s body hidden while it's played through its eyes, shown again otherwise. */
function hideThroughEyes(foe: Enemy | null): void {
  const eyes = foe && viewMode() === 'first' ? foe : null;
  if (state.unseen === eyes) return;
  if (state.unseen) state.unseen.obj.visible = true;
  state.unseen = eyes;
  if (eyes) eyes.obj.visible = false;
}

/**
 * Where the camera looks for a mob player, and his controls, each frame (main.ts's `cameraFocus`): null on any other
 * game, or out of a Versus run. `keys`: nothing over the game.
 */
export function versusFocus(dt: number, keys: boolean): Watch | null {
  const mob = playsMobs();
  if (mob !== state.on) (mob ? begin : end)();
  if (!mob) return null;
  const foe = possessedHere();
  state.grey = Math.max(0, Math.min(1, state.grey + (foe ? -1 : 1) * GREY_RATE * dt));
  greyView.share = state.grey;
  hideThroughEyes(foe);
  frameShoulderOf(foe);
  if (foe) return playFoe(foe, keys);
  if (keys) steering(_way);
  else _way.x = _way.z = 0;
  state.freeAt.x += _way.x * FLY * dt;
  state.freeAt.z += _way.z * FLY * dt;
  const out = Math.hypot(state.freeAt.x, state.freeAt.z);
  if (out > ARENA.radius) state.freeAt.multiplyScalar(ARENA.radius / out);
  state.pointed = possessionAsked() >= 0 ? state.pointed : pointAt();
  if (state.hud.length > 1) outlineTargets(state.hud, 0.9);
  else if (state.pointed) outlineTargets([state.pointed], 0.9);
  const click = keys && !input.mouse.overUI && !input.touchMode && wasPressed('mouse0');
  if (state.pointed && (click || (keys && wasPressed('e')))) askPossess(state.pointed);
  return { player: null, pos: state.freeAt, height: EYE };
}

/** A frame of playing foe `foe`: its controls sent, the camera on it. */
function playFoe(foe: Enemy, keys: boolean): Watch {
  state.pointed = null;
  state.hud = [];
  if (keys) steering(_way);
  else _way.x = _way.z = 0;
  const move = movePressed(keys);
  // (aimed on touch at the hero nearest it: the cursor's floor point is the touch stick's)
  const aim = input.touchMode ? nearestHero(foe) ?? foe.pos : input.ground;
  sendControls({ mx: _way.x, mz: _way.z, ax: aim.x, az: aim.z, move });
  if (keys && wasPressed('r')) {
    flyTo(foe.pos);
    letGo();
  }
  state.freeAt.set(foe.pos.x, 0, foe.pos.z);
  return { player: null, pos: foe.pos, height: foe.height };
}

function nearestHero(foe: Enemy): Vec3 | null {
  let best: Vec3 | null = null, bd = Infinity;
  for (const p of G.players) {
    if (!p.active) continue;
    const d = Math.hypot(p.pos.x - foe.pos.x, p.pos.z - foe.pos.z);
    if (d < bd) { bd = d; best = p.pos; }
  }
  return best;
}

/** The HUD's Let go (touch, a click). */
export function letGoOfFoe(): void {
  const foe = possessedHere();
  if (foe) flyTo(foe.pos);
  letGo();
}

/** Whether the view through the foe's eyes would put the camera inside its body: its body hidden then. */
export const throughFoesEyes = (): boolean => !!possessedHere() && viewMode() === 'first';

// --- the name tags over the possessed foes, on every game ------------------------------------------------------
interface FoeTag { label: Label; key: string; bar: ComposedBar | null }
const tags = new Map<Enemy, FoeTag>();

/** Every frame on every game: each possessed foe's player's name tag over it, its life under it. */
export function updateVersusTags(): void {
  const now = possessedFoes();
  for (const [foe, t] of tags) {
    if (now.some((p) => p.foe === foe)) continue;
    removeLabel(t.label);
    tags.delete(foe);
  }
  for (const { foe, tag, mine } of now) {
    // (his own foe through its eyes: no tag in his face)
    let t = tags.get(foe);
    if (mine && throughFoesEyes()) {
      if (t) { removeLabel(t.label); tags.delete(foe); }
      continue;
    }
    if (!t) {
      const label = anchorLabel(ORDER.tag, () => (foe.alive ? { x: foe.pos.x, y: foe.overHead + 0.55, z: foe.pos.z } : null));
      t = { label, key: '', bar: null };
      tags.set(foe, t);
    }
    const share = Math.max(0, foe.life / foe.maxLife);
    const name = tag || 'A player';
    if (t.key !== name || !t.bar) {
      t.key = name;
      t.bar = createBarParts({ ...HERO_FOE_BAR, name, nameStyle: FOE_NAME }, share);
      t.label.showParts(t.bar.parts);
    } else updateBarShare(t.bar, share);
  }
}
