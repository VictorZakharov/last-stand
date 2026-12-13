// The Ghost's play at the tavern's table (Kenneth: "ghost moves the pieces in a spooky way, like an invisble ish hand
// that you can still see kinda ... hand behind piece, and hand goes with it so that is seems like his hand is moving
// it with his magic powers. Ghost itslef should not be visible, only the hand, it should not cut off suddently, rather
// very smoothly and slowly, so its not very noticable, when hand doing nothing its invisible"). On the Ghost's turn its
// move is thought out off the page's thread (./ghost.worker.ts); a pale hand then comes up out of nothing over the
// piece from the Ghost's side of the board, its palm toward it, a faint light under the piece; the piece goes, the hand
// going with it a little behind and over it; set down, the hand rises a little and is gone as slowly as it came. The
// hand is light added to what's behind it (core/materials.ts `additive`, its light by the vertex as blink's column is):
// one smooth hand (./handShape.ts, no ball or tube of its own showing), about two squares long, held palm down
// over the piece from the Ghost's side, reaching to take hold of it, its fingers curving down to the piece's top and
// rippling slowly as if casting on it; the wrist fading to nothing. Each vertex is lit by how edge-on it is to the eye
// (brightest at the outline, faint across a face turned to it), so the hand reads by its outline and not as a lit blob,
// with a soft bloom round it (Kenneth's picture of a glowing hand: "hand still looks off"; then of the hand made of
// balls and tubes: "the hand is really the last thing here that I aint happy about").
import { Attribute, FrontSide, Mesh, Node, Vec3, type UnlitMaterial } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { additive } from '../../../core/materials';
import { haloMap } from '../../../fx/effects';
import { visiting } from '../../../world/chessVisit';
import { pieceOn, sideOf } from '../../../world/chessTable';
import { chessMatch, ghostPlays, ghostSide, type Match } from '../../../net/chessMatch';
import { toFen, type Kind, type Move, type Piece } from '../../../chess/rules';
import { FINGERS, handShape } from './handShape';
import { G } from '../../../state';

/**
 * How the hand comes and goes (s): coming up out of nothing, and going; the least it waits after the player's move is
 * set down before it comes (and some more at random), so it never answers at once. Where it is (m): behind the piece
 * from the Ghost's side and over it, risen as it goes; its fingers turned down toward the piece (rad); a breath's sway.
 * Its light: colour and strength, and the light under the piece (as bright, against the hand's).
 */
