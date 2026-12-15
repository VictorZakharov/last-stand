// Fitted upholstery. The face of a backrest is one skin, gathered at each button and
// pulled in along the two bias seams between buttons. A chair's cushion stays separate for sitting.
import { Node } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { box, drum } from './rooms';
import { bead, cord, flower, group, hoop, leg, panel, part, sides, soft, tau, turned, type Paint } from './joineryKit';

function tuft(g: Node, m: Paint, w: number, h: number, cols: number, rows: number) {
  const nx = cols * 12, ny = rows * 12;
  const fabric = plane(w, h, nx, ny);
  const p = fabric.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (i % (nx + 1)) / nx, v = Math.floor(i / (nx + 1)) / ny;
    const a = Math.abs(Math.sin(Math.PI * (u * cols + v * rows) / 2));
    const b = Math.abs(Math.sin(Math.PI * (u * cols - v * rows) / 2));
    const seam = Math.pow(a * b, .38);
    const edge = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 32);
    const depth = .004 + edge * (.024 * seam + .021 * (1 - Math.exp(-7 * (a * a + b * b))));
    p.setXYZ(i, p.getX(i), p.getY(i), depth);
  }
  fabric.computeVertexNormals();
  part(g, fabric, m.velvet, 0, 0, 0);
  for (let i = 1; i < cols; i++) for (let j = 1; j < rows; j++) {
    if ((i + j) % 2 === 0) bead(g, m.brass, (i / cols - .5) * w, (j / rows - .5) * h, .021, .013);
  }
}

function piping(g: Node, m: Paint, x: number, y: number, w: number, d: number) {
  const path: number[][] = [];
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    path.push([x + a * (w + .001), y, b * (d - .054)], [x + a * (w - .017), y, b * (d - .017)],
      [x + a * (w - .054), y, b * (d + .001)]);
  }
  // Straight runs keep the welt taut across the front and back.
  const points = path.flatMap((a, i) => {
    const b = path[(i + 1) % path.length];
    return [a, a.map((n, k) => (n + b[k]) / 2)];
  });
  cord(g, m.brass, .006, points, true);
}

function bolster(g: Node, m: Paint, x: number, y: number, z: number, r: number, depth: number) {
  const pillow = group(g, x, y, z);
  drum(pillow, r, r, depth, 0, -depth / 2, 0, m.brocade, 28).rotation.x = tau / 4;
  for (const s of sides) {
    const face = depth * s / 2;
    bead(pillow, m.velvet, 0, 0, face, r).scale.z = .28;
    hoop(pillow, 0, 0, face, r, .006);
    flower(pillow, 0, 0, face + s * r * .28, .035);
  }
}

