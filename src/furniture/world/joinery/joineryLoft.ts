// Odo's smaller commissions. Beds share the loft bed footprint, with the
// pillows at +X. The patterned warp also runs over the edge of each quilt.
import { LitMaterial, type Node } from '../../../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { CATALOGUE } from '../../data/joinery';
import { drum } from '../../../world/rooms';
import { bar, bead, cord, disk, drawer, flower, group, hoop, leg, panel, rim, sides, soft, tau, turned, type Paint } from './joineryKit';

const dyes = [
  ['#801f36', '#33182d', '#e7b060', '#f0d6a1', '#51918b'],
  ['#1e6258', '#162f37', '#d39f60', '#eadab0', '#a6ba70'],
  ['#132e54', '#11192f', '#cca15d', '#f1deb7', '#61a4b2'],
];
const rolls = new Map<number, LitMaterial>();
function woven(style: number) {
  if (rolls.has(style)) return rolls.get(style)!;
  // (drawn in 1024 by 640's units at half that: 5 mm a texel over a rug seen from the room's camera)
  const cloth = canvasOf(512, 320), c = ctx2d(cloth);
  c.scale(.5, .5);
  const [field, shade, gold, cream, accent] = dyes[style];
  c.translate(512, 320);
  c.fillStyle = field;
  c.fillRect(-512, -320, 1024, 640);
  function star(x: number, y: number, r: number, n: number, pigment: string, inner = .58) {
    c.fillStyle = pigment;
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = Math.PI * i / n, d = i % 2 ? r * inner : r;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath();
    c.fill();
  }
  function bloom(x: number, y: number, r: number) {
    c.save();
    c.translate(x, y);
    for (let i = 0; i < 8; i++) {
      c.rotate(tau / 8);
      c.fillStyle = i % 2 ? cream : accent;
      c.beginPath();
      c.ellipse(0, -.63 * r, r * .18, r * .38, 0, 0, tau);
      c.fill();
    }
    star(0, 0, r * .5, 8, shade);
    star(0, 0, r * .34, 8, gold);
    c.restore();
  }
  for (let i = -6; i <= 6; i++) for (let j = -3; j <= 3; j++) {
    const x = i * 78, y = 80 * j + (i % 2 ? 40 : 0);
    if (style === 2) star(x, y, 15, 4, gold, .2);
    else bloom(x, y, 12);
    for (const sign of sides) {
      c.strokeStyle = gold;
      c.lineWidth = 1.7;
      c.beginPath(); c.moveTo(x, y - 39);
      c.bezierCurveTo(x + sign * 46, y - 32, x + sign * 46, y + 32, x, y + 39);
      c.stroke();
      c.fillStyle = accent;
      c.beginPath(); c.ellipse(x + sign * 30, y - 15, 4, 10, -sign * .7, 0, tau); c.fill();
    }
  }
  for (const x of [-294, 0, 294]) {
    const r = style === 1 ? 151 : x ? 97 : 213;
    const n = style === 1 ? 4 : style === 2 ? 16 : 8;
    star(x, 0, r, n, cream, .73);
    star(x, 0, r * .96, n, gold, .73);
    star(x, 0, r * .91, n, shade, .73);
    for (let i = 0; i < n; i++) {
      const a = i * tau / n;
      bloom(x + r * .65 * Math.cos(a), r * .65 * Math.sin(a), r * .114);
    }
    star(x, 0, r * .58, 8, gold);
    star(x, 0, r * .49, 8, field);
    bloom(x, 0, r * .31);
  }
  for (const [inset, width, colour] of [[38, 72, shade], [9, 5, gold], [16, 2, cream],
    [62, 3, cream], [69, 6, gold], [79, 3, shade]] as const) {
    c.lineWidth = width; c.strokeStyle = colour;
    c.strokeRect(-512 + inset, -320 + inset, 1024 - 2 * inset, 640 - 2 * inset);
  }
  for (let side = 0; side < 4; side++) {
    c.save(); c.rotate(side * tau / 4);
    const half = side % 2 ? 7 : 12;
    for (let i = -half; i <= half; i++) {
      const x = i * 38, y = side % 2 ? 472 : 280;
      if (i % 2) bloom(x, y, 18);
      else { star(x, y, 18, 4, gold); star(x, y, 9, 4, field); }
    }
    c.restore();
  }
  const pixels = c.getImageData(0, 0, 1024, 640);
  let seed = 1427;
  for (let j = 0; j < pixels.data.length; j += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223;
    const k = .88 + (seed >>> 24) / 1200 + (j % 12 === 0 ? .07 : 0);
    for (let a = j; a < j + 3; a++) pixels.data[a] *= k;
  }
  c.putImageData(pixels, 0, 0);
  const m = new LitMaterial({ map: textureFromCanvas(cloth, true), roughness: .98 });
  rolls.set(style, m);
  return m;
}

