// The kitchen, conservatory and reading corner.
import { LitMaterial, type Node } from '../engine/api/index.ts';
import { box, drum } from './rooms';
import {
  bar, bead, cord, drawer, flower, group, leg, panel, plinth, rim, sides, soft, tau, turned, vase, type Paint,
} from './joineryKit';
import { bolster, piping } from './joinerySalon';

function counter(g: Node, m: Paint, w: number, d: number) {
  for (const s of sides) {
    for (const t of sides) leg(g, (w / 2 - .096) * s, (d / 2 - .087) * t, .661);
    drawer(g, s * (w - .106) / 4, .631, d / 2 - .067, (w - .142) / 2, .178);
  }
  soft(g, m.walnut, 0, .636, 0, w - .094, .19, d - .148, .013);
  soft(g, m.oak, 0, .748, 0, w, .073, d, .018);
  soft(g, m.oak, 0, .224, 0, w - .154, .036, d - .165, .014);
}

export function kettle(g: Node, m: Paint) {
  counter(g, m, 1.22, .637);
  const pot = group(g, -.268, .785, 0);
  turned(pot, m.bronze, 0, 0, 0, [[.181, 0], [.191, .065], [.24, .139], [.249, .263], [.23, .318],
    [.156, .386], [.129, .41], [.14, .438], [.067, .486], [.031, .522]]);
  for (const [y, r] of [[.061, .195], [.262, .248], [.326, .227], [.434, .143]]) rim(pot, y, r);
  for (let j = 0; j < 20; j++) {
    const at = group(pot, 0, 0, 0);
    at.rotation.y = tau * j / 20;
    bead(at, m.brass, 0, .289, .24, .012);
  }
  cord(g, m.bronze, .027, [[-.268, 1.301, 0], [-.228, 1.423, 0], [.144, 1.411, 0], [.439, 1.311, 0]]);
  const coil = Array.from({ length: 65 }, (_, k) => [.32 + .119 * Math.cos(tau * k / 16), 1.31 - k * .0041, .119 * Math.sin(tau * k / 16)]);
  cord(g, m.brass, .013, [...coil, [.32, 1.044, 0], [.32, 1.01, 0]]);
  for (const s of sides) bar(g, m.walnut, .014, [.32 + s * .14, .785, 0], [.32 + s * .14, 1.306, 0]);
  vase(g, m.jade, .32, .785, 0, .213);
  for (let j = -2; j <= 2; j++) vase(g, j % 2 ? m.blue : m.terra, j * .189, .243, 0, .243);
}

export function oven(g: Node, m: Paint) {
  counter(g, m, 1.56, .781);
  panel(g, m.plaid, -.329, .787, 0, .559, .773).rotation.x = -tau / 4;
  panel(g, m.plaid, -.329, .656, .393, .559, .264);
  const crust = new LitMaterial({ color: 0xbf6c2a, roughness: .83 });
  for (let i = 0; i < 3; i++) {
    const bread = group(g, -.493 + i * .184, .866, .021);
    bread.rotation.y = -.116 + i * .088;
    bead(bread, crust, 0, 0, 0, .096).scale.set(1, .89, 2.76);
    for (let k = -2; k <= 2; k++) {
      const mark = bead(bread, m.linen, 0, .081 - k * k * .005, .074 * k, .013);
      mark.scale.set(4.7, .5, 1);
      mark.rotation.y = -.48;
    }
  }
  for (let i = 0; i < 10; i++) {
    const knot = bead(g, crust, .152 + .046 * i, .833, .167 + .033 * (i % 2), .057);
    knot.scale.set(.96, .98, 1.57);
    knot.rotation.y = i % 2 ? -.59 : .59;
  }
  const flour = group(g, .426, .785, -.15);
  turned(flour, m.linen, 0, 0, 0, [[.098, 0], [.137, .076], [.132, .219], [.067, .311], [.099, .38]]);
  rim(flour, .307, .073, .012);
  drum(flour, .097, .094, .01, 0, .366, 0, m.pearl);
  flower(flour, 0, .141, .136, .057);
  bar(g, m.oak, .057, [.093, .842, -.168], [.093, .842, .047]);
  bar(g, m.walnut, .023, [.093, .842, -.21], [.093, .842, .133]);
  for (let i = -2; i <= 2; i++) {
    const bowl = group(g, .223 * i, .244, 0);
    drum(bowl, .1, .064, .123, 0, 0, 0, m.porcelain);
    rim(bowl, .119, .101, .005);
    bead(bowl, i % 2 ? m.berry : m.fruit, 0, .127, 0, .075);
  }
}

