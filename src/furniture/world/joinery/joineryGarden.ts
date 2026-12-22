// Curved foliage grown from the stems, relief on both faces of the room divider,
// and a silvered finish on the looking glasses.
import { type LitMaterial, type Node } from '../../../engine/api/index.ts';
import { dove } from './joineryDove';
import { plane } from '../../../engine/api/shapes/index.ts';
import { box, drum, keepApart } from '../../../world/rooms';
import {
  bar, bead, cord, disk, drawer, flower, group, hoop, leg, panel, part, rim, sides, soft,
  tau, turned, vase, type Paint,
} from './joineryKit';

export function leaf(g: Node, mat: LitMaterial, x: number, y: number, z: number, length: number, width: number, yaw: number, pitch: number) {
  const surface = plane(width, length, 2, 5);
  const p = surface.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / length + .5;
    p.setXYZ(i, p.getX(i) * Math.sin(t * Math.PI), length * t, length * .45 * t * t + Math.abs(p.getX(i)) * .37 * Math.sin(t * Math.PI));
  }
  surface.computeVertexNormals();
  const blade = part(g, surface, mat, x, y, z);
  blade.rotation.order = 'YXZ';
  blade.rotation.y = yaw;
  blade.rotation.x = pitch;
  const reverse = surface.clone();
  const v = reverse.attributes.position;
  for (let i = 0; i < v.count; i++) v.setXYZ(i, -v.getX(i), v.getY(i), v.getZ(i));
  reverse.computeVertexNormals();
  const back = part(g, reverse, mat, x, y, z);
  back.quaternion.copy(blade.quaternion);
}

export function citrus(g: Node, m: Paint) {
  turned(g, m.terra, 0, 0, 0, [[.192, 0], [.186, .056], [.251, .082], [.313, .401], [.34, .417], [.34, .473], [.293, .473], [.285, .35]]);
  for (const [y, r] of [[.062, .213], [.112, .26], [.368, .31], [.412, .333], [.466, .34]]) rim(g, y, r);
  drum(g, .293, .284, .027, 0, .394, 0, m.walnut);
  for (let i = 0; i < 14; i++) {
    const plaque = group(g, 0, 0, 0);
    plaque.rotation.y = i * tau / 14;
    const petal = group(plaque, 0, .249, .286);
    petal.rotation.x = .19;
    flower(petal, 0, 0, .005, .057, 7);
  }
  cord(g, m.walnut, .044, [[0, .409, 0], [.046, .652, 0], [-.054, .887, .02], [.033, 1.132, 0], [0, 1.432, 0]]);
  for (let j = 0; j < 15; j++) {
    const stem = group(g, 0, 0, 0);
    stem.rotation.y = j * 2.4;
    const r = .38 - .013 * j, y = 1.03 + j * .039;
    cord(stem, m.oak, .016, [[0, y - .327, 0], [.045, y - .16, r * .37], [0, y - .106, r * .79], [0, y, r]]);
    for (let i = 0; i < 10; i++) {
      // (down the twig, whatever its length)
      leaf(stem, i % 4 ? m.leaf : m.sage, 0, y - .0118 * i, r * (1 - .0233 * i) + .004 * Math.sin(Math.PI * i / 9), .132 + .024 * (i % 3), .087,
        i * 2.4, .26 + .323 * (i % 6));
    }
    bead(stem, m.oak, 0, y, r, .018);
    const orange = group(stem, 0, y - .079, r + .027);
    orange.scale.setScalar(.79 + .098 * (j % 4));
    bead(orange, m.fruit, 0, 0, 0, .066).scale.y = 1.04;
    cord(stem, m.leaf, .004, [[0, y - .01, r], [.035, y - .004, r + .036], [.067, y, r + .057]]);
    for (let k = 0; k < 5; k++) {
      const a = tau * k / 5;
      const petal = bead(stem, m.linen, .067 + .015 * Math.cos(a), y + .015 * Math.sin(a), r + .058, .012);
      petal.scale.set(1.28, .7, .48);
      petal.rotation.z = a;
    }
    bead(stem, m.gilt, .067, y, r + .061, .009);
    bead(stem, m.leaf, 0, y - .018, r + .027, .014);
  }
}

