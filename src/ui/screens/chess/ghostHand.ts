// The Ghost's play at the tavern's table (Kenneth: "ghost moves the pieces in a spooky way, like an invisble ish hand
// that you can still see kinda ... hand behind piece, and hand goes with it so that is seems like his hand is moving
// it with his magic powers. Ghost itslef should not be visible, only the hand, it should not cut off suddently, rather
// very smoothly and slowly, so its not very noticable, when hand doing nothing its invisible"). On the Ghost's turn its
// move is thought out off the page's thread (./ghost.worker.ts); a pale hand then comes up out of nothing over the
// piece from the Ghost's side of the board, its palm toward it, a faint light under the piece; the piece goes, the hand
// going with it a little behind and over it; set down, the hand rises a little and is gone as slowly as it came. The
// hand is light added to what's behind it (the marks' own program, core/materials.ts `additive`: nothing compiles),
// its fingers and palm one mesh, a wisp trailing from its wrist fainter, ending in nothing.
import { Mesh, mergeGeometries, Node, Vec3, type Geometry } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { additive } from '../../../core/materials';
import { haloMap } from '../../../fx/effects';
import { pieceOn, sideOf } from '../../../world/chessTable';
import { chessMatch, ghostPlays, ghostSide, type Match } from '../../../net/chessMatch';
import { toFen, type Move } from '../../../chess/rules';
import { G } from '../../../state';

/**
 * How the hand comes and goes (s): coming up out of nothing, and going; the least it waits after the player's move is
 * set down before it comes (and some more at random), so it never answers at once. Where it is (m): behind the piece
 * from the Ghost's side and over it, risen as it goes; its fingers turned down toward the piece (rad); a breath's sway.
 * Its light: colour and strength, and the light under the piece (as bright, against the hand's).
 */
const HAND = {
  comes: 1.2, goes: 1.8, think: 0.6, thinkMore: 0.7,
  back: 0.075, over: 0.1, rises: 0.03, tilt: 0.55, sway: 0.004,
  color: 0xa8dcff, light: 0.42, glow: 0.7, glowSize: 0.032,
} as const;

/** what the hand is doing: nothing (out of sight), coming up over the piece, carrying it, going */
type Doing = 'idle' | 'coming' | 'carrying' | 'going';

let doing: Doing = 'idle';
/** the game and its move count the Ghost was asked for, and its answer when it came */
let asked: { id: string; n: number } | null = null;
let answer: Move | null = null;
/** time in this state (s), since the move was asked for and the wait then before it comes, how seen it is (0 to 1)
 *  and was as it began to go */
let since = 0, thought = 0, wait = 0, seen = 0, seenAsGone = 0;
/** the piece it carries and where it stands now (world) */
let piece: Node | null = null;
const at = new Vec3();
let worker: Worker | null = null;
let hand: { root: Node; tilt: Node; mats: ReturnType<typeof additive>[]; glow: Mesh; glowMat: ReturnType<typeof additive> }
  | null = null;
const ease = (t: number): number => t * t * (3 - 2 * t);

/** A phalanx along +z from the origin, `len` long, `r` round (its ends rounded into the next). */
const bone = (len: number, r: number): Geometry => shapes.capsule(r, Math.max(0.001, len - r), 4, 10)
  .rotateX(Math.PI / 2).translate(0, 0, len / 2);

/** A finger from `from`, its bones `lens` long, `r` round at its root (thinner to its tip), turned `yaw` and curling
 *  down by `curls` at each joint (rad). */
function finger(from: Vec3, lens: number[], r: number, yaw: number, curls: number[]): Geometry[] {
  const out: Geometry[] = [];
  const p = from.clone();
  let pitch = 0;
  lens.forEach((len, i) => {
    pitch += curls[i];
    out.push(bone(len, r * (1 - i * 0.12)).rotateX(pitch).rotateY(yaw).translate(p.x, p.y, p.z));
    p.x += Math.sin(yaw) * Math.cos(pitch) * len;
    p.y -= Math.sin(pitch) * len;
    p.z += Math.cos(yaw) * Math.cos(pitch) * len;
  });
  return out;
}

/** The hand made (once): its palm and fingers one mesh, the wisp from its wrist another fainter, the light under the
 *  piece a third (the halo's map); its fingers along +z, its palm down, under `tilt` turned down toward the piece. */
function makeHand(): NonNullable<typeof hand> {
  const parts: Geometry[] = [shapes.sphere(1, 16, 10).scale(0.04, 0.013, 0.048).translate(0, 0, 0.022)];
  // (index to little finger across +x to -x, a little apart, the little finger shorter and thinner)
  const fingers = [
    { x: 0.027, len: 0.04, r: 0.0085, yaw: 0.1 }, { x: 0.009, len: 0.044, r: 0.0085, yaw: 0.03 },
    { x: -0.009, len: 0.041, r: 0.008, yaw: -0.04 }, { x: -0.026, len: 0.032, r: 0.007, yaw: -0.13 },
  ];
  for (const f of fingers) {
    parts.push(...finger(new Vec3(f.x, 0, 0.06), [f.len, f.len * 0.62, f.len * 0.5], f.r, f.yaw, [0.22, 0.42, 0.32]));
  }
  parts.push(...finger(new Vec3(0.036, -0.004, 0.004), [0.036, 0.028], 0.0095, 0.85, [0.3, 0.2]));
  const body = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  // (the wrist thinning back into nothing)
  const wisp = shapes.cone(0.024, 0.14, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.07);
  const root = new Node(), tilt = new Node();
  root.name = 'ghost hand';
  root.add(tilt);
  const mats = [additive(HAND.color, HAND.light, 0), additive(HAND.color, HAND.light * 0.4, 0)];
  tilt.add(new Mesh(body, mats[0]), new Mesh(wisp, mats[1]));
  tilt.rotation.x = HAND.tilt;
  for (const m of tilt.children) (m as Mesh).castShadow = false;
  const glowMat = additive(HAND.color, HAND.glow, 0);
  glowMat.map = haloMap();
  const glow = new Mesh(shapes.plane(2, 2).rotateX(-Math.PI / 2), glowMat);
  glow.name = 'ghost glow';
  glow.scale.setScalar(HAND.glowSize);
  return { root, tilt, mats, glow, glowMat };
}

