// Fitted upholstery. The face of a backrest is one skin, gathered at each button and
// pulled in along the two bias seams between buttons. A chair's cushion stays separate for sitting.
import { Node } from '../../../engine/api/index.ts';
import { plane } from '../../../engine/api/shapes/index.ts';
import { box, drum } from '../../../world/rooms';
import { bar, bead, cord, flower, group, hoop, leg, panel, part, sides, soft, tau, turned, type Paint } from './joineryKit';

export function tuft(g: Node, m: Paint, w: number, h: number, cols: number, rows: number, samples = 16) {
  const nx = cols * samples, ny = rows * samples;
  const fabric = plane(w, h, nx, ny);
  const p = fabric.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (i % (nx + 1)) / nx, v = Math.floor(i / (nx + 1)) / ny;
    const a = Math.abs(Math.sin(Math.PI * (u * cols + v * rows) / 2));
    const b = Math.abs(Math.sin(Math.PI * (u * cols - v * rows) / 2));
    const seam = Math.pow(a * b, .38);
    const edge = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 32);
    const pull = Math.exp(-5 * (a * a + b * b));
    const crease = .005 * pull * Math.sin(14 * (a - b));
    const depth = .006 + edge * (.027 * seam + .022 * (1 - pull) + crease);
    p.setXYZ(i, p.getX(i), p.getY(i), depth);
  }
  // Keep the repeat square and the same size across different widths of velvet.
  const uv = fabric.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / .63, uv.getY(i) * h / .63);
  fabric.computeVertexNormals();
  part(g, fabric, m.velvet, 0, 0, 0);
  for (let i = 1; i < cols; i++) for (let j = 1; j < rows; j++) {
    if ((i + j) % 2 === 0) {
      const x = (i / cols - .5) * w, y = (j / rows - .5) * h;
      bead(g, m.bronze, x, y, .024, .018);
      bead(g, m.gilt, x, y, .035, .011);
    }
  }
}

export function piping(g: Node, m: Paint, x: number, y: number, w: number, d: number) {
  const path: number[][] = [];
  for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    // Enter one corner along x and the next along z, in winding order.
    const side = [x + a * (w + .001), y, b * (d - .061)];
    const end = [x + a * (w - .061), y, b * (d + .001)];
    path.push(a === b ? side : end, [x + a * (w - .018), y, b * (d - .018)], a === b ? end : side);
  }
  // Straight runs keep the welt taut across the front and back.
  const points = path.flatMap((a, i) => {
    const b = path[(i + 1) % path.length];
    const count = Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2]) / .062);
    return Array.from({ length: count }, (_, t) => a.map((n, k) => n + (b[k] - n) * t / count));
  });
  cord(g, m.brass, .006, points, true);
}

export function bolster(g: Node, m: Paint, x: number, y: number, z: number, r: number, depth: number) {
  const pillow = group(g, x, y, z);
  drum(pillow, r, r, depth, 0, -depth / 2, 0, m.brocade, 28).rotation.x = tau / 4;
  for (const s of sides) {
    const face = depth * s / 2;
    bead(pillow, m.velvet, 0, 0, face, r).scale.z = .28;
    hoop(pillow, 0, 0, face, r, .006);
    flower(pillow, 0, 0, face + s * r * .28, .035);
  }
}

