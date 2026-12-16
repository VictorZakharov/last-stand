// The board's squares marked while the chess panel is up (ui/screens/chess/chess.ts), and picked there by a click or a
// tap: the piece chosen outlined in gold, as a seat pointed at is outlined in white (entities/sitting.ts), with a gold
// light under it; each square it can go to a bright dot, and a piece of the other side to be taken a red ring round it;
// the last move's squares a pale light, and a king in check a red one. A press on the room picks the piece or
// the square under it (the pointer's ray tried against the pieces' bodies, then the board's top), and no press on the room goes through to it while the panel
// shows (it would walk the hero up from his stool). Each light is the effects' own (an additive quad on the halo's map,
// `groundFlash`'s program, as the display spots' marks, ui/screens/curioSpot/spotMarks.ts), so nothing compiles.
import { Mesh, Vec3, type Texture } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { additive } from '../../../core/materials';
import { haloMap } from '../../../fx/effects';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { BOARD, holdingPiece, pieceApart, squareWorld } from '../../../world/chessTable';
import { outline } from '../../overlay/outline';
import { elementAt } from '../../kit/forward';
import { G } from '../../../state';

/** A square's mark: the piece chosen, a square it can go to (or take on), the last move, a king in check. */
export type Mark = 'chosen' | 'to' | 'take' | 'castle' | 'last' | 'check';

/** each mark's colour and light, the light's radius (squares), and its shape: the halo's soft ring, a dot with a hard
 *  edge, or a thin ring round the square's edge. Where a piece could go was a soft ring as dim as 0.6, and on the
 *  maple's orange the room's light left it a faint brown circle ("The circles for where you can place the pieces need
 *  to be more visible", Kenneth's): now a dot, near white and bright on both woods (pale blue, it went a dull grey on the darker squares' orange), and a piece to
 *  take a red ring round its foot. */
const LOOK: Record<Mark, { color: number; light: number; radius: number; shape: Shape }> = {
  castle: { color: 0xffc45c, light: 2.4, radius: 0.54, shape: 'ring' },
  chosen: { color: 0xffd27a, light: 1.3, radius: 0.62, shape: 'halo' },
  to: { color: 0xeef8ff, light: 3, radius: 0.4, shape: 'dot' },
  take: { color: 0xff5a3c, light: 2.6, radius: 0.52, shape: 'ring' },
  last: { color: 0xc8d8ff, light: 0.55, radius: 0.6, shape: 'halo' },
  check: { color: 0xff3a2a, light: 1.6, radius: 0.7, shape: 'halo' },
};
type Shape = 'halo' | 'dot' | 'ring';

/** The maps of a mark's shape (white on clear, made once: the same additive program, nothing compiles). */
const maps: Partial<Record<Shape, Texture>> = {};
function mapOf(shape: Shape): Texture {
  if (shape === 'halo') return haloMap();
  const made = maps[shape];
  if (made) return made;
  const size = 128, c = canvasOf(size), g = ctx2d(c), h = size / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  // (a dot: whole to 0.42 of its quad, its edge hard, a faint glow round it; a ring: a band at 0.86 with a glow
  // either side)
  const stops: [number, number][] = shape === 'dot'
    ? [[0, 1], [0.4, 1], [0.46, 0.35], [0.7, 0.08], [1, 0]]
    : [[0, 0], [0.66, 0], [0.78, 0.3], [0.84, 1], [0.9, 1], [0.95, 0.25], [1, 0]];
  for (const [at, a] of stops) grad.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return (maps[shape] = textureFromCanvas(c));
}
/** how far over the board's top a light lies (m), the most lit at once (a queen's 27 squares and some), the outline's
 *  colour */
const LIFT = 0.002;
const MOST = 34;
const GOLD = 0xffd27a;

/** the lights, made at the first marks */
let lights: { m: Mesh; mat: ReturnType<typeof additive> }[] | null = null;
/** what's outlined now, kept so the outline isn't made again every frame */
let lit = -1;
let dragOver: number | null = null;

