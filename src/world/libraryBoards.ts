// The two boards over the library's Codex (world/houses/library.ts): the room's name in gold on dark oak, and the
// illuminated leaf that says what the Codex is for. Both are lettering, drawn at the screen's own pixels.
import type { Node } from '../engine/api/index.ts';
import { BODY, DISPLAY, framed, parchment, writing, type Mats } from './rooms';

type Pen = CanvasRenderingContext2D;
/** the leaf's picture (px) and its size on the wall (m) */
const LEAF = { w: 512, h: 768, wide: 0.91, high: 1.32 };
const INK = '#3a200c', RED = '#7a1712', GOLD = '#c1923e', PALE = '#ecd08a';

/** The library's sign over the back wall's alcove: its name in gold on dark boards. */
export function nameBoard(frame: Node, M: Mats, y: number): void {
  const board = writing(M, 768, 160, 2.0, 0.42);
  board.write((cx, w, h) => {
    const wood = cx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#3a2414'); wood.addColorStop(1, '#22140a');
    cx.fillStyle = wood; cx.fillRect(0, 0, w, h);
    cx.strokeStyle = '#c99a48'; cx.lineWidth = 6; cx.strokeRect(10, 10, w - 20, h - 20);
    cx.fillStyle = '#e8c070'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `700 ${Math.round(h * 0.42)}px ${DISPLAY}`;
    cx.fillText('LIBRARY', w / 2, h * 0.44, w - 60);
    cx.font = `italic 500 ${Math.round(h * 0.17)}px ${BODY}`;
    cx.fillStyle = '#c8a060';
    cx.fillText('All that is known of foes, heroes and the ways of war', w / 2, h * 0.78, w - 60);
  });
  framed(frame, M, board, 0, y, 2.0, 0.42);
}

/** A lozenge `r` px to its points, light on its upper side. */
function lozenge(cx: Pen, x: number, y: number, r: number): void {
  for (const [tone, s] of [[PALE, -1], [GOLD, 1]] as const) {
    cx.fillStyle = tone;
    cx.beginPath();
    cx.moveTo(x - r * 0.7, y);
    cx.lineTo(x, y + s * r);
    cx.lineTo(x + r * 0.7, y);
    cx.fill();
  }
}

/** The leaf's border: a red band set with gold lozenges between two gold rules, a boss at each corner. */
function leafBorder(cx: Pen, w: number, h: number): void {
  const [out, wide] = [16, 26], middle = out + wide / 2;
  cx.strokeStyle = RED;
  cx.lineWidth = wide;
  cx.strokeRect(middle, middle, w - middle * 2, h - middle * 2);
  cx.strokeStyle = GOLD;
  cx.lineWidth = 3;
  for (const inset of [out, out + wide]) cx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  cx.lineWidth = 1.5;
  cx.strokeStyle = INK;
  cx.strokeRect(out + wide + 9, out + wide + 9, w - (out + wide + 9) * 2, h - (out + wide + 9) * 2);
  const along = (long: number, place: (at: number) => readonly [number, number]): void => {
    const count = Math.round((long - middle * 2) / 34);
    for (let k = 1; k < count; k++) lozenge(cx, ...place(middle + (k / count) * (long - middle * 2)), k % 2 ? 8 : 4.5);
  };
  for (const y of [middle, h - middle]) along(w, (at) => [at, y]);
  for (const x of [middle, w - middle]) along(h, (at) => [x, at]);
  for (const x of [middle, w - middle]) for (const y of [middle, h - middle]) {
    cx.fillStyle = GOLD;
    cx.fillRect(x - 17, y - 17, 34, 34);
    cx.fillStyle = RED;
    cx.fillRect(x - 13, y - 13, 26, 26);
    lozenge(cx, x, y, 11);
  }
}

/** A penman's flourish either side of (x, y): two curling strokes running out to `reach`, a lozenge between. */
function flourish(cx: Pen, x: number, y: number, reach: number): void {
  cx.strokeStyle = RED;
  cx.lineCap = 'round';
  for (const s of [-1, 1]) {
    cx.lineWidth = 2.6;
    cx.beginPath();
    cx.moveTo(x + s * 14, y);
    cx.bezierCurveTo(x + s * reach * 0.4, y - 13, x + s * reach * 0.6, y + 13, x + s * reach, y);
    cx.stroke();
    cx.lineWidth = 1.8;
    cx.beginPath();
    cx.arc(x + s * reach * 0.5, y - 7, 5, 0, Math.PI * 1.5);
    cx.stroke();
  }
  lozenge(cx, x, y, 9);
}

/** Wardenhollow's seal: its letter in gold on red wax, in a beaded ring. */
function seal(cx: Pen, x: number, y: number, r: number): void {
  const wax = cx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  wax.addColorStop(0, '#a82a20'); wax.addColorStop(0.7, RED); wax.addColorStop(1, '#4c0c0a');
  cx.fillStyle = wax;
  cx.beginPath();
  cx.arc(x, y, r, 0, Math.PI * 2);
  cx.fill();
  cx.strokeStyle = GOLD;
  for (const [out, line] of [[r, 4], [r * 0.76, 2]]) {
    cx.lineWidth = line;
    cx.beginPath();
    cx.arc(x, y, out, 0, Math.PI * 2);
    cx.stroke();
  }
  for (let k = 0; k < 28; k++) {
    const turn = (k / 28) * Math.PI * 2;
    cx.fillStyle = k % 2 ? GOLD : PALE;
    cx.beginPath();
    cx.arc(x + Math.cos(turn) * r * 0.88, y + Math.sin(turn) * r * 0.88, 3.2, 0, Math.PI * 2);
    cx.fill();
  }
  cx.font = `700 ${Math.round(r * 0.95)}px ${DISPLAY}`;
  cx.textBaseline = 'middle';
  cx.fillStyle = '#3c0806';
  cx.fillText('W', x + 1.5, y + 4.5);
  cx.fillStyle = PALE;
  cx.fillText('W', x, y + 2);
}

/** The leaf over the Codex, on wall frame `frame`, its middle `y` m up. */
export function codexLeaf(frame: Node, M: Mats, y: number): void {
  const leaf = writing(M, LEAF.w, LEAF.h, LEAF.wide, LEAF.high);
  leaf.write((cx, w, h) => {
    parchment(cx, w, h, 61);
    leafBorder(cx, w, h);
    // (its words well inside the ruled line: they ran up against it)
    const most = w * 0.7;
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillStyle = INK;
    cx.font = `700 46px ${DISPLAY}`;
    cx.fillText('Of the Foes', w / 2, 124, most);
    cx.fillText('and the Heroes', w / 2, 180, most);
    flourish(cx, w / 2, 232, w * 0.27);
    seal(cx, w / 2, 366, 92);
    flourish(cx, w / 2, 502, w * 0.27);
    cx.fillStyle = INK;
    cx.font = `500 33px ${BODY}`;
    cx.textBaseline = 'middle';
    ['Read here what the village', 'has learnt of every foe,', 'every boss and every hero.'].forEach((line, k) => cx.fillText(line, w / 2, 560 + k * 46, most));
  });
  framed(frame, M, leaf, 0, y, LEAF.wide, LEAF.high);
}