/** The Ghost's move asked for in game `m` as it stands. */
function ask(m: Match): void {
  asked = { id: m.id, n: m.game.moves.length };
  answer = null;
  worker ??= new Worker(new URL('./ghost.worker.ts', import.meta.url), { type: 'module', name: 'chess-ghost' });
  worker.onmessage = (e: MessageEvent<{ id: string; n: number; move: Move | null }>) => {
    if (asked && e.data.id === asked.id && e.data.n === asked.n) answer = e.data.move;
  };
  worker.postMessage({ id: m.id, n: asked.n, fen: toFen(m.game.pos), level: m.ghost });
}

/** Whether it's the Ghost's move in `m`, nothing else under way (`busy`: the board's pieces still going). */
const ghostToMove = (m: Match | null, busy: boolean): m is Match =>
  !!m && m.phase === 'playing' && !m.game.ending && m.game.turn === ghostSide(m) && !busy;

/** The Ghost's play stepped on by `dt` (s): `busy` while the pieces are still moving (a move, or put back). */
export function stepGhost(dt: number, busy: boolean): void {
  const m = chessMatch();
  since += dt;
  thought += dt;
  // (its game gone or over, or the move it was asked for no longer the one to make: what it asked is let go, and the
  // hand, if it was coming, goes)
  const stale = !m || m.id !== asked?.id || m.game.moves.length !== asked.n || m.phase !== 'playing' || !!m.game.ending;
  if (asked && stale && doing !== 'carrying') {
    asked = null;
    answer = null;
    if (doing === 'coming') go();
  }
  // (asked as its turn comes, the last hand still going meanwhile; it comes once that one's gone)
  if (!asked && doing !== 'coming' && doing !== 'carrying' && ghostToMove(m, busy)) {
    ask(m);
    thought = 0;
    wait = HAND.think + Math.random() * HAND.thinkMore;
  }
  if (doing === 'idle' && asked && answer && thought >= wait && !busy) {
    piece = pieceOn(answer.from);
    if (!piece) { asked = null; return; }
    doing = 'coming';
    since = 0;
  }
  if (doing === 'coming') {
    seen = Math.max(seen, ease(Math.min(1, since / HAND.comes)));
    if (since >= HAND.comes && answer && m) {
      // (the move made: the board carries the piece, the hand with it)
      if (!ghostPlays(answer.from, answer.to, answer.promo)) { go(); return; }
      doing = 'carrying';
      since = 0;
    }
  }
  if (doing === 'carrying' && since > 0.1 && !piece?.userData.moving) {
    asked = null;
    answer = null;
    go();
  }
  if (doing === 'going') {
    seen = seenAsGone * (1 - ease(Math.min(1, since / HAND.goes)));
    if (since >= HAND.goes) { doing = 'idle'; seen = 0; }
  }
  show(m);
}

/** The hand set going from where it is. */
function go(): void {
  if (doing === 'going' || doing === 'idle') return;
  doing = 'going';
  seenAsGone = seen;
  since = 0;
}

/** The hand placed and lit as it's seen now, out of the scene unseen. */
function show(m: Match | null): void {
  if (seen <= 0.001 || !piece) {
    if (hand?.root.parent) { hand.root.removeFromParent(); hand.glow.removeFromParent(); }
    return;
  }
  hand ??= makeHand();
  if (!hand.root.parent) G.scene.add(hand.root, hand.glow);
  if (doing !== 'going') {
    piece.updateWorldMatrix(true, false);
    piece.localToWorld(at.set(0, 0, 0));
  }
  const side = sideOf(ghostSide(m) ?? 'b');
  const t = performance.now() / 1000;
  const rise = doing === 'going' ? HAND.rises * ease(Math.min(1, since / HAND.goes)) : 0;
  hand.root.position.set(at.x + side.x * HAND.back, at.y + HAND.over + rise + Math.sin(t * 1.7) * HAND.sway,
    at.z + side.z * HAND.back);
  // (its fingers from the Ghost's side toward the piece and the player beyond)
  hand.root.rotation.set(0, Math.atan2(-side.x, -side.z), Math.sin(t * 1.1) * 0.06);
  hand.mats[0].opacity = seen;
  hand.mats[1].opacity = seen;
  hand.glow.position.set(at.x, at.y + 0.003, at.z);
  hand.glowMat.opacity = doing === 'going' ? seen * 0.5 : seen;
}

/** The hand put away at once (the panel's game closed, the room gone). */
export function ghostGone(): void {
  doing = 'idle';
  seen = 0;
  asked = null;
  answer = null;
  show(null);
}