function carpet(style: number) {
  return (g: Node, m: Paint) => {
    const { w, d } = CATALOGUE[(['garnetWeave', 'reedWeave', 'nightWeave'] as const)[style]];
    const width = w - .106;
    soft(g, m.leather, 0, .007, 0, width, .01, d, .004);
    panel(g, woven(style), 0, .013, 0, width, d).rotation.x = -tau / 4;
    const knots = Math.round(d / .018);
    for (const s of sides) {
      for (let i = 0; i < knots; i++) {
        const z = d * ((i + .5) / knots - .5);
        bar(g, m.linen, .0052, [s * width / 2, .007, z], [s * (w / 2 - (i % 3) * .003), .0055, z + .005 * Math.sin(i)]);
        if (i % 2) bead(g, m.linen, s * (width / 2 + .009), .007, z, .007);
      }
    }
  };
}

function bed(style: number) {
  return (g: Node, m: Paint) => {
    const frame = [m.walnut, m.oak, m.ebony][style], trim = style === 2 ? m.polish : m.brass;
    const fabric = [m.velvet, m.teal, m.blue][style];
    for (const s of sides) {
      for (const t of sides) {
        const x = s * 1.01, z = t * .465, h = s > 0 ? (style === 1 ? .97 : 1.10) : .63;
        const post = turned(g, frame, x, 0, z, [[.046, 0], [.052, .04], [.036, .101], [.049, .19],
          [.04, .23], [.047, .42], [.036, .54], [.036, h - .09], [.051, h - .05], [.03, h]]);
        post.castShadow = true;
        for (const at of [.055, .21, .399, h - .063]) drum(g, .05, .05, .017, x, at, z, trim, 24);
        bead(g, trim, x, h, z, .047);
        bead(g, frame, x, h + .043, z, .021);
      }
      soft(g, frame, 0, .321, s * .458, 2.01, .204, .075, .014);
      for (const y of [.247, .392]) soft(g, trim, 0, y, s * .497, 1.92, .009, .006, .003);
      for (let i = -3; i <= 3; i++) {
        panel(g, m.inlay, i * .27, .32, s * .498, .205, .086).rotation.y = s > 0 ? 0 : Math.PI;
        bead(g, trim, i * .27 + .125, .32, s * .5, .009);
      }
    }
    // Work facing the pillows, in the headboard's own frame.
    const head = group(g, 1.01, 0, 0);
    head.rotation.y = -tau / 4;
    soft(head, frame, 0, .486, 0, .942, .425, .061, .016);
    if (!style) {
      soft(head, frame, 0, .838, 0, .902, .46, .069, .03);
      soft(head, fabric, 0, .853, .042, .815, .358, .097, .044);
      for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) {
        const x = i * .149 + (j ? .04 : -.03), y = .856 + j * .10;
        for (const t of sides) bar(head, m.leather, .0025, [x - .064, y + t * .05, .09], [x + .064, y - t * .05, .09]);
        bead(head, trim, x, y, .09, .014);
      }
      cord(head, frame, .032, [[-.45, 1.033, 0], [-.25, 1.09, 0], [0, 1.19, 0], [.25, 1.09, 0], [.45, 1.033, 0]]);
      flower(head, 0, 1.114, .033, .081);
    } else if (style === 1) {
      for (let i = -5; i <= 5; i++) {
        turned(head, frame, i * .072, .679, 0, [[.019, 0], [.026, .048], [.014, .072], [.011, .145], [.024, .186], [.018, .24]]);
      }
      soft(head, frame, 0, .93, 0, .936, .104, .083, .022);
      panel(head, m.inlay, 0, .93, .044, .867, .082);
    } else {
      for (const h of [.93, 1.008]) cord(head, trim, .015, [[-.445, h, 0], [-.26, h + .12, 0],
        [0, h + .18, 0], [.26, h + .12, 0], [.445, h, 0]]);
      for (let i = -3; i <= 3; i++) {
        const x = .117 * i, y = 1.09 - .124 * (i / 3) ** 2;
        bar(head, frame, .012, [x, .688, 0], [x, y, 0]);
        hoop(head, x, .844, .012, .059, .008);
        bead(head, m.gilt, x, y + .042, 0, .017);
      }
      bar(head, m.gilt, .01, [0, .957, 0], [0, .957, .026]);
      disk(head, m.gilt, 0, .957, .026, .098);
      disk(head, m.blue, .03, .976, .028, .083);
      flower(head, .053, .967, .031, .038, 6);
    }
    soft(g, frame, -1.01, .402, 0, .068, .31, .92, .023);
    soft(g, trim, -1.01, .565, 0, .084, .018, .914, .007);
    bedding(g, m, style);
  };
}