const HAND = {
  comes: 1.2, goes: 1.8, think: 0.6, thinkMore: 0.7,
  rises: 0.03, sway: 0.003, drift: 0.004,
  // (how big against the hand as made (a grown man's), how far its fingers dip from level (rad), how far over the
  // piece's top its fingertips hover (m) and how far short of its middle, on the Ghost's side)
  size: 0.6, dip: 0.35, gap: 0.012, short: 0.008,
  color: 0xc8eeff, light: 1.6, glow: 0.7, glowSize: 0.034,
  // (each vertex's light: a faint fill across a face turned to the eye, and the edge-on outline's, how sharply; the
  // bloom round the hand, how wide (m) and how bright)
  fill: 0.22, rim: 2, rimPow: 1.6, bloom: 0.14, bloomLight: 0.25,
  // (the fingers' ripple: how far each curls more and less (rad), how fast, and each one's lag behind the last)
  ripple: 0.09, rippleSpeed: 1.4, rippleLag: 0.7,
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
/** The hand: `tilt` holds it dipped toward the piece (`root` turned toward it); its mesh, each vertex as made (where
 *  and its slope), its share of the light (the wrist's fading to its end), the finger it's on and how much it bends with
 *  it; where its fingertips are (in `tilt`); the light under the piece, and the bloom round the hand. */
let hand: { root: Node; tilt: Node; mat: UnlitMaterial; mesh: Mesh; base: Float32Array; baseNormal: Float32Array;
  share: Float32Array; finger: Int8Array; bend: Float32Array; tips: Vec3;
  glow: Mesh; glowMat: ReturnType<typeof additive>; bloom: Mesh; bloomMat: ReturnType<typeof additive> } | null = null;
const ease = (t: number): number => t * t * (3 - 2 * t);

/** how tall each kind stands (m), for the hand to hover over its top (as ./chess.ts has them) */
const KIND_HIGH: Record<Kind, number> = { p: 0.036, n: 0.048, b: 0.06, r: 0.042, q: 0.068, k: 0.078 };

/** the wrist's light fading to nothing back from the palm (m, as made) */
const WRIST = { full: 0.006, gone: -0.045 } as const;

/** The hand made (once): the one smooth shape, lit by its own vertices; the light under the piece and the bloom round
 *  the hand (the halo's map). */
function makeHand(): NonNullable<typeof hand> {
  const mat = additive(HAND.color, HAND.light, 0);
  mat.vertexColors = true;
  // (each face lit once: both sides, the far side's outline lit through the near one, read as a blob)
  mat.side = FrontSide;
  const root = new Node(), tilt = new Node();
  root.name = 'ghost hand';
  root.add(tilt);
  // (made lying palm down along +z: its fingers dipped toward the piece)
  tilt.rotation.x = HAND.dip;
  tilt.scale.setScalar(HAND.size);
  const shape = handShape();
  const g = shape.geometry, pos = g.attributes.position, n = pos.count;
  const share = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = Math.max(0, Math.min(1, (pos.getZ(i) - WRIST.gone) / (WRIST.full - WRIST.gone)));
    share[i] = t ** 1.6;
  }
  g.setAttribute('color', new Attribute(new Float32Array(n * 3), 3));
  const mesh = new Mesh(g, mat);
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  tilt.add(mesh);
  // (the bloom: the halo's map facing the eye round the palm, the soft light the hand stands in)
  const bloomMat = additive(HAND.color, HAND.bloomLight, 0);
  bloomMat.map = haloMap();
  const bloom = new Mesh(shapes.plane(2, 2), bloomMat);
  bloom.name = 'ghost bloom';
  bloom.scale.setScalar(HAND.bloom / 2);
  bloom.frustumCulled = false;
  const glowMat = additive(HAND.color, HAND.glow, 0);
  glowMat.map = haloMap();
  const glow = new Mesh(shapes.plane(2, 2).rotateX(-Math.PI / 2), glowMat);
  glow.name = 'ghost glow';
  glow.scale.setScalar(HAND.glowSize);
  return { root, tilt, mat, mesh, base: Float32Array.from(pos.array as Float32Array),
    baseNormal: Float32Array.from(g.attributes.normal.array as Float32Array), share, finger: shape.finger,
    bend: shape.bend, tips: new Vec3(...shape.tips), glow, glowMat, bloom, bloomMat };
}

