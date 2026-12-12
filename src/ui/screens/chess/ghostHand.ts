// The Ghost's play at the tavern's table (Kenneth: "ghost moves the pieces in a spooky way, like an invisble ish hand
// that you can still see kinda ... hand behind piece, and hand goes with it so that is seems like his hand is moving
// it with his magic powers. Ghost itslef should not be visible, only the hand, it should not cut off suddently, rather
// very smoothly and slowly, so its not very noticable, when hand doing nothing its invisible"). On the Ghost's turn its
// move is thought out off the page's thread (./ghost.worker.ts); a pale hand then comes up out of nothing over the
// piece from the Ghost's side of the board, its palm toward it, a faint light under the piece; the piece goes, the hand
// going with it a little behind and over it; set down, the hand rises a little and is gone as slowly as it came. The
// hand is light added to what's behind it (core/materials.ts `additive`, its light by the vertex as blink's column is):
// an open hand held up behind the piece, its palm to it and its fingers spread, leaning over it; a palm with its
// knuckles and the thumb's pad, a wrist fading to nothing, and five jointed fingers, each tapered to its tip and turned
// at its knuckle, rippling slowly as if casting on the piece. Each vertex is lit by how edge-on it is to the eye
// (brightest at the outline, faint across a face turned to it), so the hand reads by its outline and not as a lit blob;
// the bones seen through it as fainter lines, and a soft bloom round it (Kenneth's picture of a glowing hand held up
// over water: "this was meant for how I wanted you to design the hand, hand still looks off").
import { Attribute, CatmullRom3, FrontSide, Mesh, mergeGeometries, Node, Vec3, type Geometry, type UnlitMaterial }
  from '../../../engine/api/index.ts';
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
  back: 0.075, over: 0.045, rises: 0.03, lean: 0.32, sway: 0.004, drift: 0.006,
  color: 0xc8eeff, light: 1, glow: 0.7, glowSize: 0.034,
  // (each vertex's light: a faint fill across a face turned to the eye, and the edge-on outline's, how sharply; the
  // bones' light, even; the bloom round the hand, how wide (m) and how bright)
  fill: 0.1, rim: 1.7, rimPow: 1.8, bones: 0.45, bloom: 0.2, bloomLight: 0.32,
  // (the fingers' ripple: how far each curls more and less (rad), how fast, and each one's lag behind the last)
  ripple: 0.07, rippleSpeed: 1.4, rippleLag: 0.7,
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
/** a lit piece of the hand: its mesh, each vertex's own share of the light (the wrist's fading to its end), and an
 *  even light in place of the outline's (the bones') */
interface Part { mesh: Mesh; share: Float32Array; even?: number }
let hand: { root: Node; tilt: Node; mat: UnlitMaterial; parts: Part[]; fingers: { pivot: Node; curl: number }[];
  glow: Mesh; glowMat: ReturnType<typeof additive>; bloom: Mesh; bloomMat: ReturnType<typeof additive> } | null = null;
const ease = (t: number): number => t * t * (3 - 2 * t);

/** A tube through `points`, `r0` round at its start tapering to `r1` at its end (`sides` round, `rings` along). */
function taper(points: Vec3[], r0: number, r1: number, sides = 10, rings = 18): Geometry {
  const path = new CatmullRom3(points, false, 'centripetal');
  const g = shapes.tube(path, rings, 1, sides);
  const pos = g.attributes.position, mid = new Vec3();
  for (let i = 0; i <= rings; i++) {
    path.getPointAt(i / rings, mid);
    const r = r0 + (r1 - r0) * (i / rings);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      pos.setXYZ(k, mid.x + (pos.getX(k) - mid.x) * r, mid.y + (pos.getY(k) - mid.y) * r, mid.z + (pos.getZ(k) - mid.z) * r);
    }
  }
  pos.needsUpdate = true;
  return g;
}

/** A ball `r` round at `p` (a joint's swell, a tip's end). */
const ball = (p: Vec3, r: number, squash = 1): Geometry => shapes.sphere(r, 12, 8).scale(1, squash, 1).translate(p.x, p.y, p.z);

/** A finger from its knuckle (the origin) along +z, its bones `lens` long curling down by `curls` (rad, at each
 *  joint), `r` round at its root and thinner to its tip: one tapered tube through its joints, a swell at each, its tip
 *  rounded. */
function fingerGeometry(lens: readonly number[], r: number, curls: readonly number[]): Geometry {
  const joints = jointsOf(lens, curls);
  const tip = r * 0.55;
  const parts = [taper(joints, r, tip, 10, 22), ball(joints[0], r * 1.05, 0.85), ball(joints[joints.length - 1], tip)];
  for (let i = 1; i < joints.length - 1; i++) parts.push(ball(joints[i], r * (1.06 - i * 0.14), 0.9));
  return merged(parts);
}