export function fern(g: Node, m: Paint) {
  turned(g, m.marble, 0, 0, 0, [[.24, 0], [.24, .042], [.188, .081], [.187, .115], [.127, .142], [.086, .224],
  [.071, .519], [.134, .591], [.182, .615], [.183, .646], [0, .646]]);
  for (let i = 0; i < 12; i++) {
    const flute = group(g, 0, 0, 0);
    flute.rotation.y = i * tau / 12;
    bar(flute, m.brass, .006, [0, .19, .101], [0, .54, .089]);
  }
  for (const [y, r] of [[.048, .24], [.142, .127], [.607, .168]]) rim(g, y, r);
  const bowl = group(g, 0, .644, 0);
  turned(bowl, m.jade, 0, 0, 0, [[.127, 0], [.15, .065], [.216, .091], [.258, .226], [.243, .301], [.202, .301], [.196, .23]]);
  drum(bowl, .2, .196, .036, 0, .21, 0, m.walnut);
  rim(bowl, .28, .253);
  rim(bowl, .115, .225);
  for (let i = 0; i < 24; i++) {
    const fluting = group(bowl, 0, 0, 0);
    fluting.rotation.y = tau * i / 24;
    const rib = bead(fluting, i % 2 ? m.teal : m.jade, 0, .198, .247, .03);
    rib.scale.set(.95, 2.95, .51);
    rib.rotation.x = .25;
  }
  for (const s of sides) {
    const ear = hoop(bowl, .257 * s, .196, 0, .093, .014);
    ear.scale.x = .79;
    flower(bowl, .261 * s, .136, .018, .042);
  }
  for (let j = 0; j < 14; j++) {
    const frond = group(g, 0, .889, 0);
    frond.rotation.y = 2.4 * j;
    const r = .445 - .021 * j;
    const at = (t: number) => [0, .34 * Math.sin(2.94 * t) + (.029 * j - .16) * t, r * t];
    cord(frond, m.leaf, .005, [at(0), at(.25), at(.5), at(.75), at(1)]);
    for (let k = 2; k < 10; k++) for (const s of sides) {
      const [, y, z] = at(k / 10);
      leaf(frond, j % 3 ? m.leaf : m.sage, 0, y, z, .152 - .009 * k, .046, s * .974, .61 + k * .124);
    }
  }
}

export function aviary(g: Node, m: Paint) {
  turned(g, m.jade, 0, 0, 0, [[.281, 0], [.293, .071], [.181, .129], [.083, .193], [.04, .422], [.099, .531], [.291, .598], [.352, .658], [.349, .745]]);
  for (const [y, r] of [[.036, .294], [.163, .119], [.491, .078], [.631, .334], [.68, .35], [.744, .35], [.84, .334], [1.33, .335], [1.41, .307]]) rim(g, y, r);
  for (let i = 0; i < 18; i++) {
    const rail = group(g, 0, 0, 0);
    rail.rotation.y = (i + .5) * tau / 18;
    // The two front rails terminate at an arched opening, framing the perch.
    const front = i === 0 || i === 17;
    cord(rail, m.brass, .006, [[0, front ? 1.319 : .739, .331], [0, 1.386, .316], [0, 1.487, .254], [0, 1.587, .042]]);
    if (front) bar(rail, m.brass, .006, [0, .739, .331], [0, .837, .331]);
    if (i % 2 === 0) flower(rail, 0, .701, .352, .041, 7);
  }
  for (const s of sides) {
    cord(g, m.brass, .009, [[s * .166, .84, .287], [s * .166, 1.193, .287], [s * .132, 1.27, .303],
      [s * .057, 1.319, .326], [0, 1.331, .331]]);
    bead(g, m.jade, .166 * s, 1.193, .287, .017);
  }
  drum(g, .121, .162, .073, 0, 1.541, 0, m.bronze);
  hoop(g, 0, 1.683, 0, .084, .012);
  const swing = group(g, 0, 1.53, 0);
  const perch = group(swing, 0, -.521, 0);
  for (const s of sides) {
    cord(perch, m.gilt, .006, [[s * .239, 0, 0], [s * .232, .304, 0], [s * .156, .419, 0], [0, .536, 0]]);
    bead(perch, m.jade, .241 * s, 0, 0, .023);
  }
  bar(perch, m.oak, .016, [-.246, 0, 0], [.246, 0, 0]);
  const flap = dove(perch, m);
  keepApart(swing, true);
  disk(g, m.oak, 0, .741, 0, .341).rotation.x = -tau / 4;
  const cup = group(g, -.163, .742, -.086);
  turned(cup, m.porcelain, 0, 0, 0, [[.048, 0], [.047, .022], [.087, .079], [.077, .08], [.051, .031]]);
  rim(cup, .079, .084, .005);
  drum(cup, .072, .047, .042, 0, .024, 0, m.oak);
  for (let k = 0; k < 17; k++) {
    const r = .061 * Math.sqrt(k / 17);
    bead(cup, k % 2 ? m.ivory : m.linen, r * Math.cos(k * 2.4), .079 - .012 * k / 17, r * Math.sin(k * 2.4), .008);
  }
  const vine = Array.from({ length: 23 }, (_, i) => [.357 * Math.cos(i * .179), .741 + .031 * i, .357 * Math.sin(i * .179)]);
  cord(g, m.leaf, .006, vine);
  vine.forEach(([x, y, z], i) => {
    leaf(g, i % 2 ? m.sage : m.leaf, x, y, z, .088, .054, i * .179, .683);
    if (i % 3 === 1) flower(g, x, y, z + .02, .039, 6);
  });
  const animate = (t: number) => {
    const effort = flap(t);
    swing.rotation.x = .009 * Math.sin(t * 2.6) + .04 * effort * Math.sin(t * 5.3);
  };
  animate(.58);
  return animate;
}