/** Every square marked as `marks` says, the piece on `chosen` outlined (null: every mark taken away). */
export function markSquares(marks: ReadonlyMap<number, Mark> | null, chosen: number | null): void {
  if (!marks) {
    dragOver = null;
    if (lights) for (const { m } of lights) m.removeFromParent();
    if (lit >= 0) outline(null);
    lit = -1;
    return;
  }
  if (!lights) {
    const plane = shapes.plane(2, 2).rotateX(-Math.PI / 2);
    lights = Array.from({ length: MOST }, (_, i) => {
      const mat = additive(0xffffff, 1, 1);
      mat.map = haloMap();
      const m = new Mesh(plane, mat);
      m.name = `chess mark ${i}`;
      return { m, mat };
    });
  }
  let i = 0;
  const at = new Vec3();
  for (const [sq, mark] of marks) {
    if (i >= MOST) break;
    const { m, mat } = lights[i++];
    const target = sq === dragOver && chosen !== null && (mark === 'to' || mark === 'take' || mark === 'castle');
    const look = LOOK[mark];
    if (!m.parent) G.scene.add(m);
    m.position.copy(squareWorld(sq, at)).y += LIFT;
    // Keep the landing ring on the board under the raised piece.
    m.scale.setScalar(BOARD.sq * (target ? 0.56 : look.radius));
    mat.color.setHex(target ? GOLD : look.color).multiplyScalar(look.light);
    const map = mapOf(target ? 'ring' : look.shape);
    if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
  }
  for (; i < MOST; i++) lights[i].m.removeFromParent();
  // The selection outline draws through the fingers. While carrying, use the landing ring alone.
  const want = holdingPiece() ? -1 : chosen ?? -1;
  if (want !== lit) {
    lit = want;
    const what = pieceApart(want);
    outline(what.length ? what : null, GOLD, 1);
  }
}

/** How tall a piece standing on a square is (m), 0 for none: what a press is tried against before the board. */
export type Standing = (sq: number) => number;

/** A narrow core keeps a taller piece in front from stealing a press on a pawn behind it. */
const BODY_ROUND = BOARD.sq * 0.28;

/**
 * The square under (x, y) on the screen (css px), or null off the board: the pointer's ray through the camera tried
 * against each piece standing (`standing`), the nearest one hit taken, and else against the board's top, the square it
 * meets there. Kenneth: "issues with moving chess pieces in other views": the square nearest on the screen within half
 * of a1 to b1 there was too small a reach from the side, where the files run away from the eye (a1 to b1 a few
 * pixels), and a piece's head pointed at stood over the square behind its own.
 */
export function squareNear(x: number, y: number, standing?: Standing, aim?: Vec3): number | null {
  const nx = (x / innerWidth) * 2 - 1, ny = 1 - (y / innerHeight) * 2;
  const from = new Vec3(nx, ny, -1).unproject(G.camera);
  const dir = new Vec3(nx, ny, 1).unproject(G.camera).sub(from).normalize();
  const at = new Vec3();
  // (the pieces first: the hit nearest the eye along the ray)
  if (standing) {
    let best: number | null = null, bestT = Infinity;
    for (let sq = 0; sq < 64; sq++) {
      const high = standing(sq);
      if (!high) continue;
      const t = hitBody(from, dir, squareWorld(sq, at), high);
      if (t !== null && t < bestT) { bestT = t; best = sq; }
    }
    if (best !== null) {
      aim?.set((best % 8 - 3.5) * BOARD.sq, 0, (3.5 - Math.floor(best / 8)) * BOARD.sq);
      return best;
    }
  }
  // (else the board's top: the point the ray meets it, in the board's own frame by a1's, b1's and a2's middles)
  const a1 = squareWorld(0, new Vec3());
  if (Math.abs(dir.y) < 1e-6) return null;
  const t = (a1.y - from.y) / dir.y;
  if (t <= 0) return null;
  const hit = from.clone().addScaledVector(dir, t).sub(a1);
  const file = squareWorld(1, new Vec3()).sub(a1), rank = squareWorld(8, new Vec3()).sub(a1);
  const u = hit.dot(file) / file.lengthSq(), v = hit.dot(rank) / rank.lengthSq();
  aim?.set((u - 3.5) * BOARD.sq, 0, (3.5 - v) * BOARD.sq);
  const f = Math.round(u), r = Math.round(v);
  return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : null;
}

/** Where along the ray (`from`, `dir` of length 1) it first meets a piece `high` tall standing at `foot`, or null. */
export function hitBody(from: Vec3, dir: Vec3, foot: Vec3, high: number, radius = BODY_ROUND): number | null {
  const ox = from.x - foot.x, oz = from.z - foot.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  let t0: number, t1: number;
  if (a < 1e-9) {
    // (straight down: the ray in the body or not, met at its top)
    if (ox * ox + oz * oz > radius * radius) return null;
    t0 = -Infinity;
    t1 = Infinity;
  } else {
    const b = ox * dir.x + oz * dir.z, c = ox * ox + oz * oz - radius * radius;
    const d = b * b - a * c;
    if (d < 0) return null;
    const s = Math.sqrt(d);
    t0 = (-b - s) / a;
    t1 = (-b + s) / a;
  }
  // (the stretch of the ray within the body's height, met where both hold)
  const lo = foot.y, hi = foot.y + high;
  let h0 = -Infinity, h1 = Infinity;
  if (Math.abs(dir.y) > 1e-9) {
    const ta = (lo - from.y) / dir.y, tb = (hi - from.y) / dir.y;
    h0 = Math.min(ta, tb);
    h1 = Math.max(ta, tb);
  } else if (from.y < lo || from.y > hi) return null;
  const enter = Math.max(t0, h0, 0), leave = Math.min(t1, h1);
  return enter <= leave ? enter : null;
}

