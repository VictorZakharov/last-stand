// The Crouching Idol (data/decor.ts; an artifact): a figure of greenstone found walled up in the crypt, carved as an old
// carver cuts hard stone: in blocks and planes, every edge worn soft. It squats with its knees drawn up and its forearms
// laid across them, its hands flat on its knees, fingers cut apart; its head big and square, a heavy brow over two amber
// eyes set in deep sockets, a broad flat nose, a down-turned mouth, spools in its ears, a carved band across its brow
// and a stepped crest rising behind; a disc on its chest. It sits on a stepped plinth of dark stone, a fret cut round
// its upper step. The stone is mottled, paler in its veins and darker in what's cut back.
// (a squat egg with balls for knees and three spines read as "a cute toy", from Kenneth's review of #1076)
import { Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { blend, fbm, painted, shade, shaped, type Rgb } from '../decorCarve';
import { fineMats, gemCut, part } from '../decorKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the plinth's two steps (w, h, d, m) and the top the figure sits on */
const STEP1 = [0.15, 0.02, 0.118] as const;
const STEP2 = [0.13, 0.016, 0.1] as const;
const SEAT = STEP1[1] + STEP2[1];
/** the head: its middle's height over the seat, its half width, height and depth (m) */
const HEAD = { y: 0.142, w: 0.044, h: 0.04, d: 0.036 };
/** how far the stone's wear moves a corner (m) */
const WEAR = 0.0011;

/** the greenstone's dark, its ground and its pale veins; the plinth's stone (linear) */
const DARK: Rgb = [0.03, 0.065, 0.045];
const GROUND: Rgb = [0.075, 0.14, 0.09];
const PALE: Rgb = [0.17, 0.27, 0.19];
const PLINTH: Rgb = [0.06, 0.058, 0.06];

/** The greenstone's colour at `at`: mottled ground, pale veins winding through it, `deep` darker where it's cut back. */
function greenstone(at: Vec3, deep: number): Rgb {
  const cloud = fbm(at.x * 60 + 3, at.y * 60, at.z * 60);
  const vein = Math.max(0, 1 - Math.abs(Math.sin((at.x * 0.7 + at.y + at.z * 0.4) * 90 + cloud * 7)) / 0.12);
  const ground = blend(DARK, GROUND, Math.min(1, cloud * 1.6));
  return shade(blend(ground, PALE, vein * 0.55), 1 - deep);
}

/** The plinth's stone at `at`: near black, a faint grain. */
const plinthStone = (at: Vec3, deep: number): Rgb =>
  shade(PLINTH, (0.75 + 0.5 * fbm(at.x * 80, at.y * 80, at.z * 80)) * (1 - deep));

/** `geo` turned by `rot` (rad, as a mesh's), moved to `at`, its corners worn, painted by `paint` (`deep` darker) into `g`. */
function carve(g: Node, geo: Geometry, at: P3, rot: P3, deep = 0,
  paint: (at: Vec3, deep: number) => Rgb = greenstone): void {
  geo.rotateZ(rot[2]).rotateY(rot[1]).rotateX(rot[0]).translate(...at);
  shaped(geo, (p) => {
    const wear = (fbm(p.x * 140, p.y * 140, p.z * 140) - 0.5) * WEAR;
    p.set(p.x + wear, p.y + wear * 0.6, p.z - wear);
  });
  part(g, painted(geo, (p) => paint(p, deep)), fineMats().paintedStone);
}

/** A block `w` by `h` by `d` its edges rounded by `r` (m): a chamfer's two rows round a small one's edges, four round a
 *  large one's (rounded in four rows every block, the idol was 26 thousand triangles) */
const block = (w: number, h: number, d: number, r: number): Geometry =>
  shapes.roundedBox(w, h, d, Math.min(w, h, d) > 0.02 ? 2 : 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

/** The plinth: two stepped blocks of dark stone, a fret of little raised squares and bars cut round the upper step. */
function plinth(g: Node): void {
  carve(g, block(STEP1[0], STEP1[1], STEP1[2], 0.003), [0, STEP1[1] / 2, 0], [0, 0, 0], 0, plinthStone);
  carve(g, block(STEP2[0], STEP2[1], STEP2[2], 0.0025), [0, STEP1[1] + STEP2[1] / 2, 0], [0, 0, 0], 0, plinthStone);
  const y = STEP1[1] + STEP2[1] / 2;
  // (the fret along the front and the sides: a step and a hook in turn, standing a little proud)
  for (let k = 0; k < 9; k++) {
    const x = -0.056 + k * 0.014;
    const tall = k % 2 ? 0.008 : 0.004;
    carve(g, block(0.007, tall, 0.003, 0.0008), [x, y + (k % 2 ? 0 : -0.002), STEP2[2] / 2 + 0.0008], [0, 0, 0], 0.1,
      plinthStone);
  }
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = -0.04 + k * 0.016;
      carve(g, block(0.003, k % 2 ? 0.008 : 0.004, 0.007, 0.0008),
        [side * (STEP2[0] / 2 + 0.0008), y + (k % 2 ? 0 : -0.002), z], [0, 0, 0], 0.1, plinthStone);
    }
  }
}

