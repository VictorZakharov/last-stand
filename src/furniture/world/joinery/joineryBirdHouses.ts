// Three commissions share a turned pedestal and an open viewing arch. Roof, metalwork,
// foliage and the perch itself follow the tenant. The clock belongs to the placed piece.
import { type LitMaterial, type Node } from '../../../engine/api/index.ts';
import { Outline } from '../../../engine/api/shapes/index.ts';
import { drum, keepApart } from '../../../world/rooms';
import { bar, bead, cord, disk, flower, group, hoop, rim, sides, tau, turned, type Paint } from './joineryKit';
import { carve } from './joineryCarving';
import { leaf } from './joineryGarden';
import { barnOwl, blueTit, macaw } from './joineryBirds';

const tenants = { macaw, blueTit, barnOwl };

function blossom(g: Node, m: Paint, x: number, y: number, z: number, petal: LitMaterial) {
  const bloom = group(g, x, y, z);
  for (let j = 0; j < 5; j++) {
    const spray = group(bloom, 0, 0, 0);
    spray.rotation.z = j * tau / 5;
    bead(spray, petal, 0, .017, 0, .013).scale.set(1, 1.49, .54);
  }
  bead(bloom, m.gilt, 0, 0, .008, .009);
}

function home(id: keyof typeof tenants) {
  return (g: Node, m: Paint) => {
    const moon = id === 'barnOwl', small = id === 'blueTit';
    const enamel = moon ? m.blue : small ? m.porcelain : m.jade;
    const frame = moon ? m.polish.clone() : small ? m.brass : m.bronze;
    if (moon) {
      frame.roughness = .72;
      frame.envMapIntensity = .45;
    }
    const r = small ? .263 : moon ? .351 : .361;
    const top = small ? 1.265 : 1.507, apex = top + (moon ? .32 : small ? .18 : .235);
    const height = small ? .982 : 1.087;
    const bars = small ? 16 : 18;
    turned(g, enamel, 0, 0, 0, [[0, 0], [r * .83, 0], [r * .87, .052], [r * .78, .083],
      [.13, .141], [.071, .189], [.08, .236], [.045, .285], [.04, .435], [.08, .504],
      [.076, .541], [r * .72, .602], [r + .013, .656], [r + .012, .744], [r - .018, .739], [0, .739]]);
    for (const [y, width] of [[.02, r * .85], [.075, r * .811], [.183, .079], [.238, .081], [.489, .073],
      [.539, .078], [.653, r + .012], [.675, r + .013], [.744, r + .013], [.82, r], [top, r]]) {
      rim(g, y, width, .008).material = frame;
    }
    disk(g, m.oak, 0, .741, 0, r - .014).rotation.x = -tau / 4;
    const arch = 1.5 * tau / bars;
    for (let i = 0; i < bars; i++) {
      const rib = group(g, 0, 0, 0);
      const a = (i + .5) * tau / bars;
      rib.rotation.y = a;
      const front = i === 0 || i === bars - 1;
      bar(rib, frame, .005, [0, .74, r], [0, front ? .82 : top, r]);
      const path = moon ? [[0, top, r], [0, top + .117, r * .85], [0, apex - .08, r * .29], [0, apex, .026]]
        : small ? [[0, top, r], [0, top + .094, r * .84], [0, apex - .024, r * .43], [0, apex, .016]]
        : [[0, top, r], [0, top + .093, r * .92], [0, apex - .016, r * .59], [0, apex, .018]];
      cord(rib, frame, .006, path);
      if (i % 2) {
        cord(rib, m.gilt, .005, [[0, .065, r * .85], [.04, .135, .151], [0, .192, .082]]);
        bar(rib, m.brass, .004, [0, .236, .075], [0, .474, .055]);
        bead(rib, m.gilt, 0, .82, r, .011);
      }
      if (moon) {
        flower(rib, 0, .708, r + .016, .027, 4);
        if (!front) {
          bead(rib, m.brass, 0, top - .05, r, .012);
          // Each arch runs to the next rib. Leave the full width of the open door clear.
          if (i === bars - 2) continue;
          const point = group(rib, 0, top - .105, r);
          cord(point, m.brass, .005, [[0, 0, 0], [.024, .068, -.002], [.061, .104, -.006],
            [.098, .065, -.016], [.12, 0, -.021]]);
        }
      } else if (small) {
        blossom(rib, m, 0, .709, r + .015, i % 2 ? m.velvet : m.linen);
        if (i % 2) leaf(rib, m.sage, 0, top, r, Math.min(.125, r / 2), .052, Math.PI, .22);
      } else {
        flower(rib, 0, .707, r + .015, .032, 7);
        if (i % 2) leaf(rib, m.leaf, 0, top + .08, r * .93, .213, .087, Math.PI, .54);
      }
    }
    for (const s of sides) {
      const points = [[s * Math.sin(arch) * r, .821, r * Math.cos(arch)],
        [s * Math.sin(arch) * r, top - .117, r * Math.cos(arch)], [s * .39 * r, top - .051, r * .92],
        [s * .19 * r, top - .017, r * .98], [0, top, r]];
      cord(g, m.gilt, .009, points);
      if (moon) continue;
      const vine = Array.from({ length: 18 }, (_, j) => {
        const a = arch + .178 + Math.cos(j * .57) * .086;
        return [s * (r + .011) * Math.sin(a), .746 + j * (top - .762) / 17, (r + .011) * Math.cos(a)];
      });
      cord(g, m.leaf, .006, vine);
      vine.forEach(([x, y, z], j) => {
        const base = group(g, x, y, z);
        base.rotation.z = s * (j % 2 ? -1.09 : -.08);
        leaf(base, j % 3 ? m.leaf : m.sage, 0, 0, 0, small ? .058 : .093, small ? .038 : .052, .27 * s, .13);
        if (j % 5 === 2) blossom(g, m, x, y, z + .019, small ? m.pearl : m.terra);
      });
    }
    if (moon) {
      const crescent = new Outline().moveTo(.023, .064).bezierCurveTo(-.092, .054, -.071, -.091, .05, -.034)
        .bezierCurveTo(-.026, -.043, -.039, .035, .023, .064);
      const crest = group(g, 0, apex + .066, 0);
      carve(crest, m.gilt, crescent, .016, 0, .003);
      flower(crest, .028, .019, .011, .032, 4);
      bead(crest, m.jewel, .026, .019, .016, .007);
    } else {
      hoop(g, 0, apex + .096, 0, .066, .011);
    }
    turned(g, frame, 0, apex - .034, 0, [[0, 0], [.085, 0], [.079, .021], [.046, .047], [.026, .066], [.02, .076]]);
    rim(g, apex - .029, .083, .006);
    const swing = group(g, 0, apex - .026, 0);
    const perch = group(swing, 0, height - apex + .026, 0);
    const length = .766 * r;
    for (const s of sides) {
      const x = s * length, rise = apex - height - .026;
      cord(perch, m.brass, .005, [[x, 0, 0], [x, rise * .58, 0], [.68 * x, rise * .823, 0], [0, rise, 0]]);
      bead(perch, frame, x, 0, 0, .024);
      bead(perch, enamel, x, .047, 0, .016);
    }
    if (small) {
      cord(perch, m.oak, .012, [[-length, 0, 0], [0, 0, 0], [length, 0, 0]]);
      cord(perch, m.walnut, .007, [[.112, 0, 0], [.148, .02, -.022], [.167, .068, -.033]]);
      blossom(perch, m, .166, .06, -.028, m.velvet);
    } else bar(perch, m.walnut, moon ? .019 : .018, [-length, 0, 0], [length, 0, 0]);
    const dish = group(g, -.57 * r, .742, -.25 * r);
    turned(dish, enamel, 0, 0, 0, [[.041, 0], [.044, .023], [.077, .061], [.065, .062], [.045, .034], [0, .032]]);
    rim(dish, .061, .074, .005);
    drum(dish, .061, .043, .017, 0, .034, 0, moon ? m.glass : m.oak);
    if (!moon) for (let k = 0; k < 19; k++) {
      const a = k * 2.4, d = .051 * Math.sqrt(k / 19);
      bead(dish, k % 2 ? m.ivory : m.linen, d * Math.cos(a), .058 - .006 * k / 19, d * Math.sin(a), .008);
    }
    const pose = tenants[id](perch, m);
    keepApart(swing, true);
    const animate = (age: number) => {
      const effort = pose(age);
      swing.rotation.x = .006 * Math.sin(age * 2.68) + .049 * effort * Math.sin(age * 5.3);
    };
    animate(0);
    return animate;
  };
}

export const birdHouses = { macaw: home('macaw'), blueTit: home('blueTit'), barnOwl: home('barnOwl') };
