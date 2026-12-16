// Table surfaces finish at the catalogue's height. Leave the centre clear for the owner's tabletop.
import type { Node } from '../engine/api/index.ts';
import { Outline } from '../engine/api/shapes/index.ts';
import { bar, bead, cord, disk, flower, group, panel, rim, sides, soft, tau, turned, type Paint } from './joineryKit';
import { braidRail, carve, clover } from './joineryCarving';
import { drum } from './rooms';

// Run the grain along each plank and use a different part of the tile for its neighbour.
function board(g: Node, m: Paint, z: number, y: number, w: number, h: number, d: number) {
  const top = soft(g, m.oak, 0, y, z, w, h, d, .008);
  const uv = top.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * d * .58 + z, uv.getX(i) * w);
}

export function feast(g: Node, m: Paint) {
  for (let j = -2; j <= 2; j++) board(g, m, j * .19, .759, 1.887, .102, .188);
  soft(g, m.walnut, 0, .27, 0, 1.703, .138, .107, .008);
  soft(g, m.oak, 0, .269, .056, 1.225, .084, .015, .007);
  for (const s of sides) {
    soft(g, m.walnut, s * .994, .759, 0, .116, .102, .95, .011);
    for (let i = -1; i <= 1; i++) {
      panel(g, m.inlay, i * .61, .811, .412 * s, .587, .072).rotation.x = -tau / 4;
    }
    for (const t of sides) {
      const corner = group(g, .941 * s, .811, .365 * t);
      soft(corner, m.steel, 0, 0, 0, .187, .009, .173, .004);
      const stamp = group(corner, 0, .006, 0);
      stamp.rotation.x = -tau / 4;
      flower(stamp, 0, 0, 0, .061);
      for (const u of sides) for (const v of sides) bead(corner, m.brass, .068 * u, .005, .064 * v, .009);
    }
    const frame = group(g, .669 * s, 0, 0);
    frame.rotation.y = s * tau / 4;
    const end = new Outline().moveTo(-.38, .09).lineTo(-.177, .391).lineTo(-.35, .686)
      .lineTo(.35, .686).lineTo(.177, .391).lineTo(.38, .09);
    end.holes.push(clover(0, .484, .105));
    carve(frame, m.oak, end, .12);
    soft(frame, m.walnut, 0, .676, 0, .866, .077, .162, .016);
    soft(frame, m.walnut, 0, .086, 0, .828, .093, .174, .016);
    soft(frame, m.oak, 0, .274, .104, .038, .234, .051, .006).rotation.x = .07;
    for (const t of sides) {
      soft(frame, m.steel, .332 * t, .035, 0, .135, .069, .17, .011);
      const plate = group(g, .965 * s, .752, t * .383);
      soft(plate, m.steel, .07 * s, 0, 0, .043, .113, .191, .007);
      soft(plate, m.steel, 0, 0, .08 * t, .168, .116, .034, .007);
      for (let j = 0; j < 3; j++) bead(plate, m.brass, s * (.058 - .052 * j), 0, t * .099, .012);
      bar(g, m.walnut, .034, [s * .596, .347, t * .098], [s * .257, .723, t * .308]);
    }
  }
}

export function octagon(g: Node, m: Paint) {
  for (const [r, y, h] of [[.361, 0, .066], [.312, .066, .045], [.483, .613, .041],
    [.546, .654, .052], [.583, .707, .055]]) {
    drum(g, r, r, h, 0, y, 0, m.walnut, 8).rotation.y = tau / 16;
    drum(g, r + .002, r + .002, .009, 0, y + .007, 0, m.brass, 8).rotation.y = tau / 16;
  }
  turned(g, m.oak, 0, .103, 0, [[.257, 0], [.14, .106], [.173, .161], [.117, .21], [.1, .367],
    [.178, .429], [.162, .45], [.32, .526]]);
  for (const [h, r] of [[.212, .151], [.271, .172], [.525, .173]]) rim(g, h, r);
  for (let i = 0; i < 8; i++) {
    const facet = group(g, 0, 0, 0);
    facet.rotation.y = i * tau / 8;
    const veneer = group(facet, 0, .771, 0);
    veneer.rotation.x = -tau / 4;
    const wedge = new Outline().moveTo(0, 0).lineTo(.211, .516).lineTo(-.211, .516);
    carve(veneer, i % 2 ? m.walnut : m.oak, wedge, .014, 0, .002);
    flower(veneer, 0, .429, .009, .056);
    bar(veneer, m.brass, .003, [.083, .21, .008], [.201, .504, .008]);
    for (const s of sides) cord(veneer, m.brass, .004, [[0, .254, .008], [.079 * s, .379, .008],
      [.097 * s, .462, .008], [.071 * s, .45, .008], [.078 * s, .427, .008]]);
    bar(facet, m.brass, .012, [0, .266, .153], [0, .539, .14]);
    panel(facet, m.inlay, 0, .686, .506, .365, .039);
  }
  disk(g, m.silk, 0, .781, 0, .209).rotation.x = -tau / 4;
  rim(g, .778, .211, .005);
}

