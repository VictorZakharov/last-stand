// The living things on the tapestries (worked.ts) and the hall's glass: a hind, and a horseman under arms.
import { disc, star, type Pen } from './sheet';

const GOLD = '#b78f4b', DARK = '#1a1612';

/** A hind looking back, grazing ground under it. */
export function deer(pen: Pen, x: number, foot: number, size: number): void {
  pen.save();
  pen.translate(x, foot);
  pen.scale(size, size);
  pen.fillStyle = '#a2673a';
  pen.beginPath();
  pen.moveTo(-34, -40);
  pen.bezierCurveTo(-20, -50, 10, -46, 24, -44);
  pen.bezierCurveTo(30, -56, 32, -66, 40, -74);
  pen.lineTo(56, -68);
  pen.lineTo(46, -62);
  pen.bezierCurveTo(42, -50, 40, -38, 34, -28);
  pen.lineTo(34, 0);
  pen.lineTo(28, 0);
  pen.lineTo(26, -24);
  pen.bezierCurveTo(8, -20, -10, -20, -20, -26);
  pen.lineTo(-24, 0);
  pen.lineTo(-30, 0);
  pen.lineTo(-32, -26);
  pen.fill();
  pen.strokeStyle = '#6d4322';
  pen.lineWidth = 2.4;
  for (const way of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(41, -74);
    pen.quadraticCurveTo(41 + way * 8, -86, 41 + way * 6, -98);
    pen.moveTo(41 + way * 6, -86);
    pen.lineTo(41 + way * 15, -94);
    pen.stroke();
  }
  pen.restore();
}

/** how one rides: his horse's legs (0 or 1), his head, what's in his hand and how far it leans */
export interface How { stride?: 0 | 1; head?: 'helm' | 'hood' | 'bare'; arm?: 'lance' | 'banner' | 'horn' | 'none'; lean?: number }

