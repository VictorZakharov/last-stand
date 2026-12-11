// The board's squares marked while the chess panel is up (ui/screens/chess/chess.ts), and picked there by a click or a
// tap: the piece chosen outlined in gold, as a seat pointed at is outlined in white (entities/sitting.ts), with a gold
// light under it; each square it can go to a bright dot, and a piece of the other side to be taken a red ring round it;
// the last move's two squares a pale light, and a king in check a red one. A press on the room picks the square
// nearest it on the screen, within about half a square, and no press on the room goes through to it while the panel
// shows (it would walk the hero up from his stool). Each light is the effects' own (an additive quad on the halo's map,
// `groundFlash`'s program, as the display spots' marks, ui/screens/curioSpot/spotMarks.ts), so nothing compiles.
import { Mesh, Vec3, type Texture } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { additive } from '../../../core/materials';
import { haloMap } from '../../../fx/effects';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { BOARD, pieceApart, squareWorld } from '../../../world/chessTable';
import { outline } from '../../overlay/outline';
import { elementAt } from '../../kit/forward';
import { G } from '../../../state';

/** A square's mark: the piece chosen, a square it can go to (or take on), the last move, a king in check. */
export type Mark = 'chosen' | 'to' | 'take' | 'last' | 'check';

/** each mark's colour and light, the light's radius (squares), and its shape: the halo's soft ring, a dot with a hard
 *  edge, or a thin ring round the square's edge. Where a piece could go was a soft ring as dim as 0.6, and on the
 *  maple's orange the room's light left it a faint brown circle ("The circles for where you can place the pieces need
 *  to be more visible", Kenneth's): now a dot, near white and bright on both woods (pale blue, it went a dull grey on the darker squares' orange), and a piece to
 *  take a red ring round its foot. */
const LOOK: Record<Mark, { color: number; light: number; radius: number; shape: Shape }> = {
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

/** Every square marked as `marks` says, the piece on `chosen` outlined (null: every mark taken away). */
export function markSquares(marks: ReadonlyMap<number, Mark> | null, chosen: number | null): void {
  if (!marks) {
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
    const look = LOOK[mark];
    if (!m.parent) G.scene.add(m);
    m.position.copy(squareWorld(sq, at)).y += LIFT;
    m.scale.setScalar(BOARD.sq * look.radius);
    mat.color.setHex(look.color).multiplyScalar(look.light);
    const map = mapOf(look.shape);
    if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
  }
  for (; i < MOST; i++) lights[i].m.removeFromParent();
  const want = chosen ?? -1;
  if (want !== lit) {
    lit = want;
    const what = pieceApart(want);
    outline(what.length ? what : null, GOLD, 1);
  }
}

/** The square nearest (x, y) on the screen (css px) within about half a square there, or null; with `up` (m), the
 *  nearest of those `only` keeps by a point that far over its middle (a piece pointed at by its body, not its foot: from
 *  the seat a piece's head stands over the square behind its own). */
export function squareNear(x: number, y: number, up = 0, only?: (sq: number) => boolean): number | null {
  const at = new Vec3();
  // (half a square on the screen, as the board stands in the view now: a1 to b1)
  const a = squareWorld(0, at).project(G.camera);
  const b = squareWorld(1, new Vec3()).project(G.camera);
  const reach = Math.max(8, 0.6 * Math.hypot((b.x - a.x) / 2 * innerWidth, (b.y - a.y) / 2 * innerHeight));
  let best: number | null = null, bestD = reach;
  for (let sq = 0; sq < 64; sq++) {
    if (only && !only(sq)) continue;
    squareWorld(sq, at).y += up;
    const p = at.project(G.camera);
    if (p.z > 1) continue;
    const d = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y);
    if (d < bestD) { bestD = d; best = sq; }
  }
  return best;
}

/** Presses on the room picked up while `open()` (`pick` the square pressed, if any, or null for a press off the
 *  board): every press on the canvas taken before the game's own listeners see it. A press on a panel the engine
 *  draws (the chess panel's buttons, the HUD) is the panel's alone: the kit draws the panels on the same canvas, so
 *  a press on Resign? was taken for a press off the board too, which put Resign back unasked before its click. */
export function pickSquares(open: () => boolean, pick: (sq: number | null) => void): void {
  const onRoom = (e: MouseEvent): boolean => open() && e.target instanceof HTMLCanvasElement;
  const press = (e: MouseEvent): void => {
    if (!onRoom(e)) return;
    e.stopPropagation();
    if (e.type !== 'pointerdown' || elementAt(e.clientX, e.clientY)) return;
    pick(squareNear(e.clientX, e.clientY));
  };
  addEventListener('pointerdown', press, true);
  addEventListener('mousedown', press, true);
}