export function braid(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) {
      const leg = group(g, s * .518, 0, t * .258);
      soft(leg, m.walnut, 0, .214, 0, .122, .428, .122, .012);
      for (const y of [.037, .173, .38]) soft(leg, m.oak, 0, y, 0, .143, .048, .143, .009);
      bead(leg, m.brass, 0, .276, t * .066, .022);
    }
    panel(g, m.inlay, .561 * s, .491, 0, .562, .079).rotation.set(-tau / 4, 0, tau / 4);
    const rail = group(g, 0, 0, s * .258);
    rail.rotation.y = s < 0 ? Math.PI : 0;
    soft(rail, m.walnut, 0, .315, 0, .969, .179, .083, .012);
    braidRail(rail, m, .917, .315, .064, 4);
    soft(g, m.oak, s * .518, .317, 0, .083, .174, .426, .012);
    soft(g, m.walnut, s * .56, .451, 0, .109, .078, .7, .014);
  }
  for (let j = -1; j <= 1; j++) board(g, m, .232 * j, .45, 1.011, .08, .23);
}

export function fold(g: Node, m: Paint) {
  soft(g, m.oak, 0, .608, 0, .611, .058, .509, .015);
  soft(g, m.leather, 0, .634, 0, .531, .012, .43, .005);
  for (const s of sides) {
    for (const t of sides) {
      const z = s * (.188 + .028 * t);
      soft(g, m.walnut, 0, .298, z, .06, .71, .052, .01).rotation.z = t * .659;
      soft(g, m.brass, t * .219, .022, z, .078, .043, .054, .008);
      bead(g, m.gilt, t * .281, .636, .23 * s, .011);
    }
    soft(g, m.gilt, 0, .64, s * .196, .493, .002, .004, .001);
    soft(g, m.gilt, .245 * s, .64, 0, .004, .002, .392, .001);
    soft(g, m.oak, s * .159, .089, 0, .048, .047, .417, .008);
    flower(g, 0, .296, .25 * s, .047);
    for (const t of sides) {
      const stamp = group(g, s * .208, .641, t * .159);
      stamp.rotation.x = -tau / 4;
      flower(stamp, 0, 0, 0, .031, 6);
    }
  }
  bar(g, m.brass, .022, [0, .296, -.25], [0, .296, .25]);
}

export function lily(g: Node, m: Paint) {
  turned(g, m.bronze, 0, 0, 0, [[0, 0], [.187, 0], [.21, .032], [.178, .069], [.104, .08],
    [.043, .144], [.023, .435], [.057, .533], [.097, .606], [.248, .635]]);
  rim(g, .066, .181);
  for (let i = 0; i < 9; i++) {
    const leaf = group(g, 0, 0, 0);
    leaf.rotation.y = i * tau / 9;
    cord(leaf, m.brass, .011, [[0, .064, .135], [.039, .159, .023], [.068, .336, .051],
      [.049, .436, .125], [0, .59, .156]]);
    const petal = bead(leaf, m.jade, 0, .539, .129, .071);
    petal.scale.set(.61, 1.66, .27);
    petal.rotation.x = .694;
    bead(leaf, m.gilt, 0, .564, .084, .061).scale.set(.737, 1.43, .395);
    bead(leaf, m.jade, 0, .089, .125, .032).scale.z = 1.91;
  }
  drum(g, .275, .251, .032, 0, .631, 0, m.brass, 40);
  drum(g, .264, .264, .027, 0, .663, 0, m.jade, 40);
  rim(g, .684, .265, .007);
  disk(g, m.silk, 0, .691, 0, .239).rotation.x = -tau / 4;
}