/** A horseman riding to the right, about 90 wide: his horse in `coat`, himself in `livery`, a lance with a pennon. */
export function horseman(pen: Pen, x: number, foot: number, size: number, coat: string, livery: string, metal: string,
  { stride = 0, head = 'helm', arm = 'lance', lean = 0 }: How = {}): void {
  pen.save();
  pen.translate(x, foot - 34 * size);
  pen.scale(size, size);
  pen.fillStyle = coat;
  pen.beginPath();
  pen.moveTo(-42, -8);
  pen.bezierCurveTo(-46, -26, -20, -32, 0, -29);
  pen.bezierCurveTo(10, -28, 18, -31, 24, -40);
  pen.bezierCurveTo(28, -52, 34, -62, 44, -64);
  pen.lineTo(47, -71);
  pen.lineTo(50, -63);
  pen.bezierCurveTo(58, -58, 66, -50, 69, -44);
  pen.bezierCurveTo(66, -39, 60, -40, 56, -44);
  pen.bezierCurveTo(52, -46, 48, -46, 46, -41);
  pen.bezierCurveTo(44, -30, 40, -18, 36, -11);
  if (stride) {
    // (walking: the near fore leg back under him, the far one set down ahead)
    for (const [px, py] of [[41, 10], [47, 34], [40, 34], [34, 12], [29, -1], [22, 14], [13, 24], [8, 20], [15, 8], [17, -4]]) pen.lineTo(px, py);
  } else {
    pen.bezierCurveTo(46, -8, 54, -4, 57, 4);
    pen.lineTo(53, 16);
    pen.lineTo(47, 15);
    pen.lineTo(49, 6);
    pen.bezierCurveTo(40, 3, 34, 1, 30, -2);
    pen.lineTo(27, 18);
    pen.lineTo(30, 34);
    pen.lineTo(22, 34);
    pen.lineTo(20, 16);
    pen.lineTo(17, -4);
  }
  pen.bezierCurveTo(4, -1, -10, -3, -18, -6);
  pen.bezierCurveTo(-14, 6, -12, 14, -10, 20);
  pen.lineTo(-16, 34);
  pen.lineTo(-24, 34);
  pen.lineTo(-19, 20);
  pen.bezierCurveTo(-28, 8, -34, 4, -36, 1);
  for (const [px, py] of stride ? [[-38, 16], [-40, 34], [-48, 34], [-45, 14]] : [[-44, 14], [-54, 27], [-60, 22], [-51, 9]]) pen.lineTo(px, py);
  pen.bezierCurveTo(-49, 0, -46, -4, -42, -8);
  pen.fill();
  // (its tail and its mane)
  pen.strokeStyle = DARK;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(-41, -18);
  pen.quadraticCurveTo(-60, -20, -62, 6);
  pen.stroke();
  pen.lineWidth = 4;
  pen.beginPath();
  pen.moveTo(43, -65);
  pen.quadraticCurveTo(28, -56, 20, -34);
  pen.stroke();
  // (its cloth, and the reins)
  pen.fillStyle = livery;
  pen.beginPath();
  pen.moveTo(-22, -31);
  pen.lineTo(16, -31);
  pen.lineTo(19, -6);
  pen.lineTo(-24, -8);
  pen.fill();
  pen.strokeStyle = GOLD;
  pen.lineWidth = 2;
  pen.strokeRect(-20, -28, 34, 17);
  pen.beginPath();
  pen.moveTo(56, -46);
  pen.quadraticCurveTo(36, -34, 14, -44);
  pen.stroke();
  // (himself: a cloak, a body, a leg, a helm; a lance)
  pen.fillStyle = livery;
  pen.beginPath();
  pen.moveTo(2, -64);
  pen.quadraticCurveTo(-28, -50, -32, -26);
  pen.lineTo(-6, -30);
  pen.fill();
  pen.fillStyle = metal;
  pen.beginPath();
  pen.moveTo(-6, -30);
  pen.lineTo(-5, -62);
  pen.lineTo(9, -62);
  pen.lineTo(11, -30);
  pen.fill();
  disc(pen, 3, -71, 8, metal);
  pen.fillRect(-1, -14, 7, 12);
  pen.beginPath();
  pen.moveTo(3, -32);
  pen.lineTo(12, -30);
  pen.lineTo(12, -8);
  pen.lineTo(18, 0);
  pen.lineTo(6, 0);
  pen.fill();
  if (head === 'helm') {
    pen.fillStyle = DARK;
    pen.fillRect(2, -74, 9, 2.2);
  } else {
    disc(pen, 4, -71, 7, '#c99b72');
    pen.fillStyle = head === 'hood' ? livery : '#4a2c18';
    pen.beginPath();
    pen.arc(2, -72, head === 'hood' ? 9.5 : 8, Math.PI * 0.45, Math.PI * 1.75);
    pen.lineTo(4, -72);
    pen.fill();
  }
  if (arm === 'horn') {
    pen.strokeStyle = GOLD;
    pen.lineWidth = 3.5;
    pen.beginPath();
    pen.moveTo(10, -68);
    pen.quadraticCurveTo(24, -62, 29, -76);
    pen.stroke();
  }
  if (arm === 'horn' || arm === 'none') {
    pen.restore();
    return;
  }
  pen.translate(12, -26);
  pen.rotate(lean);
  pen.translate(-12, 26);
  pen.strokeStyle = '#8a6436';
  pen.lineWidth = 2.6;
  pen.beginPath();
  pen.moveTo(12, -26);
  pen.lineTo(24, -124);
  pen.stroke();
  if (arm === 'banner') {
    pen.fillStyle = '#2f568e';
    pen.beginPath();
    for (const [px, py] of [[23.5, -122], [-14, -118], [-4, -103], [-16, -88], [20, -88]]) pen.lineTo(px, py);
    pen.fill();
    star(pen, 9, -104, 9, 8, 0.45, GOLD);
    pen.restore();
    return;
  }
  pen.fillStyle = '#c2563c';
  pen.beginPath();
  pen.moveTo(23.5, -120);
  pen.lineTo(-6, -114);
  pen.lineTo(4, -108);
  pen.lineTo(-6, -102);
  pen.lineTo(21.5, -100);
  pen.fill();
  star(pen, 24.5, -126, 6, 4, 0.4, metal);
  pen.restore();
}