/** The body: haunches, a torso leaning a little forward, shins up before it, feet with toes cut, a disc on its chest. */
function body(g: Node): void {
  carve(g, block(0.11, 0.046, 0.082, 0.014), [0, SEAT + 0.023, -0.008], [0, 0, 0]);
  // (the torso narrowing to its shoulders)
  const torso = shaped(block(0.086, 0.074, 0.058, 0.014), (p) => {
    const up = (p.y + 0.037) / 0.074;
    p.x *= 1 - up * 0.12;
    p.z *= 1 - up * 0.08;
  });
  carve(g, torso, [0, SEAT + 0.078, -0.016], [0.08, 0, 0]);
  // (the chest's disc: a ring and a cross cut in it)
  carve(g, shapes.cylinder(0.014, 0.015, 0.004, 20).rotateX(Math.PI / 2), [0, SEAT + 0.088, 0.016], [0.08, 0, 0]);
  carve(g, shapes.torus(0.0095, 0.0016, 6, 20), [0, SEAT + 0.088, 0.0185], [0.08, 0, 0], 0.15);
  carve(g, block(0.012, 0.0025, 0.002, 0.0005), [0, SEAT + 0.088, 0.019], [0.08, 0, 0], 0.3);
  carve(g, block(0.0025, 0.012, 0.002, 0.0005), [0, SEAT + 0.088, 0.019], [0.08, 0, 0], 0.3);
  for (const side of [-1, 1]) {
    // (a shin standing up before the haunch, its knee rounded at its top)
    carve(g, block(0.03, 0.07, 0.032, 0.01), [side * 0.026, SEAT + 0.04, 0.03], [-0.12, 0, side * 0.04]);
    carve(g, shapes.sphere(1, 14, 10).scale(0.017, 0.014, 0.018), [side * 0.027, SEAT + 0.074, 0.036], [0, 0, 0]);
    // (a foot flat on the plinth, four toes cut apart along its front)
    carve(g, block(0.032, 0.014, 0.04, 0.005), [side * 0.026, SEAT + 0.007, 0.048], [0, side * -0.08, 0]);
    for (let t = 0; t < 4; t++) {
      carve(g, block(0.0068, 0.009, 0.008, 0.0025),
        [side * (0.0145 + t * 0.0078), SEAT + 0.0045, 0.069 - t * 0.0006], [0, 0, 0], 0.05);
    }
  }
}

/** The arms: from the shoulders down the sides of the shins, forearms laid across the knees, hands flat on them. */
function arms(g: Node): void {
  for (const side of [-1, 1]) {
    carve(g, block(0.024, 0.062, 0.026, 0.009), [side * 0.05, SEAT + 0.088, -0.004], [0.35, 0, side * 0.12]);
    // (the forearm across the knee, toward the middle)
    carve(g, block(0.05, 0.02, 0.022, 0.008), [side * 0.032, SEAT + 0.086, 0.034], [0, side * 0.25, side * -0.08]);
    // (the hand on the other knee's top, its four fingers cut apart and hanging over the front, a thumb)
    const hand: P3 = [side * -0.006, SEAT + 0.089, 0.046];
    carve(g, block(0.02, 0.009, 0.018, 0.003), hand, [0, 0, 0]);
    for (let f = 0; f < 4; f++) {
      carve(g, block(0.0046, 0.016, 0.006, 0.0018),
        [hand[0] + side * (-0.0075 + f * 0.005), hand[1] - 0.006, hand[2] + 0.011], [0.2, 0, 0], 0.04);
    }
    carve(g, block(0.006, 0.006, 0.012, 0.002), [hand[0] + side * 0.012, hand[1] + 0.002, hand[2] + 0.003], [0, 0, 0]);
  }
}

/** The head: a square block, its face cut in planes: brow, sockets and amber eyes, nose, mouth, cheeks, ear spools, a
 *  carved band across its brow and a stepped crest behind. */