/** A finger's bones seen through it: a thin line through its joints, short of its tip, a dot at each joint. */
function boneGeometry(lens: readonly number[], r: number, curls: readonly number[]): Geometry {
  const joints = jointsOf(lens, curls);
  const end = joints[joints.length - 1].clone().lerp(joints[joints.length - 2], 0.25);
  const parts = [taper([...joints.slice(0, -1), end], r * 0.2, r * 0.12, 6, 18)];
  for (let i = 1; i < joints.length - 1; i++) parts.push(ball(joints[i], r * 0.32));
  return merged(parts);
}

/** A finger's joints from its knuckle (the origin) along +z, its bones `lens` long, curling down by `curls`. */
function jointsOf(lens: readonly number[], curls: readonly number[]): Vec3[] {
  const joints = [new Vec3()];
  let pitch = 0;
  lens.forEach((len, i) => {
    pitch += curls[i];
    const p = joints[i];
    joints.push(new Vec3(p.x, p.y - Math.sin(pitch) * len, p.z + Math.cos(pitch) * len));
  });
  return joints;
}

/** Geometries made one, those merged let go. */
function merged(parts: Geometry[]): Geometry {
  const g = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return g;
}

/** A lit part of the hand under `parent`, at the share of light `share` gives each vertex (1: all of it). */
function part(parent: Node, g: Geometry, mat: UnlitMaterial, share?: (p: Vec3) => number, even?: number): Part {
  const pos = g.attributes.position, n = pos.count, at = new Vec3();
  const shares = new Float32Array(n);
  for (let i = 0; i < n; i++) shares[i] = share ? share(at.set(pos.getX(i), pos.getY(i), pos.getZ(i))) : 1;
  g.setAttribute('color', new Attribute(new Float32Array(n * 3), 3));
  const mesh = new Mesh(g, mat);
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return { mesh, share: shares, even };
}

/** the fingers, index to little across +x to -x: their knuckle on the palm, how they fan (rad), their bones' lengths,
 *  how round, and how they curl at rest (an open hand, spread, its fingers all but straight); the thumb from the
 *  palm's side under the index finger, held out from it */
const FINGERS = [
  { at: [0.026, 0.003, 0.058], yaw: 0.2, lens: [0.04, 0.025, 0.019], r: 0.0078, curls: [0.1, 0.14, 0.1] },
  { at: [0.009, 0.004, 0.062], yaw: 0.05, lens: [0.044, 0.028, 0.02], r: 0.008, curls: [0.08, 0.13, 0.1] },
  { at: [-0.008, 0.003, 0.06], yaw: -0.1, lens: [0.041, 0.026, 0.019], r: 0.0076, curls: [0.1, 0.14, 0.1] },
  { at: [-0.024, 0.001, 0.054], yaw: -0.3, lens: [0.032, 0.02, 0.016], r: 0.0066, curls: [0.12, 0.16, 0.1] },
  { at: [0.03, -0.007, 0.016], yaw: 0.85, lens: [0.03, 0.024, 0.02], r: 0.0088, curls: [0.16, 0.14, 0.1] },
] as const;

/** The hand made (once): its palm, wrist and the thumb's pad one part, the palm's bones another, each finger and its
 *  bones their own turned at its knuckle, under `tilt` stood up with its palm toward the piece and leaning over it; the
 *  light under the piece and the bloom round the hand (the halo's map). */