function salon(g: Node, m: Paint, wide: boolean) {
  const half = wide ? .955 : .429, x = half - .094, w = 2 * (half - .13);
  const top = wide ? 1.07 : 1.365, h = top - .54;
  for (const s of sides) for (const t of sides) leg(g, s * (half - .105), t * .3, .3);
  soft(g, m.walnut, 0, .336, 0, 2 * half - .034, .15, .798, .037);
  box(g, 2 * half - .07, .013, .801, 0, .367, 0, m.brass);
  for (const s of sides) {
    const end = group(g, s * x, 0, 0);
    soft(end, m.velvet, 0, .566, 0, .155, .415, .734, .067);
    soft(end, m.walnut, 0, .523, .354, .113, .36, .062, .024);
    cord(end, m.gilt, .008, [[0, .35, .387], [-s * .034, .49, .39], [s * .032, .61, .39], [0, .72, .386]]);
    soft(end, m.velvet, 0, .764, 0, .189, .196, .805, .09);
    hoop(end, 0, .764, .395, .075, .007);
    flower(end, 0, .764, .406, .054);
    for (let i = 0; i < 13; i++) bead(end, m.brass, 0, .705, -.31 + .052 * i, .009).position.x = s * .081;
    soft(end, m.walnut, 0, (top + .34) / 2, -.323, .106, top - .24, .13, .036);
    soft(end, m.velvet, 0, (top + .67) / 2, -.223, .15, top - .58, .324, .071).rotation.x = -.133;
    cord(end, m.brass, .012, [[0, .82, -.045], [0, top - .08, -.093], [0, top + .042, -.21], [0, top + .046, -.34]]);
    bead(end, m.gilt, 0, top + .078, -.326, .032);
  }
  const back = group(g, 0, .54 + h / 2, -.208);
  back.rotation.x = -.082;
  soft(back, m.walnut, 0, 0, -.105, 2 * x, h + .114, .105, .043);
  soft(back, m.velvet, 0, 0, -.055, w + .071, h + .062, .118, .056);
  tuft(back, m, w, h, wide ? 16 : 6, wide ? 4 : 6);
  // The arched crest is carved in two halves meeting at a gilt rosette.
  for (const s of sides) {
    const crest = [[0, .104], [.2, .09], [.54, .038], [.82, .024], [1, .064]]
      .map(([u, v]) => [s * u * x, h / 2 + v, -.041]);
    cord(back, m.walnut, .042, crest);
    cord(back, m.brass, .008, crest.map(([a, b, c]) => [a, b, c + .042]));
    for (let j = 0; j < 5; j++) {
      const t = (j + 1) / 14;
      bead(back, m.gilt, s * t * x, h / 2 + .069 - t * .14, .006, .018).scale.set(1.5, .57, .5);
    }
  }
  flower(back, 0, h / 2 + .082, .015, .074, 12);
  const n = wide ? 32 : 14;
  for (let i = 0; i <= n; i++) bead(g, m.brass, (i / n - .5) * (2 * half - .12), .322, .4, .009);
  if (wide) for (const s of sides) {
    const seat = group(g, .39 * s, .473, .046);
    soft(seat, m.velvet, 0, 0, 0, .775, .14, .69, .065);
    piping(seat, m, 0, 0, .387, .345);
    bolster(g, m, s * .665, .659, .085, .115, .51);
  } else piping(group(g, 0, .473, .046), m, 0, 0, .313, .342);
}

export function wing(g: Node, m: Paint) { salon(g, m, false); }
export function sofa(g: Node, m: Paint) { salon(g, m, true); }

export function footstool(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) leg(g, s * .338, t * .221, .173);
  soft(g, m.walnut, 0, .179, 0, .842, .086, .605, .026);
  soft(g, m.velvet, 0, .294, 0, .875, .185, .64, .067);
  const face = group(g, 0, .382, 0);
  face.rotation.x = -tau / 4;
  tuft(face, m, .776, .54, 6, 4);
  piping(g, m, 0, .261, .437, .32);
  piping(g, m, 0, .32, .437, .32);
  for (let i = -6; i <= 6; i++) flower(g, .059 * i, .29, .321, .024, 6);
  for (const s of sides) for (const t of sides) {
    bead(g, m.gilt, s * .397, .257, t * .31, .025);
    turned(g, m.bronze, s * .397, .091, t * .31, [[.038, 0], [.029, .091], [.012, .12], [.022, .143], [.01, .166]]);
  }
}

export function bench(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) {
    leg(g, s * .72, t * .258, .43);
    const y = t > 0 ? .69 : .93;
    drum(g, .034, .043, y - .4, s * .72, .4, t * .258, m.oak);
    bead(g, m.brass, s * .72, y, t * .258, .049);
  }
  soft(g, m.walnut, 0, .409, 0, 1.57, .097, .646, .025);
  soft(g, m.teal, 0, .521, .015, 1.424, .153, .602, .07);
  piping(group(g, 0, 0, .015), m, 0, .52, .71, .302);
  for (let i = -8; i <= 8; i++) {
    turned(g, m.oak, i * .081, .45, -.26, [[.021, 0], [.012, .17], [.025, .27], [.014, .36], [.02, .46]]);
  }
  soft(g, m.walnut, 0, .905, -.26, 1.5, .104, .092, .025);
  for (const s of sides) {
    cord(g, m.walnut, .035, [[s * .72, .67, .258], [s * .72, .725, 0], [s * .72, .9, -.258]]);
    bolster(g, m, s * .569, .704, .06, .109, .48);
  }
  panel(g, m.brocade, 0, .924, -.21, 1.39, .072);
}