/** The fingers curled by `curls` (rad, each at its knuckle, index to thumb) from the hand as made. */
function curlFingers(h: NonNullable<typeof hand>, curls: readonly number[]): void {
  const g = h.mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal;
  const p = pos.array as Float32Array, q = nor.array as Float32Array, b = h.base, bn = h.baseNormal;
  for (let i = 0; i < h.finger.length; i++) {
    const f = h.finger[i], k = i * 3;
    const a = f < 0 ? 0 : curls[f] * h.bend[i];
    if (a === 0) {
      p[k] = b[k]; p[k + 1] = b[k + 1]; p[k + 2] = b[k + 2];
      q[k] = bn[k]; q[k + 1] = bn[k + 1]; q[k + 2] = bn[k + 2];
      continue;
    }
    // (turned about the knuckle's crosswise line, down)
    const at = FINGERS[f].at, c = Math.cos(a), s = Math.sin(a);
    const y = b[k + 1] - at[1], z = b[k + 2] - at[2];
    p[k] = b[k];
    p[k + 1] = at[1] + y * c - z * s;
    p[k + 2] = at[2] + y * s + z * c;
    q[k] = bn[k];
    q[k + 1] = bn[k + 1] * c - bn[k + 2] * s;
    q[k + 2] = bn[k + 1] * s + bn[k + 2] * c;
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

const eye = new Vec3(), toEye = new Vec3(), vert = new Vec3(), norm = new Vec3(), tipsAt = new Vec3();

/** Each vertex lit by how edge-on it is to the eye now: the outline bright, a face turned to it faint. */
function lightByEye(h: NonNullable<typeof hand>): void {
  h.root.updateWorldMatrix(true, true);
  G.camera.updateWorldMatrix(true, false);
  const mesh = h.mesh, share = h.share;
  mesh.worldToLocal(G.camera.getWorldPosition(eye));
  const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
  const c = col.array as Float32Array;
  for (let i = 0; i < pos.count; i++) {
    vert.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    norm.set(nor.getX(i), nor.getY(i), nor.getZ(i));
    const facing = Math.abs(norm.dot(toEye.subVectors(eye, vert).normalize()));
    const light = share[i] * (HAND.fill + HAND.rim * (1 - facing) ** HAND.rimPow);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = light;
  }
  col.needsUpdate = true;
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
    if (m?.visitor) {
      const target = pieceOn(answer.from);
      if (!target || !visiting()?.reach.take(target)) return;
      const move = answer;
      asked = null;
      answer = null;
      ghostPlays(move.from, move.to, move.promo);
      return;
    }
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
    if (hand?.root.parent) { hand.root.removeFromParent(); hand.glow.removeFromParent(); hand.bloom.removeFromParent(); }
    return;
  }
  hand ??= makeHand();
  if (!hand.root.parent) G.scene.add(hand.root, hand.glow, hand.bloom);
  if (doing !== 'going') {
    piece.updateWorldMatrix(true, false);
    piece.localToWorld(at.set(0, 0, 0));
  }
  const side = sideOf(ghostSide(m) ?? 'b');
  const t = performance.now() / 1000;
  const rise = doing === 'going' ? HAND.rises * ease(Math.min(1, since / HAND.goes)) : 0;
  // (its fingers from the Ghost's side toward the piece and the player beyond, swaying a little)
  hand.root.rotation.set(0, Math.atan2(-side.x, -side.z), Math.sin(t * 1.1) * 0.05);
  // (placed so its fingertips hover over the piece's top, a little short of its middle on the Ghost's side, with a slow
  // drift round there, as if held up by nothing)
  const top = KIND_HIGH[(piece.userData.piece as Piece | undefined)?.k ?? 'p'];
  hand.root.position.set(0, 0, 0);
  hand.root.updateWorldMatrix(true, true);
  hand.tilt.localToWorld(tipsAt.copy(hand.tips));
  const dx = Math.sin(t * 0.63) * HAND.drift, dz = Math.cos(t * 0.47) * HAND.drift;
  hand.root.position.set(at.x + side.x * HAND.short + dx - tipsAt.x,
    at.y + top + HAND.gap + rise + Math.sin(t * 1.7) * HAND.sway - tipsAt.y, at.z + side.z * HAND.short + dz - tipsAt.z);
  // (the fingers rippling one after another, curling in a little more while it carries, as if gripping by its will)
  const grip = doing === 'carrying' ? 0.1 : 0;
  curlFingers(hand, FINGERS.map((_, i) =>
    grip + Math.sin(t * HAND.rippleSpeed - i * HAND.rippleLag) * HAND.ripple * (i === 4 ? 0.5 : 1)));
  hand.mat.opacity = seen;
  lightByEye(hand);
  // (the bloom round the middle of the hand, turned to the eye)
  hand.tilt.localToWorld(hand.bloom.position.set(0, 0, 0.04));
  hand.bloom.quaternion.copy(G.camera.quaternion);
  hand.bloomMat.opacity = seen;
  hand.glow.position.set(at.x, at.y + 0.003, at.z);
  hand.glowMat.opacity = doing === 'going' ? seen * 0.5 : seen;
}

/** Whether the hand is coming up over the piece it will take. */
export const ghostReaching = (): boolean => doing === 'coming';

/** The hand put away at once (the panel's game closed, the room gone). */
export function ghostGone(): void {
  doing = 'idle';
  seen = 0;
  asked = null;
  answer = null;
  show(null);
}