function makeHand(): NonNullable<typeof hand> {
  const mat = additive(HAND.color, HAND.light, 0);
  mat.vertexColors = true;
  // (each face lit once: both sides, the far side's outline lit through the near one, read as a blob)
  mat.side = FrontSide;
  const root = new Node(), tilt = new Node();
  root.name = 'ghost hand';
  root.add(tilt);
  // (made lying along +z, its palm down: stood up, its fingers up and its palm toward +z, the piece's way, leaning over)
  tilt.rotation.x = -(Math.PI / 2 - HAND.lean);
  const parts: Part[] = [];
  // (the palm: an oval slab narrowing to the wrist, its back a little domed; the knuckles' row, the thumb's pad)
  const palm = shapes.sphere(1, 26, 16);
  const pos = palm.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const along = (z + 1) / 2;
    pos.setXYZ(i, x * 0.035 * (0.74 + 0.26 * along), y * (y > 0 ? 0.012 : 0.008), 0.031 + z * 0.033);
  }
  pos.needsUpdate = true;
  palm.computeVertexNormals();
  const body: Geometry[] = [palm, shapes.sphere(1, 14, 9).scale(0.013, 0.009, 0.021).translate(0.022, -0.004, 0.02)];
  for (const f of FINGERS.slice(0, 4)) body.push(ball(new Vec3(f.at[0], f.at[1] + 0.002, f.at[2] - 0.004), f.r * 1.15, 0.8));
  // (the wrist: a little wider than it's thick, thinning back from the palm; its light fading to nothing)
  const WRIST = 0.05;
  body.push(taper([new Vec3(0, 0.001, 0.012), new Vec3(0, 0.002, -0.015), new Vec3(0, 0.003, -WRIST)], 0.021, 0.017, 12, 10)
    .scale(1.25, 0.72, 1));
  const fade = (p: Vec3): number => (p.z >= 0.005 ? 1 : Math.max(0, (p.z + WRIST) / (WRIST + 0.005)) ** 1.6);
  parts.push(part(tilt, merged(body), mat, fade));
  // (the palm's bones, from the wrist to each knuckle)
  const palmBones = FINGERS.map((f, i) => taper([new Vec3(f.at[0] * 0.3, 0, i === 4 ? -0.004 : 0.004),
    new Vec3(f.at[0] * 0.8, 0, (f.at[2] + 0.004) * 0.55), new Vec3(f.at[0], f.at[1], f.at[2] - 0.002)],
  f.r * 0.24, f.r * 0.2, 6, 10));
  parts.push(part(tilt, merged(palmBones), mat, fade, HAND.bones));
  // (the fingers, each turned at its knuckle so it can ripple, its bones with it)
  const fingers: { pivot: Node; curl: number }[] = [];
  for (const f of FINGERS) {
    const pivot = new Node();
    pivot.position.set(f.at[0], f.at[1], f.at[2]);
    pivot.rotation.set(0, f.yaw, 0, 'YXZ');
    tilt.add(pivot);
    parts.push(part(pivot, fingerGeometry(f.lens, f.r, f.curls), mat));
    parts.push(part(pivot, boneGeometry(f.lens, f.r, f.curls), mat, undefined, HAND.bones));
    fingers.push({ pivot, curl: 0 });
  }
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
  return { root, tilt, mat, parts, fingers, glow, glowMat, bloom, bloomMat };
}

const eye = new Vec3(), toEye = new Vec3(), vert = new Vec3(), norm = new Vec3();

/** Each part's vertices lit by how edge-on they are to the eye now: the outline bright, a face turned to it faint. */
function lightByEye(h: NonNullable<typeof hand>): void {
  h.root.updateWorldMatrix(true, true);
  G.camera.updateWorldMatrix(true, false);
  for (const { mesh, share, even } of h.parts) {
    if (even !== undefined) {
      const col = mesh.geometry.attributes.color, c = col.array as Float32Array;
      if (c[0] === share[0] * even) continue;
      for (let i = 0; i < share.length; i++) c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = share[i] * even;
      col.needsUpdate = true;
      continue;
    }
    mesh.worldToLocal(G.camera.getWorldPosition(eye));
    const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
    const c = col.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      vert.set(pos.getX(i), pos.getY(i), pos.getZ(i));
      norm.set(nor.getX(i), nor.getY(i), nor.getZ(i)).normalize();
      const facing = Math.abs(norm.dot(toEye.subVectors(eye, vert).normalize()));
      const light = share[i] * (HAND.fill + HAND.rim * (1 - facing) ** HAND.rimPow);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = light;
    }
    col.needsUpdate = true;
  }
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
  // (a slow drift round where it hovers, as if held up by nothing)
  const dx = Math.sin(t * 0.63) * HAND.drift, dz = Math.cos(t * 0.47) * HAND.drift;
  hand.root.position.set(at.x + side.x * HAND.back + dx, at.y + HAND.over + rise + Math.sin(t * 1.7) * HAND.sway,
    at.z + side.z * HAND.back + dz);
  // (its fingers from the Ghost's side toward the piece and the player beyond)
  hand.root.rotation.set(0, Math.atan2(-side.x, -side.z), Math.sin(t * 1.1) * 0.06);
  // (the fingers rippling one after another, curling in a little more while it carries, as if gripping by its will)
  const grip = doing === 'carrying' ? 0.08 : 0;
  hand.fingers.forEach((f, i) => {
    f.pivot.rotation.x = grip + Math.sin(t * HAND.rippleSpeed - i * HAND.rippleLag) * HAND.ripple * (i === 4 ? 0.5 : 1);
  });
  hand.mat.opacity = seen;
  lightByEye(hand);
  // (the bloom round the middle of the hand, turned to the eye)
  hand.tilt.localToWorld(hand.bloom.position.set(0, 0, 0.06));
  hand.bloom.quaternion.copy(G.camera.quaternion);
  hand.bloomMat.opacity = seen;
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
