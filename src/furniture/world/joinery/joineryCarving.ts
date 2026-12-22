// Pierced oak, open tracery and relief work shared by the guild pieces.
import { type LitMaterial, type Node } from '../../../engine/api/index.ts';
import { extrude, Outline, Path } from '../../../engine/api/shapes/index.ts';
import { bead, cord, group, part, sides, tau, type Paint } from './joineryKit';

export function carve(g: Node, wood: LitMaterial, shape: Outline, depth: number, z = 0, bevel = .005) {
  const cut = extrude(shape, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
    curveSegments: 14 });
  // Cut across a narrow strip of the oak tile, avoiding repeated seams on one board.
  const uv = cut.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, .44 + uv.getX(i) * .22, uv.getY(i) * .78);
  return part(g, cut, wood, 0, 0, z - depth / 2);
}

// A chased border follows the cut itself, including the lobes of the pierced work.
export function outline(g: Node, mat: LitMaterial, path: Path, z: number, r = .005) {
  const points = path.getPoints(9);
  // Add straight runs as straight segments, so the spline cannot bulge around a sharp corner.
  const line: number[][] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / .04);
    for (let j = 0; j < n; j++) line.push([a.x + (b.x - a.x) * j / n, a.y + (b.y - a.y) * j / n, z]);
  }
  cord(g, mat, r, line, true);
}

export function clover(x: number, y: number, r: number) {
  const hole = new Path();
  for (let i = 0; i < 48; i++) {
    const a = i * tau / 48, d = r * (.85 + .15 * Math.cos(4 * a));
    const u = x + d * Math.cos(a), v = y + d * Math.sin(a);
    if (i) hole.lineTo(u, v);
    else hole.moveTo(u, v);
  }
  return hole;
}

export function lancetArch(x: number, y: number, half: number, h: number) {
  return new Outline().moveTo(x - half, y).lineTo(x - half, y + h * .52)
    .quadraticCurveTo(x - half, y + .8 * h, x, y + h)
    .quadraticCurveTo(x + half, y + .8 * h, x + half, y + .52 * h).lineTo(x + half, y);
}

// Two sinuous strands take alternate turns over one another at every crossing.
export function braidRail(g: Node, m: Paint, width: number, y: number, z: number, n: number) {
  for (const s of sides) {
    const points = Array.from({ length: 8 * n + 1 }, (_, i) => {
      const a = tau * i / 8;
      return [width * (i / (8 * n) - .5), y + .039 * s * Math.sin(a), z + .016 * s * Math.cos(a)];
    });
    cord(g, m.oak, .014, points);
  }
  for (let i = 0; i < n * 2; i++) bead(g, m.brass, width * ((i + .5) / (2 * n) - .5), y, z - .018, .012);
}

export function hartRelief(g: Node, m: Paint) {
  const body = new Outline().moveTo(-.21, .074).quadraticCurveTo(-.18, .025, -.095, .051)
    .quadraticCurveTo(.075, .06, .098, .015).lineTo(.16, .14).lineTo(.158, .194)
    .lineTo(.187, .157).lineTo(.249, .126).lineTo(.24, .102).lineTo(.181, .109)
    .quadraticCurveTo(.185, -.04, .102, -.058).quadraticCurveTo(.005, -.03, -.102, -.061)
    .quadraticCurveTo(-.214, -.052, -.19, .024);
  carve(g, m.oak, body, .022);
  outline(g, m.bronze, body, .016, .004);
  const shoulder = bead(g, m.oak, .112, .019, .011, .044);
  shoulder.scale.set(.87, 1.53, .52);
  shoulder.rotation.z = -.42;
  bead(g, m.ebony, .241, .113, .018, .009);
  cord(g, m.ivory, .004, [[.121, .028, .022], [.166, .081, .022], [.181, .108, .022]]);
  for (const x of [-.177, -.103, .062, .138]) {
    const hoof = bead(g, m.ebony, x + .006, -.197, .004, .012);
    hoof.scale.set(1.41, .65, 1);
  }
  for (const s of sides) {
    const bough = group(g, s * .224, -.193, 0);
    cord(bough, m.oak, .007, [[0, 0, 0], [s * .025, .081, 0], [s * .02, .177, 0]]);
    for (let i = 0; i < 4; i++) {
      const leaf = bead(bough, m.oak, s * (i % 2 ? .034 : .002), .044 + i * .035, .006, .012);
      leaf.scale.y = 2.15;
      leaf.rotation.z = i % 2 ? -.62 * s : .62 * s;
    }
  }
  for (let i = 0; i < 9; i++) bead(g, m.brass, -.142 + .021 * i, .022 - .006 * (i % 2), .018, .005);
  bead(g, m.ebony, .19, .137, .016, .008);
  for (const s of sides) {
    const dx = .021 * s;
    cord(g, m.oak, .011, [[.09 + dx, -.036, 0], [.091 + dx, -.119, 0], [.1 + dx * 1.8, -.195, 0]]);
    cord(g, m.oak, .013, [[-.126 + dx, -.013, 0], [-.169 + dx, -.102, 0], [-.14 + dx * 1.8, -.195, 0]]);
    const horn = [[.173, .154, .012], [.112, .211, .012], [.11 + s * .086, .238, .012],
      [.11 + s * .12, .273, .012]];
    cord(g, m.brass, .006, horn);
    for (let k = 1; k <= 2; k++) {
      const [x, y] = horn[k];
      cord(g, m.brass, .004, [[x, y, .012], [x + s * .014, y + .031, .012], [x, y + .054, .012]]);
    }
  }
}
