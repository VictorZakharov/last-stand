// The Brass Compass (data/decor.ts): a ship's binnacle in little, a mariner's compass on its post: a turned walnut
// post on a moulded foot, a brass bowl on its capital, the card painted with the thirty-two points and a red
// fleur-de-lis north under a glass dome, its needle on a pivot; two brass ribs over the dome to a knob, and the two
// soft-iron balls on their brackets either side that a binnacle carries to steady its needle.
// (it lay in an open walnut box with its lid up, one of the open boxes that read alike from the room, "both like a
// laptop", from Victor's review of #1076: a post with a dome and two balls is its own shape)
import { LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the post's capital's height; the bowl's radius and height; the dome's height over the bowl (m) */
const POST = 0.162;
const CASE = { r: 0.054, high: 0.026 };
const DOME = 0.046;
/** the card's canvas (px; 256 KB on the GPU) and how far under the bowl's rim it lies (m) */
const CARD = { px: 256, under: 0.006 };
/** the balls: their radius and how far out from the middle (m) */
const BALL = { r: 0.019, out: 0.086 };

/** The card painted: an aged paper disc, a ring of degrees numbered by tens, the thirty-two points as a star of
 *  shaded rays (the cardinal ones longest), a red fleur-de-lis at north, the winds' initials, a little rose at its middle. */
function paintCard(): HTMLCanvasElement {
  const size = CARD.px, mid = size / 2;
  const c = canvasOf(size), cx = ctx2d(c);
  const paper = cx.createRadialGradient(mid, mid, 10, mid, mid, mid);
  paper.addColorStop(0, '#f4ead0');
  paper.addColorStop(1, '#d8c8a0');
  cx.fillStyle = paper;
  cx.fillRect(0, 0, size, size);
  cx.strokeStyle = '#2a1a0c';
  cx.fillStyle = '#2a1a0c';
  // (the degrees: two circles, a tick each two degrees, longer each ten, numbered each thirty)
  for (const r of [mid - 4, mid - 18]) {
    cx.beginPath();
    cx.arc(mid, mid, r, 0, Math.PI * 2);
    cx.lineWidth = 1.5;
    cx.stroke();
  }
  cx.lineWidth = 1;
  for (let k = 0; k < 180; k++) {
    const a = (k / 180) * Math.PI * 2, long = k % 5 ? 5 : 10;
    cx.beginPath();
    cx.moveTo(mid + Math.sin(a) * (mid - 4), mid - Math.cos(a) * (mid - 4));
    cx.lineTo(mid + Math.sin(a) * (mid - 4 - long), mid - Math.cos(a) * (mid - 4 - long));
    cx.stroke();
  }
  // (the points: a ray each, light and dark halves, the cardinal ones reaching the ring)
  for (let k = 31; k >= 0; k--) {
    const a = (k / 32) * Math.PI * 2;
    const long = k % 8 === 0 ? mid - 22 : k % 4 === 0 ? mid - 38 : k % 2 === 0 ? mid - 52 : mid - 64;
    const wide = k % 8 === 0 ? 0.14 : k % 4 === 0 ? 0.16 : 0.1;
    const tip = [mid + Math.sin(a) * long, mid - Math.cos(a) * long];
    for (const side of [-1, 1]) {
      const b = a + side * wide;
      cx.beginPath();
      cx.moveTo(mid, mid);
      cx.lineTo(tip[0], tip[1]);
      cx.lineTo(mid + Math.sin(b) * long * 0.28, mid - Math.cos(b) * long * 0.28);
      cx.closePath();
      cx.fillStyle = k === 0 ? (side < 0 ? '#b02018' : '#801010') : side < 0 ? '#e8dcc0' : k % 8 === 0 ? '#2a1a0c' : '#5a4a30';
      cx.fill();
      cx.strokeStyle = '#2a1a0c';
      cx.stroke();
    }
  }
  // (the winds' initials between the rays and the ring, and a red fleur-de-lis at north)
  cx.font = 'bold 13px serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillStyle = '#2a1a0c';
  ['', 'E', 'S', 'W'].forEach((letter, k) => {
    const a = (k / 4) * Math.PI * 2;
    if (letter) cx.fillText(letter, mid + Math.sin(a) * (mid - 30), mid - Math.cos(a) * (mid - 30));
  });
  cx.fillStyle = '#b02018';
  cx.beginPath();
  cx.moveTo(mid, 14);
  cx.quadraticCurveTo(mid + 9, 24, mid + 2, 34);
  cx.lineTo(mid - 2, 34);
  cx.quadraticCurveTo(mid - 9, 24, mid, 14);
  cx.fill();
  for (const side of [-1, 1]) {
    cx.beginPath();
    cx.moveTo(mid, 30);
    cx.quadraticCurveTo(mid + side * 14, 18, mid + side * 11, 32);
    cx.quadraticCurveTo(mid + side * 6, 30, mid, 34);
    cx.fill();
  }
  cx.beginPath();
  cx.arc(mid, mid, 9, 0, Math.PI * 2);
  cx.fillStyle = '#c8a040';
  cx.fill();
  cx.stroke();
  return c;
}

let card: LitMaterial | null = null;
/** The card's paper, made once and shared by both rooms. */
const cardMaterial = (): LitMaterial =>
  (card ??= new LitMaterial({ map: textureFromCanvas(paintCard()), roughness: 0.7 }));

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the post: a moulded foot, a turned shaft with a collar, a capital flaring under the bowl)
  part(g, turned([[0, 0], [0.062, 0], [0.064, 0.006], [0.058, 0.012], [0.04, 0.018], [0.026, 0.03], [0.022, 0.06],
    [0.027, 0.066], [0.022, 0.072], [0.02, 0.13], [0.03, 0.146], [0.046, 0.156], [0.048, POST], [0, POST]], 32), F.walnut);
  // (the bowl: a brass cup, moulded outside, a rolled rim, its inside down to the floor the card lies on)
  const at = POST;
  const top = at + CASE.high;
  const floor = top - CARD.under;
  part(g, turned([[0, at], [CASE.r - 0.006, at], [CASE.r, at + 0.006], [CASE.r + 0.002, top - 0.004], [CASE.r, top],
    [CASE.r - 0.004, top], [CASE.r - 0.005, floor], [0, floor]], 48), F.brass);
  ring(g, CASE.r + 0.002, 0.0026, F.gold, [0, at + 0.012]);
  part(g, shapes.circle(CASE.r - 0.006, 48).rotateX(-Math.PI / 2), cardMaterial(), [0, floor + 0.0008, 0]);
  // (the needle: a slim lozenge of blued steel, its north half red, balanced on a pin over the card's middle)
  const needle = new Node();
  needle.position.set(0, floor + 0.004, 0);
  needle.rotation.y = 0.38;
  g.add(needle);
  part(needle, shapes.cylinder(0.0012, 0.0012, 0.004, 6), F.brass, [0, -0.002, 0]);
  for (const end of [-1, 1]) {
    const half = shapes.cone(0.0036, 0.04, 4).scale(1, 1, 0.3).rotateX(end * Math.PI / 2);
    part(needle, half, end > 0 ? F.ruby : F.steel, [0, 0.0008, end * 0.02]);
  }
  part(needle, shapes.sphere(0.0032, 10, 8), F.gold, [0, 0.0015, 0]);
  // (the dome of glass over it in a gilt bezel, two brass ribs crossing over it to a knob)
  part(g, shapes.sphere(CASE.r - 0.003, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, DOME / (CASE.r - 0.003), 1),
    F.glass, [0, top, 0]);
  ring(g, CASE.r - 0.002, 0.0032, F.gold, [0, top], [0, 0], 48);
  for (const turn of [0, Math.PI / 2]) {
    part(g, shapes.torus(1, 0.0022 / (CASE.r - 0.001), 5, 24, Math.PI).scale(CASE.r - 0.001, DOME + 0.001, CASE.r - 0.001),
      F.brass, [0, top, 0], [0, turn, 0]);
  }
  part(g, turned([[0, 0], [0.008, 0], [0.006, 0.006], [0.0035, 0.008], [0.005, 0.012], [0, 0.015]], 16), F.brass,
    [0, top + DOME - 0.001, 0]);
  // (the two balls on their brackets either side of the bowl, each on a little arm from the capital)
  for (const side of [-1, 1]) {
    line(g, [side * 0.04, at - 0.004, 0], [side * (BALL.out - 0.004), at + 0.006, 0], 0.0035, F.brass, 8);
    part(g, turned([[0, 0], [0.008, 0], [0.008, 0.004], [0, 0.004]], 12), F.brass, [side * BALL.out, at + 0.004, 0]);
    part(g, shapes.sphere(BALL.r, 20, 14), F.brass, [side * BALL.out, at + 0.008 + BALL.r, 0]);
  }
}
