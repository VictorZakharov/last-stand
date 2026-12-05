// The Brass Binnacle (data/decor.ts): a ship's binnacle in little, a mariner's compass on its post: a post turned in
// dark walnut on a brass plate, banded in brass at its foot, knop, shaft and capital; a brass bowl hung in a
// gimbal ring between two posts and tipped toward the room, the card painted with the thirty-two points and a red
// fleur-de-lis north under a low glass in a beaded bezel, a lubber line, its needle on a pivot; and the two soft-iron
// balls on their brass brackets either side that a binnacle carries to steady its needle, each with a finial.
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
  const F = fineMats();
  // (the post: turned in a dark grained walnut, the room's own wood, a moulded foot on a brass plate, a knop banded in
  // brass, a shaft and a capital flaring under the bowl, banded again; brass rods laid along the shaft as flutes lay
  // their faces on its own, `lab decor --faces`)
  // (in the curios' plain walnut, a lathe's smooth shape and nothing else, it read as "a plain orange lathe shape",
  // from Kenneth's review of #1076)
  part(g, turned([[0, 0], [0.066, 0], [0.066, 0.004], [0, 0.004]], 40), F.brass);
  part(g, turned([[0, 0.004], [0.062, 0.004], [0.064, 0.009], [0.058, 0.015], [0.044, 0.019], [0.03, 0.028],
    [0.024, 0.04], [0.021, 0.056], [0.024, 0.06], [0.03, 0.064], [0.03, 0.072], [0.024, 0.076], [0.019, 0.082],
    [0.017, 0.128], [0.02, 0.132], [0.028, 0.142], [0.042, 0.152], [0.046, 0.156], [0.046, POST - 0.004], [0, POST - 0.004]],
  40), M.panel);
  for (const [y, r] of [[0.0185, 0.045], [0.068, 0.0305], [0.13, 0.019], [0.155, 0.0465]] as const) {
    ring(g, r, 0.0018, F.brass, [0, y], [0, 0], 40);
  }
  // (the capital's top: a brass plate the gimbal's two posts stand on)
  part(g, turned([[0, 0], [0.05, 0], [0.051, 0.002], [0.048, 0.004], [0, 0.004]], 40), F.brass, [0, POST - 0.004, 0]);
  // (the gimbal: two brass posts either side, a ring hung between them on pivots, the bowl tipped in it toward the
  // room so its card shows: a gimballed bowl swings, and a binnacle's card read flat as a line at a man's eye)
  const pivot = POST + CASE.high * 0.6;
  for (const side of [-1, 1]) {
    line(g, [side * (CASE.r + 0.006), POST, 0], [side * (CASE.r + 0.006), pivot, 0], 0.0026, F.brass, 8);
    part(g, shapes.sphere(0.0038, 10, 8), F.brass, [side * (CASE.r + 0.006), pivot, 0]);
  }
  ring(g, CASE.r + 0.006, 0.0022, F.brass, [0, pivot, 0], [0, 0], 48);
  const bowl = new Node();
  bowl.position.set(0, pivot, 0);
  bowl.rotation.x = 0.42;
  g.add(bowl);
  // (the bowl: a brass cup, moulded outside, a rolled rim, its inside down to the card's floor near the rim)
  const at = -CASE.high * 0.6;
  const top = at + CASE.high;
  const floor = top - CARD.under;
  part(bowl, turned([[0, at], [CASE.r - 0.008, at], [CASE.r - 0.002, at + 0.005], [CASE.r, top - 0.004], [CASE.r, top],
    [CASE.r - 0.004, top], [CASE.r - 0.005, floor], [0, floor]], 48), F.brass);
  for (const side of [-1, 1]) {
    part(bowl, shapes.cylinder(0.003, 0.003, 0.008, 10).rotateZ(Math.PI / 2), F.brass, [side * (CASE.r + 0.003), 0, 0]);
  }
  part(bowl, shapes.circle(CASE.r - 0.006, 48).rotateX(-Math.PI / 2), cardMaterial(), [0, floor + 0.0008, 0]);
  // (the lubber line: a black mark on the bowl's inside at its fore edge, the heading read against it)
  part(bowl, shapes.box(0.0016, 0.004, 0.0012), F.ebony, [0, floor + 0.0026, -(CASE.r - 0.0056)]);
  // (the needle: a slim lozenge of blued steel, its north half red, balanced on a pin over the card's middle)
  const needle = new Node();
  needle.position.set(0, floor + 0.004, 0);
  needle.rotation.y = 0.38;
  bowl.add(needle);
  part(needle, shapes.cylinder(0.0012, 0.0012, 0.004, 6), F.brass, [0, -0.002, 0]);
  for (const end of [-1, 1]) {
    const half = shapes.cone(0.0036, 0.04, 4).scale(1, 1, 0.3).rotateX(end * Math.PI / 2);
    part(needle, half, end > 0 ? F.ruby : F.steel, [0, 0.0008, end * 0.02]);
  }
  part(needle, shapes.sphere(0.0032, 10, 8), F.gold, [0, 0.0015, 0]);
  // (the glass over it: a low dome in a brass bezel, a knurled ring of beads round the bezel)
  part(bowl, shapes.sphere(CASE.r - 0.003, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, (DOME * 0.5) / (CASE.r - 0.003), 1),
    F.glass, [0, top, 0]);
  ring(bowl, CASE.r - 0.002, 0.0032, F.brass, [0, top], [0, 0], 48);
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2;
    part(bowl, shapes.sphere(0.0013, 5, 4), F.brass, [Math.sin(a) * (CASE.r + 0.0012), top - 0.002, Math.cos(a) * (CASE.r + 0.0012)]);
  }
  // (the two soft-iron balls on their brackets either side: a brass arm from the capital, a turned brass saddle, the
  // ball dark iron, a brass finial on its top)
  for (const side of [-1, 1]) {
    line(g, [side * 0.044, POST - 0.006, 0], [side * (BALL.out - 0.006), POST + 0.002, 0], 0.003, F.brass, 8);
    line(g, [side * 0.03, POST - 0.03, 0], [side * (BALL.out - 0.012), POST - 0.002, 0], 0.0022, F.brass, 8);
    part(g, turned([[0, 0], [0.01, 0], [0.011, 0.002], [0.007, 0.005], [0.009, 0.007], [0, 0.007]], 16), F.brass,
      [side * BALL.out, POST - 0.002, 0]);
    part(g, shapes.sphere(BALL.r, 24, 16), F.iron, [side * BALL.out, POST + 0.005 + BALL.r, 0]);
    part(g, turned([[0, 0], [0.004, 0], [0.003, 0.004], [0.0015, 0.006], [0.0025, 0.008], [0, 0.0095]], 12), F.brass,
      [side * BALL.out, POST + 0.004 + BALL.r * 2, 0]);
  }
}
