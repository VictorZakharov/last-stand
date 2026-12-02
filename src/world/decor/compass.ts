// The Brass Compass (data/decor.ts): a mariner's compass in a brass case, its glass over a card painted with the thirty-two
// points and a red fleur-de-lis north, its needle on a pivot, the lid swung up on its hinge with a gilt ring set round it
// for the thumb, all lying in an open walnut presentation box lined in green velvet, its own lid up behind it.
import { LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { fineMats, part, ring, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the box: its width, depth and the walls' height and thickness; the case's radius and height */
const BOX = { w: 0.26, d: 0.22, high: 0.045, wall: 0.012 };
const CASE = { r: 0.075, high: 0.03 };
/** the card's canvas (px; 256 KB on the GPU) and how far under the case's rim it lies (m) */
const CARD = { px: 256, under: 0.006 };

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
  // (the box: a floor and four walls in walnut, a brass edge, the velvet lining, a hinge and the lid raised behind)
  slab(g, BOX.w, 0.012, BOX.d, [0, 0, 0], F.walnut);
  for (const s of [-1, 1]) {
    slab(g, BOX.wall, BOX.high, BOX.d, [s * (BOX.w / 2 - BOX.wall / 2), 0.012, 0], F.walnut);
    slab(g, BOX.w - BOX.wall * 2, BOX.high, BOX.wall, [0, 0.012, s * (BOX.d / 2 - BOX.wall / 2)], F.walnut);
  }
  slab(g, BOX.w - BOX.wall * 2, 0.008, BOX.d - BOX.wall * 2, [0, 0.012, 0], F.velvetGreen);
  slab(g, BOX.w + 0.002, 0.003, 0.004, [0, 0.012 + BOX.high, BOX.d / 2], F.brass);
  const lid = new Node();
  lid.position.set(0, 0.012 + BOX.high, -BOX.d / 2);
  lid.rotation.x = -1.62;
  g.add(lid);
  slab(lid, BOX.w, 0.012, BOX.d, [0, 0, BOX.d / 2 - BOX.d / 2], F.walnut).position.z = BOX.d / 2;
  part(lid, shapes.box(BOX.w - 0.024, 0.004, BOX.d - 0.024), F.velvetGreen, [0, -0.0015, BOX.d / 2]);
  part(lid, shapes.box(0.05, 0.002, 0.012), F.brass, [0, -0.0035, BOX.d - 0.03]);
  for (const s of [-1, 1]) part(g, shapes.cylinder(0.005, 0.005, 0.03, 8).rotateZ(Math.PI / 2), F.brass, [s * 0.07, 0.057, -BOX.d / 2]);
  // (the case in the box, a velvet cradle round it)
  const at = 0.02;
  part(g, turned([[0, at], [CASE.r + 0.012, at], [CASE.r + 0.012, at + 0.004], [0, at + 0.004]], 32), F.velvetGreen);
  // (the case: a brass cup, its outside moulded, a rolled rim, its inside wall down to the floor the card lies on)
  const floor = at + CASE.high - CARD.under;
  part(g, turned([[0, at + 0.004], [CASE.r + 0.003, at + 0.004], [CASE.r + 0.006, at + 0.01], [CASE.r, at + CASE.high - 0.004],
    [CASE.r - 0.002, at + CASE.high], [CASE.r - 0.005, at + CASE.high], [CASE.r - 0.006, floor], [0, floor]], 48), F.brass);
  ring(g, CASE.r + 0.004, 0.003, F.gold, [0, at + 0.012]);
  const top = at + CASE.high;
  // (the card: its paper painted with the points and degrees, a hair over the case's floor)
  part(g, shapes.circle(CASE.r - 0.007, 48).rotateX(-Math.PI / 2), cardMaterial(), [0, floor + 0.0008, 0]);
  // (the glass dome over it in a gilt bezel, the needle on its pivot, a little cap on it)
  part(g, shapes.sphere(CASE.r - 0.005, 32, 8, 0, Math.PI * 2, 0, 0.5).scale(1, 0.22, 1), F.glass, [0, top - 0.0133, 0]);
  ring(g, CASE.r - 0.004, 0.0034, F.gold, [0, top], [0, 0], 48);
  // (the needle: a slim lozenge of blued steel, its north half red, balanced on a pin over the card's middle)
  const needle = new Node();
  needle.position.set(0, floor + 0.004, 0);
  needle.rotation.y = 0.38;
  g.add(needle);
  part(needle, shapes.cylinder(0.0012, 0.0012, 0.004, 6), F.brass, [0, -0.002, 0]);
  for (const end of [-1, 1]) {
    const half = shapes.cone(0.0042, 0.05, 4).scale(1, 1, 0.3).rotateX(end * Math.PI / 2);
    part(needle, half, end > 0 ? F.ruby : F.steel, [0, 0.0008, end * 0.025]);
  }
  part(needle, shapes.sphere(0.0035, 10, 8), F.gold, [0, 0.0015, 0]);
  // (the thumb ring on its hinge at the case's front and the case's own hinged lid, raised)
  ring(g, 0.012, 0.0022, F.gold, [0, at + 0.022, CASE.r - 0.0005], [Math.PI / 2, 0]);
  const caseLid = new Node();
  caseLid.position.set(0, top, -CASE.r + 0.006);
  caseLid.rotation.x = -1.65;
  g.add(caseLid);
  part(caseLid, shapes.cylinder(CASE.r, CASE.r, 0.006, 36), F.brass, [0, 0.002, CASE.r]);
  ring(caseLid, CASE.r - 0.008, 0.0022, F.gold, [0, -0.0015, CASE.r]);
  part(caseLid, shapes.cylinder(CASE.r - 0.016, CASE.r - 0.016, 0.002, 28), F.sapphire, [0, -0.0025, CASE.r]);
}