export function pantry(g: Node, m: Paint) {
  counter(g, m, 1.294, .583);
  for (const s of sides) {
    soft(g, m.walnut, .571 * s, 1.207, -.163, .062, .863, .104, .019);
    bead(g, m.brass, .571 * s, 1.668, -.163, .042);
    bar(g, m.oak, .022, [s * .571, 1.338, -.163], [s * .571, 1.574, .109]);
  }
  soft(g, m.walnut, 0, 1.586, -.045, 1.288, .082, .414, .018);
  panel(g, m.inlay, 0, 1.585, .164, 1.22, .062);
  bar(g, m.brass, .012, [-.595, 1.514, .033], [.595, 1.514, .033]);
  for (let j = -2; j <= 2; j++) {
    const bunch = group(g, .213 * j, 1.514, .033);
    bar(bunch, m.linen, .007, [0, 0, 0], [0, -.112, 0]);
    for (let i = 0; i < 9; i++) {
      const sprig = group(bunch, 0, -.094, 0);
      sprig.rotation.y = i * 2.4;
      sprig.rotation.x = -.052 * i;
      bar(sprig, m.leaf, .004, [0, 0, 0], [0, -.181, 0]);
      for (let t = 1; t <= 3; t++) {
        const leaf = bead(sprig, i % 3 ? m.leaf : m.sage, 0, -.037 * t, .019, .018);
        leaf.scale.set(.82, 2.39, .49);
        leaf.rotation.x = -.51;
      }
      if (j % 2) bead(sprig, m.berry, 0, -.177, 0, .018).scale.y = 1.78;
    }
    rim(bunch, -.111, .028, .008);
    const jar = group(g, .218 * j, .785, 0);
    drum(jar, .086, .097, .206, 0, 0, 0, j % 2 ? m.berry : m.terra, 20);
    drum(jar, .094, .103, .055, 0, .194, 0, m.plaid, 20);
    panel(jar, m.letter, 0, .107, .095, .09, .082);
    rim(jar, .214, .1, .006);
    vase(g, m.porcelain, j * .202, .243, 0, .263);
  }
}

export function rose(g: Node, m: Paint) {
  plinth(g, 1.313, .548);
  soft(g, m.marble, 0, .234, 0, 1.265, .296, .486, .032);
  soft(g, m.walnut, 0, .383, 0, 1.17, .022, .39, .011);
  for (let i = -2; i <= 2; i++) panel(g, m.inlay, .226 * i, .229, .245, .226, .168);
  for (let i = -4; i <= 4; i++) bar(g, m.oak, .016, [.132 * i, .381, 0], [.132 * i, 1.867 - i * i * .018, 0]);
  for (let i = 0; i < 7; i++) bar(g, m.walnut, .014, [-.537, .513 + .174 * i, 0], [.537, .513 + .174 * i, 0]);
  cord(g, m.brass, .026, [[-.537, .39, 0], [-.537, 1.538, 0], [-.351, 1.783, 0], [0, 1.879, 0], [.351, 1.783, 0], [.537, 1.538, 0], [.537, .39, 0]]);
  for (const s of sides) {
    const vine = Array.from({ length: 23 }, (_, i) => [s * (.477 + .069 * Math.sin(i * 1.12)) * Math.min(1, (22 - i) / 6),
      .389 + 1.452 * Math.sin(i * tau / 88), .067 + .033 * Math.sin(i * .74)]);
    cord(g, m.leaf, .012, vine);
    vine.forEach(([x, y, z], i) => {
      for (const t of sides) {
        const leaf = bead(g, i % 3 ? m.leaf : m.sage, x + t * .049, y, z, .034);
        leaf.scale.set(2.31, .94, .45);
        leaf.rotation.z = .687 * t;
      }
      if ((i + (s > 0 ? 1 : 0)) % 3) return;
      const bud = group(g, x, y, z + .034);
      bud.rotation.y = .486 * Math.cos(i * 1.53);
      for (let j = 0; j < 13; j++) {
        const petal = group(bud, 0, 0, .003 * j);
        petal.rotation.z = 2.4 * j;
        bead(petal, j % 4 === 0 ? m.velvet : m.berry, 0, .049 - .0035 * j, 0, .025).scale.set(1.54, 1.13, .63);
      }
      bead(bud, m.brass, 0, 0, .049, .013);
    });
  }
}