/** Presses on the room picked up while `open()` (`pick` the square pressed, if any, or null for a press off the
 *  board): every press on the canvas taken before the game's own listeners see it. A press on a panel the engine
 *  draws (the chess panel's buttons, the HUD) is the panel's alone: the kit draws the panels on the same canvas, so
 *  a press on Resign? was taken for a press off the board too, which put Resign back unasked before its click. */
export function pickSquares(open: () => boolean, pick: (sq: number | null) => void, standing: Standing,
  selected: () => number | null, movable: (sq: number) => boolean,
  hold: (sq: number, aim: Vec3 | null) => void, drop: (to: number | null) => void): () => void {
  let drag: { id: number; from: number; x: number; y: number; reselect: boolean; since: number; held: boolean } | null = null;
  const aim = new Vec3();
  const onRoom = (e: MouseEvent): boolean => open() && e.target instanceof HTMLCanvasElement;
  const press = (e: MouseEvent): void => {
    if (!onRoom(e)) return;
    e.stopPropagation();
    // (the left button alone picks: the right and the middle turn the seat's view, `chess.ts`'s `listenNudge`)
    if (e.type !== 'pointerdown' || e.button !== 0 || elementAt(e.clientX, e.clientY)) return;
    if (!(e instanceof PointerEvent)) return;
    // A second finger changes a possible piece drag into a camera gesture.
    if (!e.isPrimary && e.pointerType === 'touch') { cancel(); return; }
    if (!e.isPrimary || drag) return;
    let from = squareNear(e.clientX, e.clientY, standing);
    // From the seat, a queen's crown can overlap the pawn one rank ahead.
    // Look past a blocked piece only when starting a move, never on a capture.
    if (selected() === null && from !== null && standing(from) && !movable(from)) {
      const behind = squareNear(e.clientX, e.clientY, sq => sq === from ? 0 : standing(sq));
      if (behind !== null && movable(behind)) from = behind;
    }
    const reselect = from !== null && selected() === from;
    if (!reselect) pick(from);
    if (from !== null && selected() === from && movable(from)) {
      drag = { id: e.pointerId, from, x: e.clientX, y: e.clientY, reselect, since: performance.now(), held: false };
      if (e.isTrusted && e.target instanceof HTMLCanvasElement) e.target.setPointerCapture(e.pointerId);
    }
  };
  const cancel = () => {
    const held = drag?.held;
    drag = null;
    dragOver = null;
    if (held) drop(null);
  };
  // The held piece can hide the next rank from the seat. Keep the preview
  // and the drop on the same ray, looking past the piece being moved.
  const destination = (e: PointerEvent, from: number) =>
    squareNear(e.clientX, e.clientY, sq => sq === from ? 0 : standing(sq), aim);
  addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!open() || selected() !== drag.from) { cancel(); return; }
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 5) {
      if (drag.held) {
        dragOver = null;
        hold(drag.from, null);
      }
      return;
    }
    dragOver = onRoom(e) && !elementAt(e.clientX, e.clientY) ? destination(e, drag.from) : null;
    // Outside the board, hover at the last point until the button is released.
    if (dragOver !== null || !drag.held) hold(drag.from, dragOver === null ? null : aim);
    drag.held = true;
  }, true);
  addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { from, x, y, reselect, held } = drag;
    if (!onRoom(e) || selected() !== from || elementAt(e.clientX, e.clientY)) { cancel(); return; }
    drag = null;
    dragOver = null;
    const moved = Math.hypot(e.clientX - x, e.clientY - y) > 5;
    if (held || moved) drop(moved ? destination(e, from) : null);
    else if (reselect) pick(from);
  }, true);
  addEventListener('pointercancel', e => { if (e.pointerId === drag?.id) cancel(); }, true);
  addEventListener('lostpointercapture', e => { if (e.pointerId === drag?.id) cancel(); }, true);
  addEventListener('blur', cancel);
  addEventListener('pointerdown', press, true);
  addEventListener('mousedown', press, true);
  return () => {
    if (!drag) return;
    if (!open() || selected() !== drag.from) { cancel(); return; }
    // A still press lifts too. Leave short clicks free for two-click play.
    if (!drag.held && performance.now() - drag.since >= 140) {
      drag.held = true;
      hold(drag.from, null);
    }
  };
}