export function screen(g: Node, m: Paint) {
  for (let i = -1; i <= 1; i++) {
    const frame = group(g, i * .52, 0, i === 0 ? -.124 : .02);
    frame.rotation.y = -i * .561;
    for (const s of sides) {
      box(frame, .041, 1.78, .067, s * .252, 0, 0, m.walnut);
      box(frame, .009, 1.563, .077, s * .226, .158, 0, m.brass);
      bead(frame, m.brass, s * .252, 1.794, 0, .026);
      for (const y of [.108, 1.64]) box(frame, .487, .09, .068, 0, y, 0, m.walnut);
    }
    box(frame, .454, 1.477, .041, 0, .177, 0, m.teal);
    for (const s of sides) {
      const face = panel(frame, m.landscape, 0, .918, s * .022, .441, 1.429);
      const uv = face.geometry.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) + 1 + i * s) / 3, uv.getY(k));
      if (s < 0) face.rotation.y = Math.PI;
      for (const x of [-.177, 0, .177]) flower(frame, x, 1.686, s * .037, .035);
    }
  }
}

function lookingGlass(g: Node, m: Paint, size: number) {
  const f = group(g, 0, 0, 0);
  f.scale.set(size * .671, size, size);
  disk(f, m.glass, 0, 0, .012, .492);
  bead(f, m.walnut, 0, 0, -.024, .522).scale.z = .047;
  hoop(f, 0, 0, 0, .529, .044);
  hoop(f, 0, 0, .02, .476, .013);
  for (let i = 0; i < 32; i++) bead(f, m.gilt, .53 * Math.cos(tau * i / 32), .53 * Math.sin(tau * i / 32), .04, .013);
  for (const s of sides) {
    cord(f, m.brass, .017, [[0, .557, .03], [s * .195, .574, .03], [s * .314, .475, .035],
      [s * .228, .45, .045], [s * .24, .503, .047]]);
    for (let j = 0; j < 6; j++) {
      const a = (j + 1) * .14;
      const petal = bead(f, m.bronze, s * .577 * Math.sin(a), -.577 * Math.cos(a), .022, .025);
      petal.rotation.z = -s * (.87 + a);
      petal.scale.y = 2.29;
    }
  }
  flower(f, 0, .549, .04, .094, 12);
  bead(f, m.jade, 0, .553, .068, .041);
  flower(f, 0, -.536, .042, .063);
  disk(f, m.silk, 0, 0, -.053, .443).rotation.y = Math.PI;
}

export function mirror(g: Node, m: Paint) {
  for (const s of sides) {
    soft(g, m.walnut, s * .399, .054, 0, .129, .108, .589, .023);
    const p = group(g, s * .399, .107, 0);
    turned(p, m.walnut, 0, 0, 0, [[.061, 0], [.064, .085], [.032, .165], [.046, .245], [.022, .98], [.043, 1.06], [.035, 1.11]]);
    for (const y of [.083, .217, 1.047]) rim(p, y, .054);
    bead(p, m.gilt, 0, 1.144, 0, .046);
    bar(g, m.brass, .026, [s * .336, 1.063, 0], [s * .456, 1.063, 0]);
  }
  cord(g, m.oak, .036, [[-.41, .287, 0], [0, .191, 0], [.41, .287, 0]]);
  const glass = group(g, 0, 1.063, 0);
  glass.rotation.x = -.123;
  lookingGlass(glass, m, .95);
}

export function vanity(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) leg(g, s * .564, t * .228, .625);
    drawer(g, s * .329, .691, .256, .59, .145);
    const mirror = group(g, s * .444, 1.177, -.176);
    mirror.rotation.y = -s * .46;
    lookingGlass(mirror, m, .459);
    drum(g, .02, .04, .206, s * .444, .827, -.176, m.brass);
  }
  lookingGlass(group(g, 0, 1.266, -.23), m, .711);
  soft(g, m.walnut, 0, .695, 0, 1.293, .17, .509, .025);
  soft(g, m.marble, 0, .809, 0, 1.349, .072, .618, .026);
  for (let i = 0; i < 3; i++) {
    const jar = vase(g, [m.glass, m.jade, m.berry][i], -.494 + .133 * i, .847, .072, .124 + .051 * (i % 2));
    bead(jar, m.gilt, 0, 1.1, 0, .144);
  }
  soft(g, m.blue, .337, .903, .087, .299, .122, .169, .022);
  soft(g, m.brass, .337, .949, .087, .305, .012, .172, .004);
  flower(g, .337, .921, .176, .034);
  disk(g, m.silk, .337, .966, .087, .071).rotation.x = -tau / 4;
  for (let i = 0; i < 33; i++) {
    const a = tau * i / 33;
    bead(g, m.linen, -.023 + .154 * Math.cos(a), .858, .148 + .071 * Math.sin(a), .012);
  }
  bead(g, m.jade, -.024, .86, .24, .025).scale.set(.83, .46, 1.37);
}