export function bedding(g: Node, m: Paint, style: number, dark = false) {
  const fabric = [m.velvet, m.teal, m.blue][style], trim = style === 2 ? m.polish : m.brass;
  const cotton = m.linen.clone();
  cotton.color.setHex(dark ? 0x342e3b : 0xcbb897);
  soft(g, cotton, 0, .477, 0, 1.943, .206, .948, .077);
  soft(g, fabric, -.212, .573, 0, 1.52, .124, 1.012, .056);
  if (!dark) panel(g, woven(style), -.212, .636, 0, 1.423, .907).rotation.x = -tau / 4;
  soft(g, cotton, .492, .644, 0, .162, .058, .97, .028);
  for (const s of sides) {
    bar(g, m.gilt, .006, [-.92, .607, .503 * s], [.48, .607, .503 * s]);
    const pillow = group(g, .729, .678, s * .217);
    pillow.rotation.z = .31;
    pillow.rotation.x = -.052 * s;
    soft(pillow, cotton, 0, 0, 0, .398, .159, .421, .078);
    cord(pillow, trim, .004, [[-.174, 0, -.19], [.166, 0, -.19], [.184, 0, .183], [-.164, 0, .192]], true);
    for (const t of sides) bar(pillow, fabric, .005, [.082 + t * .013, .078, -.153], [.082 + t * .013, .078, .153]);
  }
  // Folded throw with bound edges, overhanging both sides.
  soft(g, fabric, -.664, .651, 0, .317, .056, .999, .026);
  panel(g, style === 1 ? m.plaid : m.brocade, -.664, .68, 0, .277, .937).rotation.x = -tau / 4;
  for (const s of sides) {
    soft(g, fabric, -.664, .527, s * .501, .317, .247, .029, .013);
    for (let i = -6; i <= 6; i++) {
      const x = -.664 + i * .023;
      bar(g, m.linen, .005, [x, .411, s * .506], [x + .004, .355 + Math.cos(i) * .007, s * .511]);
    }
  }
}

function posyTable(g: Node, m: Paint) {
  turned(g, m.walnut, 0, 0, 0, [[0, 0], [.195, .015], [.2, .049], [.14, .064], [.079, .11],
    [.061, .142], [.074, .174], [.03, .29], [.051, .39], [.077, .438], [.061, .473], [.183, .552]]);
  for (const [r, y] of [[.188, .056], [.072, .148], [.073, .45], [.16, .529]]) rim(g, y, r);
  drum(g, .245, .222, .065, 0, .543, 0, m.oak, 48);
  disk(g, m.brocade, 0, .61, 0, .224).rotation.x = -tau / 4;
  rim(g, .606, .23, .005);
  for (let i = 0; i < 32; i++) bead(g, m.brass, .233 * Math.cos(i * tau / 32), .57, .233 * Math.sin(i * tau / 32), .008);
}

function pearlTable(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) leg(g, s * .199, t * .145, .425);
  soft(g, m.walnut, 0, .46, -.02, .497, .224, .338, .014);
  soft(g, m.oak, 0, .122, 0, .46, .031, .335, .012);
  drawer(g, 0, .457, .144, .459, .178);
  soft(g, m.brass, 0, .569, 0, .538, .018, .409, .007);
  soft(g, m.marble, 0, .598, 0, .557, .044, .435, .013);
  for (const s of sides) flower(g, s * .185, .455, .18, .038);
}

function starTable(g: Node, m: Paint) {
  for (const y of [.084, .551]) drum(g, .249, .235, .038, 0, y - .019, 0, m.ebony, 8);
  for (let i = 0; i < 8; i++) {
    const arc = group(g, 0, 0, 0);
    arc.rotation.y = tau * i / 8;
    bar(arc, m.brass, .012, [0, .026, .224], [0, .599, .224]);
    bead(arc, m.bronze, 0, .033, .224, .032);
    for (const s of sides) cord(arc, m.gilt, .006, [[0, .098, .224], [s * .071, .237, .19], [0, .317, .224],
      [s * .071, .418, .19], [0, .541, .224]]);
    flower(arc, 0, .324, .229, .042, 6);
  }
  drum(g, .259, .242, .07, 0, .568, 0, m.walnut, 8);
  disk(g, m.compass, 0, .64, 0, .218).rotation.x = -tau / 4;
  rim(g, .637, .22, .005);
}

export const loftPieces = {
  briarBed: bed(0), willowBed: bed(1), moonBed: bed(2),
  garnetWeave: carpet(0), reedWeave: carpet(1), nightWeave: carpet(2),
  posyTable, pearlTable, starTable,
};