function head(g: Node): void {
  const F = fineMats();
  const y = SEAT + HEAD.y, front = 0.012 + HEAD.d;
  carve(g, block(HEAD.w * 2, HEAD.h * 2, HEAD.d * 2, 0.014), [0, y, 0.012], [0, 0, 0]);
  // (the jaw a little wider under the cheeks, heavy)
  carve(g, block(HEAD.w * 1.86, 0.026, HEAD.d * 1.6, 0.008), [0, y - HEAD.h + 0.008, 0.018], [0, 0, 0]);
  // (the brow: a heavy ridge across, a groove over it)
  carve(g, block(0.07, 0.011, 0.012, 0.004), [0, y + 0.012, front - 0.002], [-0.15, 0, 0]);
  for (const side of [-1, 1]) {
    // (a socket cut back under the brow, an almond of amber in it)
    // (the amber standing well out of the socket's hollow: set a hair in front of it, their faces lay on each other)
    carve(g, shapes.sphere(1, 14, 10).scale(0.0125, 0.008, 0.006), [side * 0.017, y + 0.001, front - 0.0035], [0, 0, 0], 0.55);
    part(g, shapes.sphere(1, 14, 8).scale(0.008, 0.0042, 0.003), F.amber, [side * 0.017, y + 0.001, front + 0.0022]);
    part(g, gemCut(0.0026), F.ebony, [side * 0.017, y + 0.001, front + 0.0047], [Math.PI / 2, 0, 0]);
    // (a cheek, a plane swelling under the eye)
    carve(g, shapes.sphere(1, 12, 8).scale(0.013, 0.009, 0.008), [side * 0.024, y - 0.014, front - 0.004], [0, 0, 0]);
    // (an ear: a block on the head's side, a spool in its lobe, a hole through the spool)
    carve(g, block(0.008, 0.026, 0.016, 0.003), [side * (HEAD.w + 0.003), y - 0.004, 0.012], [0, 0, 0]);
    carve(g, shapes.cylinder(0.0085, 0.0085, 0.006, 18).rotateZ(Math.PI / 2), [side * (HEAD.w + 0.007), y - 0.01, 0.014],
      [0, 0, 0]);
    carve(g, shapes.cylinder(0.0042, 0.0042, 0.0062, 14).rotateZ(Math.PI / 2), [side * (HEAD.w + 0.0075), y - 0.01, 0.014],
      [0, 0, 0], 0.6);
  }
  // (the nose: broad and flat, wider at its foot, nostrils cut either side)
  const nose = shaped(block(0.018, 0.024, 0.012, 0.004), (p) => { p.x *= 1 + (0.012 - p.y) * 18; });
  carve(g, nose, [0, y - 0.009, front + 0.001], [0, 0, 0]);
  for (const side of [-1, 1]) {
    carve(g, shapes.sphere(1, 8, 6).scale(0.003, 0.002, 0.003), [side * 0.006, y - 0.02, front + 0.006], [0, 0, 0], 0.6);
  }
  // (the mouth: a lip either side of a dark slit, its corners turned down)
  for (const [dy, deep] of [[-0.0285, 0.0], [-0.0345, 0.0]] as const) {
    const lip = shaped(block(0.034, 0.005, 0.007, 0.002), (p) => { p.y -= Math.abs(p.x) * Math.abs(p.x) * 30; });
    carve(g, lip, [0, y + dy, front - 0.001], [0, 0, 0], deep);
  }
  carve(g, block(0.03, 0.0022, 0.004, 0.0008), [0, y - 0.0315, front - 0.002], [0, 0, 0], 0.7);
  // (the band across the brow: a row of square studs on a raised band)
  carve(g, block(0.09, 0.012, 0.01, 0.003), [0, y + 0.03, front - 0.006], [0, 0, 0]);
  for (let k = 0; k < 7; k++) {
    carve(g, block(0.007, 0.006, 0.003, 0.0012), [-0.036 + k * 0.012, y + 0.03, front - 0.0005], [0, 0, 0], 0.08);
  }
  // (the crest behind it: a stepped plate cut in three tiers, notched at its top)
  const tiers: readonly (readonly [number, number])[] = [[0.08, 0.014], [0.06, 0.012], [0.036, 0.012]];
  let rise = y + HEAD.h - 0.004;
  for (const [wide, tall] of tiers) {
    carve(g, block(wide, tall, 0.012, 0.003), [0, rise + tall / 2, 0.004], [0, 0, 0]);
    rise += tall;
  }
  for (const side of [-1, 0, 1]) {
    carve(g, block(0.006, 0.006, 0.013, 0.0015), [side * 0.011, rise + 0.002, 0.004], [0, 0, 0], 0.08);
  }
}

export function model(g: Node, M: Mats): void {
  void M;
  plinth(g);
  body(g);
  arms(g);
  head(g);
}