export function lantern(g: Node, m: Paint) {
  const light = new LitMaterial({ color: 0xffdfa2, emissive: 0xff9629, emissiveIntensity: 2.1 });
  const base = group(g, 0, 0, 0);
  turned(base, m.slate, 0, 0, 0, [[.307, 0], [.316, .069], [.213, .127], [.115, .188], [.074, .519], [.201, .612], [.294, .668]]);
  for (const [y, r] of [[.073, .312], [.193, .115], [.593, .189], [.68, .302]]) rim(base, y, r);
  drum(g, .319, .322, .061, 0, .666, 0, m.bronze, 8);
  drum(g, .312, .318, .071, 0, 1.249, 0, m.bronze, 8);
  drum(g, .271, .271, .526, 0, .724, 0, m.pane, 8);
  for (let j = 0; j < 8; j++) {
    const side = group(g, 0, 0, 0);
    side.rotation.y = tau * j / 8;
    bar(side, m.brass, .014, [0, .718, .283], [0, 1.268, .283]);
    cord(side, m.gilt, .008, [[0, .749, .283], [.064, .84, .254], [0, .974, .283], [-.064, 1.127, .254], [0, 1.26, .283]]);
    cord(side, m.brass, .011, [[0, 1.306, .396], [0, 1.421, .15], [0, 1.563, .041]]);
    bead(side, m.gilt, 0, 1.309, .395, .021);
  }
  turned(g, m.bronze, 0, 1.289, 0, [[.397, 0], [.397, .023], [.145, .137], [.044, .261], [0, .276]]);
  rim(g, 1.306, .391);
  bead(g, m.brass, 0, 1.582, 0, .053);
  bead(g, light, 0, 1.673, 0, .042);
  for (let j = 0; j < 29; j++) {
    const r = .214 * Math.sqrt((j * 13 % 29) / 29);
    bead(g, light, r * Math.cos(j * 2.4), .762 + j * .016, r * Math.sin(j * 2.4), .008 + .004 * (j % 3));
  }
}

export function chaise(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) leg(g, s * .741, t * .309, .311);
  soft(g, m.walnut, 0, .332, 0, 1.764, .107, .757, .038);
  soft(g, m.peacock, 0, .471, 0, 1.749, .188, .73, .091);
  piping(g, m, 0, .474, .875, .367);
  for (const s of sides) {
    const rail = group(g, 0, 0, s * .333);
    cord(rail, m.walnut, .042, [[-.619, .315, 0], [-.824, .485, 0], [-.892, .802, 0], [-.826, .952, 0], [-.745, .901, 0]]);
    cord(rail, m.brass, .008, [[-.628, .306, .041 * s], [-.824, .485, .041 * s], [-.892, .802, .041 * s], [-.826, .952, .041 * s]]);
    for (let i = -2; i <= 2; i++) panel(rail, m.inlay, i * .326, .329, s * .047, .326, .064).rotation.y = s > 0 ? 0 : Math.PI;
  }
  soft(g, m.peacock, -.778, .727, 0, .197, .553, .654, .092).rotation.z = .331;
  bolster(g, m, -.537, .691, 0, .131, .627);
  for (let i = 0; i < 10; i++) {
    const x = -.732 + i * .147;
    bar(g, m.brass, .011, [x, .52, -.318], [x, .874 - .032 * i, -.318]);
  }
  cord(g, m.walnut, .037, [[-.83, .947, -.318], [-.536, .863, -.318], [-.184, .756, -.318], [.313, .627, -.318], [.688, .593, -.318]]);
}
