// Odo's red-strapped consignment, drawn in the same atlas as the village signs.
import { drawText, measure, type TextStyle } from '../../overlay/paint';

type Canvas = CanvasRenderingContext2D;
export const NOTICE_HEIGHT = 88;
const title: TextStyle = { face: 'display', size: 25, weight: 700, color: '#fff3d0' };
const detail: TextStyle = { face: 'body', size: 21, weight: 500, color: '#ffd487' };
const destination = 'Ready at your Homestead';
const textStart = 99;

export function noticeWidth(item: string) {
  const text = Math.max(measure(item, title).w, measure(destination, detail).w);
  return Math.min(406, Math.max(304, textStart + Math.ceil(text) + 24));
}

function metal(c: Canvas, y: number, h: number) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#fff2b2');
  g.addColorStop(.28, '#d69946');
  g.addColorStop(.59, '#ffe196');
  g.addColorStop(1, '#96551f');
  return g;
}

function consignment(c: Canvas) {
  c.save();
  c.translate(46, 44);
  const halo = c.createRadialGradient(0, 0, 8, 0, 0, 43);
  halo.addColorStop(0, '#ffa84492');
  halo.addColorStop(1, '#ff9b3000');
  c.fillStyle = halo;
  c.fillRect(-43, -39, 86, 78);
  c.lineWidth = 1.6;
  c.strokeStyle = '#200e07';
  c.lineJoin = 'round';
  // Three local planes keep the gilded edges and straps aligned across the lid.
  function face(w: number, h: number, top: string, bottom: string) {
    const wood = c.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, top);
    wood.addColorStop(1, bottom);
    c.fillStyle = wood;
    c.fillRect(0, 0, w, h);
    c.strokeRect(0, 0, w, h);
    for (let i = 1; i < 4; i++) {
      c.fillStyle = '#2e1009bc';
      c.fillRect(0, i * h / 4, w, 1.4);
      c.fillStyle = '#ffda903f';
      c.fillRect(0, i * h / 4 + 1.4, w, 1);
    }
  }
  function straps(h: number) {
    for (const x of [5, 30]) {
      c.fillStyle = '#ffc774';
      c.fillRect(x, 0, 6, h);
      c.fillStyle = '#ad2223';
      c.fillRect(x + 1, 0, 4, h);
    }
  }
  c.save();
  c.transform(1, .22, -.83, .5, -10, -26);
  face(41, 24, '#ffbf6b', '#a95223');
  straps(24);
  c.restore();
  c.save();
  c.transform(.83, -.5, 0, 1, 11, -5);
  face(24, 29, '#904220', '#4a2114');
  c.fillStyle = metal(c, 0, 29);
  for (const x of [0, 19]) for (const y of [0, 24]) c.fillRect(x, y, 5, 5);
  c.fillRect(7, 11, 10, 3);
  c.restore();
  c.save();
  c.transform(1, .22, 0, 1, -30, -14);
  face(41, 29, '#c67535', '#653015');
  straps(29);
  c.fillStyle = metal(c, 0, 29);
  for (const x of [0, 35]) for (const y of [0, 23]) c.fillRect(x, y, 6, 6);
  c.fillRect(0, 0, 41, 2);
  c.fillRect(16, 6, 9, 11);
  c.fillStyle = '#42170c';
  c.fillRect(19, 9, 3, 5);
  c.restore();
  for (const [x, y, r] of [[20, -23, 7], [30, -29, 3], [-27, 23, 4]]) {
    c.fillStyle = '#fff0aa';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, d = i % 2 ? r * .3 : r;
      c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a) * 1.3);
    }
    c.closePath();
    c.fill();
  }
  c.restore();
}

export function deliveryArt(c: Canvas, scale: number, w: number, item: string) {
  const h = NOTICE_HEIGHT;
  const enamel = c.createLinearGradient(0, 0, 0, h);
  enamel.addColorStop(0, '#253939');
  enamel.addColorStop(.55, '#122022');
  enamel.addColorStop(1, '#0b1114');
  function frame(inset: number, cut: number, fill: string | CanvasGradient) {
    const l = inset, r = w - inset, b = h - inset;
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(l + cut, l);
    c.lineTo(r - cut, l);
    c.lineTo(r, l + cut);
    c.lineTo(r, b - cut);
    c.lineTo(r - cut, b);
    c.lineTo(l + cut, b);
    c.lineTo(l, b - cut);
    c.lineTo(l, l + cut);
    c.closePath();
    c.fill();
  }
  frame(0, 11, '#190f0a');
  frame(1.5, 10, metal(c, 0, h));
  frame(3.5, 9, enamel);
  frame(6, 7, '#9b7b475e');
  frame(7, 6, enamel);

  const icon = w >= 300;
  const x = icon ? textStart : 18;
  if (icon) {
    consignment(c);
    const line = c.createLinearGradient(0, 10, 0, h - 10);
    line.addColorStop(0, '#eeb96c00');
    line.addColorStop(.5, '#eeb96cb0');
    line.addColorStop(1, '#eeb96c00');
    c.fillStyle = line;
    c.fillRect(85, 10, 1.5, h - 20);
  }
  function row(text: string, y: number, style: TextStyle) {
    const space = w - x - 17;
    let run = measure(text, style);
    if (run.w > space) {
      style = { ...style, size: Math.floor(style.size * space / run.w) };
      run = measure(text, style);
    }
    drawText(c, run, x, y - run.h / 2, style, scale);
  }
  row(item, 31, title);
  row(destination, 59, detail);
}
