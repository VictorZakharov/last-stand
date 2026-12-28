// The Marshal's own hanging, by her bed: a white stag stood in a wood at dusk, the flowers of the valley under him.
import { mulberry } from '../../util';
import { disc, leaf, star, type Pen, type Sheet } from './sheet';
import { bordered, castle, flowers, GOLD, PALE, range, RED, woodland } from './workedGround';

const COAT = '#d9ccb0', SHADE = '#a8987b', HORN = '#8a6a3c';

/** The stag, his head up and turned to us, about 170 wide and 260 high at `size` 1, his feet at (x, foot). */
function stag(pen: Pen, x: number, foot: number, size: number): void {
  pen.save();
  pen.translate(x, foot);
  pen.scale(size, size);
  const shape = (dye: string, draw: () => void): void => {
    pen.fillStyle = dye;
    pen.beginPath();
    draw();
    pen.fill();
  };
  const leg = (dye: string, points: readonly (readonly [number, number])[]): void => shape(dye, () => points.forEach(([px, py]) => pen.lineTo(px, py)));
  leg(SHADE, [[-50, -84], [-34, -80], [-37, -46], [-33, -4], [-42, -4], [-47, -46]]);
  leg(SHADE, [[30, -78], [44, -76], [42, -44], [47, -4], [38, -4], [33, -42]]);
  shape(COAT, () => {
    pen.moveTo(-72, -112);
    pen.bezierCurveTo(-70, -136, -36, -136, 0, -130);
    pen.bezierCurveTo(20, -128, 32, -140, 38, -164);
    pen.bezierCurveTo(40, -176, 46, -184, 54, -184);
    pen.bezierCurveTo(66, -176, 66, -150, 62, -128);
    pen.bezierCurveTo(60, -104, 56, -88, 40, -76);
    pen.bezierCurveTo(10, -66, -24, -70, -44, -74);
    pen.bezierCurveTo(-62, -80, -72, -94, -72, -112);
  });
  leg(COAT, [[-70, -108], [-46, -86], [-54, -50], [-49, 0], [-59, 0], [-66, -48], [-73, -78]]);
  leg(COAT, [[42, -88], [58, -96], [55, -46], [60, 0], [50, 0], [46, -44]]);
  for (const [hx, hy] of [[-54, 0], [55, 0], [-37, -4], [42.5, -4]]) shape('#3a2a1c', () => pen.rect(hx - 6, hy - 6, 12, 7));
  // (his ruff, his belly's shade, his scut)
  pen.strokeStyle = SHADE;
  pen.lineWidth = 2.4;
  for (let k = 0; k < 9; k++) {
    pen.beginPath();
    pen.moveTo(44 + (k % 3) * 7, -160 + k * 7);
    pen.lineTo(47 + (k % 3) * 7, -146 + k * 7);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(34, -80);
  pen.quadraticCurveTo(-6, -70, -42, -78);
  pen.stroke();
  shape(PALE, () => pen.ellipse(-73, -104, 5, 12, 0.3, 0, Math.PI * 2));
  // --- his head ---
  shape(COAT, () => {
    pen.moveTo(43, -204);
    pen.quadraticCurveTo(56, -213, 69, -204);
    pen.quadraticCurveTo(69, -186, 62, -168);
    pen.quadraticCurveTo(56, -162, 50, -168);
    pen.quadraticCurveTo(43, -186, 43, -204);
  });
  for (const side of [-1, 1]) {
    leaf(pen, 56 + side * 13, -202, 22, 6, side > 0 ? -0.35 : Math.PI + 0.35, COAT);
    disc(pen, 56 + side * 7.5, -192, 2.2, '#241a12');
    // (an antler: its beam, four tines)
    pen.strokeStyle = HORN;
    pen.lineCap = 'round';
    pen.lineWidth = 4.6;
    pen.beginPath();
    pen.moveTo(56 + side * 6, -207);
    pen.bezierCurveTo(56 + side * 16, -226, 56 + side * 46, -228, 56 + side * 40, -268);
    pen.stroke();
    pen.lineWidth = 3.2;
    for (const [ax, ay, bx, by] of [[11, -217, 14, -236], [26, -227, 26, -252], [39, -238, 56, -254], [42, -252, 30, -270]]) {
      pen.beginPath();
      pen.moveTo(56 + side * ax, ay);
      pen.quadraticCurveTo(56 + side * (ax + bx) * 0.52, (ay + by) / 2, 56 + side * bx, by);
      pen.stroke();
    }
  }
  disc(pen, 56, -168, 3.4, '#3a2a1c');
  // (a collar of gold with the Marshal's star: he's hers, and nobody hunts him)
  pen.strokeStyle = GOLD;
  pen.lineWidth = 5;
  pen.beginPath();
  pen.moveTo(39, -160);
  pen.quadraticCurveTo(52, -148, 64, -158);
  pen.stroke();
  star(pen, 53, -147, 8, 8, 0.45, GOLD);
  pen.restore();
}

export const STAG_SHEET: Sheet = {
  wide: 448, tall: 448, share: 1,
  paint: (pen) => {
    const rng = mulberry(71);
    bordered(pen, 448, 448, RED, '#2a3a52', (w, h) => {
      pen.fillStyle = '#8c5136';
      pen.fillRect(0, h * 0.28, w, h * 0.2);
      pen.fillStyle = '#bd8248';
      pen.fillRect(0, h * 0.38, w, h * 0.1);
      for (let k = 0; k < 30; k++) star(pen, rng() * w, rng() * h * 0.25, 1.6 + rng() * 2.6, 4, 0.3, k % 3 ? PALE : GOLD, rng());
      range(pen, w, h, h * 0.52, (x) => 30 + 20 * Math.abs(Math.sin(x * 0.02 + 0.4)), '#5a5a74', '#474860');
      castle(pen, w * 0.2, h * 0.47, h * 0.15);
      range(pen, w, h, h * 0.66, (x) => 26 + 12 * Math.sin(x * 0.018), '#38543c', '#2a4130');
      for (const [x, foot, high] of [[0.3, 0.68, 96], [0.72, 0.66, 88], [0.9, 0.7, 118], [0.06, 0.72, 126]]) woodland(pen, rng, x * w, foot * h, high);
      range(pen, w, h, h * 0.86, (x) => 40 + 7 * Math.sin(x * 0.023 + 2), '#2f4a2d', '#233a23');
      woodland(pen, rng, w * 0.05, h * 0.98, 176);
      woodland(pen, rng, w * 0.96, h * 0.97, 158);
      flowers(pen, rng, w, h * 0.8, h * 0.97, 46);
      stag(pen, w * 0.46, h * 0.92, 0.98);
    });
  },
};
