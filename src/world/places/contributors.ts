// The village's contributors' board (its spot and object data/places/contributors.ts; built with the village's other
// places by world/places.ts): two posts under a little roof, as the notice board is, a painted plank across its top
// reading "Contributors", and a note pinned to the board for each contributor (data/contributors.ts), their badge drawn
// on it from their initials and their colour, their login under it. Inspected by E, it opens the window that tells of
// each (ui/screens/contributors/).
import { Mesh, Node, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { BOARD } from '../../data/places/contributors';
import { CONTRIBUTORS, initialsOf, type Contributor } from '../../data/contributors';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { boxWithUV } from '../props';
import { paintBoard, paintedFace, PAINT } from '../signPaint';
import { STANDS_FREE } from '../wall';
import type { PlaceKit } from '../placeKit';

/** The board's frame (m): its posts' place either side, their height and width; the board's width, height, thickness
 *  and foot; the roof's width, depth and how it tilts; the plank across its top (its height, and its middle's). */
const FRAME = {
  post: 1.0, postHigh: 2.7, postWide: 0.15, wide: 2.1, high: 1.2, thick: 0.08, foot: 0.85,
  roofWide: 2.5, roofDeep: 0.72, roofTilt: 0.35, plankHigh: 0.3, plankAt: 2.27,
};
/** a note: its width and height (m), the picture's pixels a metre, the room between notes (m) */
const NOTE = { wide: 0.56, high: 0.8, px: 560, gap: 0.1 };
/** the painted plank's picture: its pixels a metre */
const PLANK_PX = 300;

/** A box of `w` by `h` by `d` standing on `y0`, its middle at (x, z) in `group`, casting and taking shadows. */
function block(group: Node, w: number, h: number, d: number, x: number, y0: number, z: number, material: Material): Mesh {
  const mesh = new Mesh(boxWithUV(w, h, d, 0.5, material.userData.grained === true), material);
  mesh.position.set(x, y0 + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

/** `login` as the note writes it: two lines where its words (by its capitals) split it, as even as they go
 *  (VictorZakharov, Victor and Zakharov), else one. A login on one line was too small to read from a slant. */
function loginLines(login: string): string[] {
  const words = login.match(/[A-Z]?[a-z0-9]+|[A-Z]+(?![a-z])|[^A-Za-z0-9]+/g) ?? [login];
  if (words.length < 2) return [login];
  let best = 1;
  for (let k = 1; k < words.length; k++) {
    const apart = (cut: number) => Math.abs(words.slice(0, cut).join('').length - words.slice(cut).join('').length);
    if (apart(k) < apart(best)) best = k;
  }
  return [words.slice(0, best).join(''), words.slice(best).join('')];
}

/** A contributor's note drawn on `c`, `w` by `h` px: old paper, a pin at its top, their badge (a shield in their colour,
 *  their initials on it) and their login under it. */
function paintNote(c: CanvasRenderingContext2D, w: number, h: number, who: Contributor): void {
  const paper = c.createLinearGradient(0, 0, 0, h);
  paper.addColorStop(0, '#e9dcbc');
  paper.addColorStop(1, '#d4c39c');
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(90,70,40,.35)';
  c.lineWidth = w * 0.02;
  c.strokeRect(w * 0.04, w * 0.04, w * 0.92, h - w * 0.08);
  // (the shield: flat across its top, its sides curving to a point)
  const cx = w / 2, top = h * 0.1, sw = w * 0.5, sh = h * 0.44;
  c.beginPath();
  c.moveTo(cx - sw / 2, top);
  c.lineTo(cx + sw / 2, top);
  c.lineTo(cx + sw / 2, top + sh * 0.45);
  c.quadraticCurveTo(cx + sw / 2, top + sh * 0.85, cx, top + sh);
  c.quadraticCurveTo(cx - sw / 2, top + sh * 0.85, cx - sw / 2, top + sh * 0.45);
  c.closePath();
  c.fillStyle = `hsl(${who.hue} 45% 34%)`;
  c.fill();
  c.lineWidth = w * 0.03;
  c.strokeStyle = PAINT.ink;
  c.stroke();
  c.fillStyle = '#f1e6c8';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 ${Math.round(sw * 0.42)}px Georgia, serif`;
  c.fillText(initialsOf(who), cx, top + sh * 0.43);
  // (their login, a line or two, as large as the paper's width lets every line be: heavy strokes, as a slant's
  // filtering thins a line's width)
  c.fillStyle = c.strokeStyle = PAINT.ink;
  const lines = loginLines(who.login);
  const fontAt = (px: number) => `900 ${px}px Georgia, serif`;
  let size = Math.round(w * (lines.length > 1 ? 0.2 : 0.17));
  c.font = fontAt(size);
  const widest = () => Math.max(...lines.map((line) => c.measureText(line).width));
  const limit = w * 0.84;
  let measured = widest();
  if (measured > limit && size > 8) {
    // Jump directly near the target font size via linear scaling instead of stepping down 1 px at a time.
    size = Math.max(8, Math.min(size - 1, Math.floor(size * (limit / measured)) + 1));
    c.font = fontAt(size);
    while (widest() > limit && size > 8) c.font = fontAt(--size);
  }
  c.lineWidth = size * 0.06;
  c.lineJoin = 'round';
  const first = lines.length > 1 ? h * 0.72 : h * 0.77;
  lines.forEach((line, i) => {
    c.fillText(line, cx, first + i * size * 1.05);
    c.strokeText(line, cx, first + i * size * 1.05);
  });
  // the pin
  c.fillStyle = '#7a2418';
  c.beginPath();
  c.arc(cx, h * 0.05, w * 0.035, 0, Math.PI * 2);
  c.fill();
}

/** The notes, every contributor's drawn side by side into one picture, and each one's share of it across. */
function paintNotes(): HTMLCanvasElement {
  const w = Math.round(NOTE.wide * NOTE.px), h = Math.round(NOTE.high * NOTE.px);
  const canvas = canvasOf(w * CONTRIBUTORS.length, h);
  const c = ctx2d(canvas);
  CONTRIBUTORS.forEach((who, i) => {
    c.save();
    c.translate(i * w, 0);
    paintNote(c, w, h, who);
    c.restore();
  });
  return canvas;
}

/** A note's plane, its share `i` of `n` of the notes' picture on it, facing +z. */
function noteGeometry(i: number, n: number) {
  const g = shapes.plane(NOTE.wide, NOTE.high);
  const uv = g.getAttribute('uv');
  for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / n);
  return g;
}

/** The board built under `scene` where the plan has it: its posts, board, roof, plank and notes. */
function buildBoard(kit: PlaceKit): void {
  const { M, scene } = kit;
  const g = new Node();
  g.name = 'contributors board';
  g.position.set(BOARD.x, 0, BOARD.z);
  g.rotation.y = BOARD.facing;
  const F = FRAME;
  for (const s of [-1, 1]) block(g, F.postWide, F.postHigh, F.postWide, s * F.post, 0, 0, M.freeTimber);
  const board = block(g, F.wide, F.high, F.thick, 0, F.foot, 0, M.freePlanks);
  const roof = block(g, F.roofWide, 0.08, F.roofDeep, 0, F.postHigh - 0.08, 0.05, M.boardRoof);
  roof.rotation.x = F.roofTilt;
  // the plank across its top, painted on its front
  const plankWide = F.wide;
  const canvas = canvasOf(Math.round(plankWide * PLANK_PX), Math.round(F.plankHigh * PLANK_PX));
  paintBoard(ctx2d(canvas), canvas.width, canvas.height, 'Contributors');
  const plank = block(g, plankWide, F.plankHigh, 0.05, 0, F.plankAt - F.plankHigh / 2, 0, M.freePlanks);
  const face = new Mesh(shapes.plane(plankWide, F.plankHigh), paintedFace(M.propFace(textureFromCanvas(canvas))));
  face.position.set(0, F.plankAt, 0.027);
  g.add(face);
  // a note for each, side by side across the board's middle, each a little askew
  const n = CONTRIBUTORS.length;
  const notes = paintedFace(M.propFace(textureFromCanvas(paintNotes())));
  const span = n * NOTE.wide + (n - 1) * NOTE.gap;
  for (let i = 0; i < n; i++) {
    const note = new Mesh(noteGeometry(i, n), notes);
    note.position.set(-span / 2 + NOTE.wide / 2 + i * (NOTE.wide + NOTE.gap), F.foot + F.high / 2, F.thick / 2 + 0.006);
    note.rotation.z = (i % 2 ? -1 : 1) * 0.035;
    g.add(note);
  }
  scene.add(g);
  for (const part of [board, plank]) part.name = STANDS_FREE;
  kit.wall.add(board, false, 'wall', true);
  kit.wall.add(plank, false, 'wall', true);
  const cos = Math.cos(BOARD.facing), sin = Math.sin(BOARD.facing);
  for (const s of [-1, 1]) kit.obstacles.push({ x: BOARD.x + s * F.post * cos, z: BOARD.z - s * F.post * sin, r: 0.2, h: F.postHigh });
}

/** The board built into the village, in the village's own materials. */
export function build(kit: PlaceKit): void {
  buildBoard(kit);
}