// Two bias-cut faces meet at the piping. The corners project beyond the stuffing,
// and short folds run inward from the seam. Rotate the entire cushion against the arm.
export function scatter(g: Node, m: Paint, side: number) {
  const cushion = group(g, side * .466, .712, .025);
  cushion.rotation.order = 'YXZ';
  cushion.rotation.set(-.38, -side * .42, side * .21);
  const outline = (u: number, v: number) => [
    u * (.162 + v * v * .033), v * (.163 + u * u * .034), 0,
  ];
  for (const s of sides) {
    const face = plane(2, 2, 28, 28);
    const p = face.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i), [x, y] = outline(u, v);
      const filling = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), .42);
      const gathers = Math.sin(22 * u + v) * v ** 6 + Math.sin(26 * v + 2 * u) * u ** 6;
      p.setXYZ(i, x, y, filling * (.093 + .018 * gathers));
    }
    face.computeVertexNormals();
    part(cushion, face, m.silk, 0, 0, 0).rotation.y = s > 0 ? 0 : Math.PI;
  }
  const edge: number[][] = [];
  for (const s of sides) {
    for (let i = 0; i < 12; i++) edge.push(outline(s * (1 - i / 6), s));
    for (let i = 0; i < 12; i++) edge.push(outline(-s, s * (1 - i / 6)));
    bar(cushion, m.brass, .004, [s * .194, .195, 0], [s * .202, .167, .016]);
    turned(cushion, m.gilt, s * .202, .115, .016, [[.019, 0], [.007, .033], [.013, .042], [0, .054]]);
  }
  cord(cushion, m.brass, .004, edge, true);
  return cushion;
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
    for (const t of sides) {
      cord(end, m.brass, .006, [[0, .36, .387], [t * .033, .49, .39], [0, .54, .39], [t * .036, .61, .39], [0, .72, .386]]);
    }
    flower(end, 0, .537, .392, .037);
    const side = group(end, .079 * s, .534, 0);
    side.rotation.y = s * tau / 4;
    panel(side, m.inlay, 0, 0, 0, .586, .123);
    for (const t of sides) bar(side, m.brass, .005, [-.293, .062 * t, 0], [.293, .062 * t, 0]);
    soft(end, m.velvet, 0, .764, 0, .189, .196, .805, .09);
    hoop(end, 0, .764, .395, .075, .007);
    flower(end, 0, .764, .406, .054);
    for (let i = 0; i < 13; i++) bead(end, m.brass, 0, .705, -.31 + .052 * i, .009).position.x = s * .081;
    soft(end, m.walnut, 0, (top + .34) / 2, -.323, .106, top - .24, .13, .036);
    soft(end, m.velvet, 0, (top + .67) / 2, -.223, .15, top - .58, .324, .071).rotation.x = -.133;
    const seam = group(end, 0, (top + .67) / 2, -.223);
    seam.rotation.x = -.133;
    const rise = (top - .58) / 2;
    cord(seam, m.brass, .007, [[0, -rise + .071, .163], [0, 0, .163], [0, rise - .073, .163],
      [0, rise - .021, .143], [0, rise, .091], [0, rise, -.089]]);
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
      bead(back, m.gilt, s * t * x, h / 2 + .069 - t * .07, -.012, .018).scale.set(1.5, .57, .5);
    }
  }
  flower(back, 0, h / 2 + .082, .015, .074, 12);
  for (const s of sides) {
    const rail = group(g, 0, .322, s * .402);
    rail.rotation.y = s > 0 ? 0 : Math.PI;
    const n = wide ? 5 : 2, span = (2 * half - .152) / n;
    for (let i = 0; i < n; i++) panel(rail, m.inlay, span * (i - (n - 1) / 2), 0, 0, span, .088);
    for (let i = 0; i <= n; i++) bead(rail, m.brass, span * (i - n / 2), 0, .005, .012);
    cord(back, m.brass, .005, [[0, h / 2, .013], [s * w * .4, h / 2, .013],
      [s * w * .49, h / 2 - .01, .013], [s * w * .5, h / 2 - .044, .013], [s * w * .5, -h / 2, .013]]);
    // The rear is visible when furnishing from the other side of the room.
    const rear = group(back, s * x / 2, 0, -.161);
    rear.rotation.y = Math.PI;
    panel(rear, m.brocade, 0, 0, 0, x - .095, h - .032);
  }
  if (wide) for (const s of sides) {
    const seat = group(g, .39 * s, .473, .046);
    soft(seat, m.velvet, 0, 0, 0, .775, .14, .69, .065);
    piping(seat, m, 0, 0, .387, .345);
    scatter(g, m, s);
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
  for (const s of sides) {
    const edge = group(g, 0, .291, s * .322);
    edge.rotation.y = s > 0 ? 0 : Math.PI;
    for (const t of sides) panel(edge, m.inlay, .186 * t, 0, 0, .372, .052);
    flower(edge, 0, 0, .004, .034);
  }
  for (const s of sides) for (const t of sides) {
    bead(g, m.gilt, s * .397, .257, t * .31, .025);
    for (let i = 0; i < 8; i++) {
      const tail = group(g, s * .397, .092, t * .31);
      tail.rotation.y = i * tau / 8;
      bar(tail, m.brass, .004, [0, 0, .038], [0, .094, .028]);
    }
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
  soft(g, m.peacock, 0, .521, .015, 1.424, .153, .602, .07);
  piping(group(g, 0, 0, .015), m, 0, .52, .71, .302);
  for (let i = -8; i <= 8; i++) {
    turned(g, m.oak, i * .081, .45, -.26, [[.021, 0], [.012, .17], [.025, .27], [.014, .36], [.02, .46]]);
  }
  soft(g, m.walnut, 0, .905, -.26, 1.5, .104, .092, .025);
  for (const s of sides) {
    cord(g, m.walnut, .035, [[s * .72, .67, .258], [s * .72, .725, 0], [s * .72, .9, -.258]]);
    bolster(g, m, s * .569, .704, .06, .109, .48);
  }
  for (let i = -2; i <= 2; i++) {
    panel(g, m.inlay, i * .274, .911, -.212, .274, .069);
    panel(g, m.inlay, i * .274, .412, .324, .274, .058);
  }
  for (const s of sides) {
    const scroll = group(g, s * .72, 0, 0);
    scroll.rotation.y = s * tau / 4;
    cord(scroll, m.brass, .009, [[-.225, .634, 0], [-.182, .68, 0], [0, .615, 0], [.161, .776, 0], [.084, .774, 0], [.097, .718, 0]]);
  }
}
