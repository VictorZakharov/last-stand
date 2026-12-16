// The kitchen, conservatory and reading corner.
import { DoubleSide, LitMaterial, type Node } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { leaf } from './joineryGarden';
import { bread } from './bakery';
import { drum, keepApart } from './rooms';
import {
  bar, bead, cord, disk, drawer, flower, group, hoop, leg, panel, part, plinth, rim, sides, soft, tau, turned, vase, type Paint,
} from './joineryKit';
import { bolster, piping, scatter } from './joinerySalon';

function counter(g: Node, m: Paint, w: number, d: number) {
  for (const s of sides) {
    for (const t of sides) leg(g, (w / 2 - .096) * s, (d / 2 - .087) * t, .661);
    const bracket = group(g, s * (w / 2 - .096), .533, d / 2 - .089);
    cord(bracket, m.oak, .016, [[0, -.169, 0], [-s * .062, -.078, 0], [-s * .19, .007, 0]]);
    hoop(bracket, -s * .073, -.034, 0, .046, .008);
    soft(g, m.brass, s * (w / 2 - .041), .748, d / 2 - .033, .086, .069, .072, .012);
    drawer(g, s * (w - .106) / 4, .631, d / 2 - .067, (w - .142) / 2, .178);
  }
  soft(g, m.walnut, 0, .636, 0, w - .094, .19, d - .148, .013);
  soft(g, m.oak, 0, .748, 0, w, .073, d, .018);
  soft(g, m.oak, 0, .224, 0, w - .154, .036, d - .165, .014);
}

export function kettle(g: Node, m: Paint, live = false) {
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
  drum(pot, .248, .241, .084, 0, .151, 0, m.enamel, 40);
  for (const y of [.15, .235]) rim(pot, y, .246, .006);
  const dial = group(pot, 0, .205, .246);
  bar(dial, m.bronze, .092, [0, 0, -.026], [0, 0, .025]);
  disk(dial, m.clock, 0, 0, .027, .085);
  hoop(dial, 0, 0, .029, .084, .008);
  const needle = group(dial, 0, 0, .034);
  bar(needle, m.berry, .004, [0, 0, 0], [.034, .048, 0]);
  bead(dial, m.brass, 0, 0, .032, .011);
  for (const s of sides) {
    cord(pot, m.brass, .013, [[s * .211, .318, 0], [s * .281, .327, 0], [s * .284, .232, 0], [s * .237, .191, 0]]);
    rim(group(g, .32 + s * .14, .788, 0), 0, .033, .011);
  }
  const tap = group(g, .008, 1.016, .146);
  cord(tap, m.bronze, .018, [[-.118, 0, 0], [0, 0, 0], [0, -.044, .063]]);
  drum(tap, .022, .021, .023, 0, -.058, .063, m.gilt);
  drum(tap, .012, .016, .065, 0, 0, 0, m.brass);
  const valve = group(tap, 0, .063, 0);
  rim(valve, 0, .077, .008);
  for (const s of sides) bar(valve, m.gilt, .006, [-.053, 0, s * .053], [.053, 0, -s * .053]);
  bead(valve, m.brass, 0, 0, 0, .017);
  const handle = group(valve, 0, .064, .077);
  turned(handle, m.walnut, 0, 0, 0, [[.014, -.066], [.019, -.046], [.014, 0], [.019, .044], [.014, .059]]);
  for (const s of sides) rim(handle, s * .05, .017, .004);
  bead(handle, m.gilt, 0, .059, 0, .014);
  const vent = group(pot, -.122, .406, .047);
  drum(vent, .022, .026, .065, 0, 0, 0, m.brass);
  const cap = group(vent, 0, .065, 0);
  turned(cap, m.bronze, 0, 0, 0, [[.033, 0], [.03, .013], [.01, .026]]);
  bead(cap, m.gilt, 0, .03, 0, .012);
  const vessel = group(g, .008, .785, .209);
  turned(vessel, m.polish, 0, 0, 0, [[.047, 0], [.037, .015], [.052, .087], [.044, .088], [.031, .02], [0, .02]]);
  rim(vessel, .085, .049, .004);
  hoop(vessel, .059, .049, 0, .027, .005);
  if (live) {
    const tea = new LitMaterial({ color: 0xe79530, roughness: .19, emissive: 0xb15a15, emissiveIntensity: .24 });
    // The room freezes mesh transforms when batching the cabinet. Animate the parent
    // joints, with the jet and the liquid surface centred on their local origins.
    const stream = group(g, .008, .958, .209);
    const cup = group(vessel, 0, .02, 0);
    drum(stream, .005, .007, 1, 0, -.5, 0, tea).castShadow = false;
    drum(cup, .041, .041, .004, 0, -.002, 0, tea, 24).castShadow = false;
    stream.visible = cup.visible = false;
    for (const [name, node] of Object.entries({ handle, needle, valve, cap, stream, cup, vessel })) {
      node.name = 'still ' + name;
      keepApart(node, true);
    }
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
  const basket = group(g, -.327, .794, .015);
  for (let row = 0; row < 6; row++) {
    const r = .265 + .01 * row;
    cord(basket, row % 2 ? m.ivory : crust, .011, Array.from({ length: 48 }, (_, j) => {
      const a = tau * j / 48, radius = r + .006 * Math.cos(12 * a + row * Math.PI);
      return [radius * Math.sin(a), row * .018, radius * Math.cos(a)];
    }), true);
  }
  for (let j = 0; j < 24; j++) {
    const post = group(basket, 0, 0, 0);
    post.rotation.y = j * tau / 24;
    bar(post, m.oak, .01, [0, 0, .265], [0, .096, .317]);
  }
  bread(g, m);
  soft(g, m.walnut, .363, .802, .193, .637, .033, .297, .015);
  panel(g, m.inlay, .363, .82, .193, .611, .254).rotation.x = -tau / 4;
  const flour = group(g, .426, .785, -.15);
  turned(flour, m.linen, 0, 0, 0, [[.098, 0], [.137, .076], [.132, .219], [.067, .311], [.099, .38]]);
  rim(flour, .307, .073, .012);
  drum(flour, .097, .094, .01, 0, .366, 0, m.pearl);
  panel(flour, m.letter, 0, .146, .14, .127, .151);
  for (const s of sides) {
    cord(flour, m.terra, .005, [[0, .309, .08], [.064 * s, .338, .093], [.053 * s, .307, .09], [0, .309, .08], [.042 * s, .223, .144]]);
  }
  for (let j = -1; j <= 1; j++) {
    const stalk = group(g, .63 + .017 * j, .787, -.104);
    stalk.rotation.z = j * .213;
    bar(stalk, m.ivory, .004, [0, 0, 0], [0, .328, 0]);
    for (let k = 0; k < 10; k++) {
      const s = k % 2 ? 1 : -1;
      bead(stalk, m.linen, s * .009, .199 + k * .014, 0, .01).scale.y = 1.75;
      bar(stalk, m.ivory, .0017, [s * .009, .199 + k * .014, 0], [s * .022, .251 + k * .014, 0]);
    }
  }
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
  soft(g, m.walnut, 0, 1.603, -.045, 1.288, .138, .414, .018);
  panel(g, m.inlay, 0, 1.585, .164, 1.22, .062);
  bar(g, m.brass, .012, [-.595, 1.514, .033], [.595, 1.514, .033]);
  const lavender = new LitMaterial({ color: 0x9972ce, roughness: .84 });
  for (let j = -2; j <= 2; j++) {
    const bunch = group(g, .213 * j, 1.514, .033);
    hoop(bunch, 0, -.016, 0, .026, .005).rotation.y = tau / 4;
    bunch.rotation.z = .083 * Math.sin(j * 2);
    bar(bunch, m.linen, .007, [0, 0, 0], [0, -.112, 0]);
    for (let i = 0; i < 9; i++) {
      const sprig = group(bunch, 0, -.094, 0);
      sprig.rotation.y = i * 2.4;
      sprig.rotation.x = -.052 * i;
      bar(sprig, m.leaf, .004, [0, 0, 0], [0, -.181, 0]);
      for (let t = 0; t < 4; t++) {
        leaf(sprig, (t + i) % 3 ? m.leaf : m.sage, 0, -.038 * t, 0, .096, .044, t * 2.4, 2.15);
        if (j % 2) bead(sprig, j < 0 ? lavender : m.berry, .008 * Math.cos(t * 2.4),
          -.156 - .018 * t - .008 * i, .008 * Math.sin(t * 2.4), .016 - .002 * t).scale.y = 1.6;
      }
      if (j === 0) bead(sprig, m.ivory, 0, -.196, 0, .034).scale.y = 1.36;
    }
    rim(bunch, -.111, .028, .008);
    const jar = group(g, .218 * j, .785, 0);
    jar.scale.y = 1 - .095 * j;
    jar.rotation.y = -.133 * j;
    turned(jar, [m.terra, m.jade, m.berry, m.blue, m.terra][j + 2], 0, 0, 0,
      [[.073, 0], [.095, .029], [.095, .148], [.084, .181], [.072, .202]]);
    drum(jar, .083, .087, .025, 0, .249, 0, m.oak);
    bead(jar, m.brass, 0, .279, 0, .018);
    cord(jar, m.linen, .004, [[-.03, .213, .096], [0, .161, .112], [.04, .213, .096]]);
    bead(jar, m.berry, 0, .167, .111, .019).scale.z = .46;
    drum(jar, .094, .103, .055, 0, .194, 0, m.plaid, 20);
    panel(jar, m.letter, 0, .107, .095, .09, .082);
    rim(jar, .214, .1, .006);
    vase(g, m.porcelain, j * .202, .243, 0, .263);
    drawer(g, j * .209, 1.603, .174, .203, .125);
  }
}

// A spiral of curled petals. The open petals roll back at the lip, the inner ones stay cupped.
function bloom(g: Node, m: Paint, pink: LitMaterial, red: LitMaterial, size: number) {
  g.scale.setScalar(size);
  for (let j = 0; j < 17; j++) {
    const u = j / 17;
    const geo = plane(2, 1, 6, 4);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), v = p.getY(k) + .5;
      const r = (.084 - .073 * u) * v;
      p.setXYZ(k, x * (.053 - .036 * u) * Math.sin(2.11 * v), r * (1 - .245 * x * x),
        v * (.061 + .024 * u) - .036 * v ** 4 * (1 - u) + .012 * x * x * v);
    }
    geo.computeVertexNormals();
    const petal = part(g, geo, j < 6 ? pink : red, 0, 0, 0);
    petal.rotation.z = j * 2.4;
  }
  for (let j = 0; j < 6; j++) bead(g, m.linen, .008 * Math.cos(j), .008 * Math.sin(j), .079, .004);
}

export function rose(g: Node, m: Paint) {
  const pink = new LitMaterial({ color: 0xd74663, roughness: .89, side: DoubleSide });
  const blush = new LitMaterial({ color: 0xef9183, roughness: .86, side: DoubleSide });
  const red = new LitMaterial({ color: 0xa31a30, roughness: .87, side: DoubleSide });
  plinth(g, 1.313, .548);
  soft(g, m.marble, 0, .234, 0, 1.265, .296, .486, .032);
  soft(g, m.walnut, 0, .383, 0, 1.17, .022, .39, .011);
  for (let i = -2; i <= 2; i++) panel(g, m.inlay, .226 * i, .229, .245, .226, .168);
  for (let i = -4; i <= 4; i++) bar(g, m.oak, .016, [.132 * i, .381, 0], [.132 * i, 1.867 - i * i * .018, 0]);
  for (let i = 0; i < 7; i++) bar(g, m.walnut, .014, [-.537, .513 + .174 * i, 0], [.537, .513 + .174 * i, 0]);
  cord(g, m.brass, .026, [[-.537, .39, 0], [-.537, 1.538, 0], [-.351, 1.783, 0], [0, 1.879, 0], [.351, 1.783, 0], [.537, 1.538, 0], [.537, .39, 0]]);
  for (const s of sides) {
    const cane = [[s * .411, .394, .129], [s * .278, .79, .101], [s * .084, .981, .083],
      [s * .131, 1.19, .05], [s * .272, 1.253, .081], [s * .297, 1.16, .097]];
    cord(g, m.leaf, .011, cane);
    cane.forEach(([x, y, z], j) => {
      const twig = group(g, x, y, z);
      twig.rotation.z = s * (j * .77 - 1);
      for (const t of sides) leaf(twig, m.leaf, 0, 0, 0, .137, .069, t * 1.34, .422);
      if (j % 2) bloom(group(twig, 0, 0, .029), m, j === 3 ? blush : pink, red, .74);
    });
    const vine = Array.from({ length: 23 }, (_, i) => [s * (.477 + .069 * Math.sin(i * 1.12)) * Math.min(1, (22 - i) / 6),
      .389 + 1.452 * Math.sin(i * tau / 88), .067 + .033 * Math.sin(i * .74)]);
    cord(g, m.leaf, .012, vine);
    vine.forEach(([x, y, z], i) => {
      for (const t of sides) {
        const twig = group(g, x, y, z);
        twig.rotation.z = t * (.96 + .31 * Math.cos(i * 3.6));
        leaf(twig, i % 4 ? m.leaf : m.sage, 0, 0, 0, .119, .078, .2 * s, -.068);
        leaf(twig, m.leaf, 0, .021, 0, .073, .048, .801 * t, .44);
      }
      if (!i || (i + (s > 0 ? 1 : 0)) % 3) return;
      const bud = group(g, x, y, z + .038);
      bud.rotation.y = .486 * Math.cos(i * 1.53);
      bud.rotation.x = -.32 + .4 * Math.sin(i * 2.4);
      bloom(bud, m, i % 2 ? pink : blush, red, .83 + .32 * Math.cos(i * 2.7) ** 2);
    });
  }
}

export function lantern(g: Node, m: Paint) {
  const light = new LitMaterial({ color: 0xffdfa2, emissive: 0xff9629, emissiveIntensity: 2.1 });
  const base = group(g, 0, 0, 0);
  turned(base, m.slate, 0, 0, 0, [[.307, 0], [.316, .069], [.213, .127], [.115, .188], [.074, .519], [.201, .612], [.294, .668]]);
  for (const [y, r] of [[.073, .312], [.193, .115], [.593, .189], [.68, .302]]) rim(base, y, r);
  drum(g, .099, .129, .224, 0, .231, 0, m.enamel, 32);
  for (const [y, r] of [[.229, .129], [.454, .1], [.481, .098]]) rim(g, y, r);
  drum(g, .319, .322, .061, 0, .666, 0, m.bronze, 8);
  drum(g, .312, .318, .071, 0, 1.249, 0, m.bronze, 8);
  drum(g, .271, .271, .526, 0, .724, 0, m.pane, 8);
  for (let j = 0; j < 8; j++) {
    const side = group(g, 0, 0, 0);
    side.rotation.y = tau * j / 8;
    bar(side, m.brass, .014, [0, .718, .283], [0, 1.268, .283]);
    cord(side, m.gilt, .008, [[0, .749, .283], [.064, .84, .254], [0, .974, .283], [-.064, 1.127, .254], [0, 1.26, .283]]);
    cord(side, m.brass, .011, [[0, 1.306, .396], [0, 1.421, .15], [0, 1.563, .041]]);
    cord(side, m.bronze, .014, [[0, 1.345, .302], [0, 1.312, .389], [0, 1.344, .447], [0, 1.389, .457]]);
    bead(side, m.gilt, 0, 1.391, .457, .017);
    bar(side, m.brass, .004, [0, 1.337, .428], [0, 1.247, .428]);
    turned(side, m.brass, 0, 1.192, .428, [[.038, 0], [.024, .017], [.019, .047], [0, .061]]);
    bead(side, m.jade, 0, 1.19, .428, .013);
    for (const s of sides) {
      cord(side, m.brass, .008, [[0, 1.082, .283], [.075 * s, 1.152, .259], [.074 * s, 1.222, .259], [.039 * s, 1.198, .272]]);
      cord(side, m.brass, .007, [[0, .571, .147], [.071 * s, .507, .104], [.024 * s, .461, .103]]);
    }
    flower(side, 0, .692, .319, .039, 6);
  }
  turned(g, m.bronze, 0, 1.289, 0, [[.397, 0], [.397, .023], [.145, .137], [.044, .261], [0, .276]]);
  rim(g, 1.306, .391);
  bead(g, m.brass, 0, 1.582, 0, .053);
  bead(g, light, 0, 1.673, 0, .042);
  turned(g, m.jade, 0, 1.435, 0, [[.158, 0], [.171, .028], [.091, .065], [.046, .119]]);
  rim(g, 1.458, .172);
  const flights = sides.map(() => {
    const swarm = group(g, 0, 0, 0);
    keepApart(swarm, true);
    return swarm;
  });
  for (let j = 0; j < 29; j++) {
    const r = .214 * Math.sqrt((j * 13 % 29) / 29);
    bead(flights[j % 2], light, r * Math.cos(j * 2.4), .762 + j * .016, r * Math.sin(j * 2.4), .008 + .004 * (j % 3));
  }
  return (t: number) => {
    flights.forEach((swarm, i) => {
      swarm.rotation.y = t * (i ? .54 : -.46);
      swarm.position.y = .027 * Math.sin((1.7 + i) * t);
    });
  };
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
  bolster(g, m, -.551, .691, .018, .131, .627);
  const pillow = scatter(g, m, -1);
  pillow.position.set(-.322, .762, -.114);
  pillow.rotation.set(-.339, .511, .268);
  // Continuous woven cover over the rounded seat edge, with gathered fringe.
  const throwGeo = plane(1, 1, 40, 32), p = throwGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = (.5 - p.getY(i)) * 1.026;
    const fold = .009 * Math.cos(u * 31) + .006 * Math.sin(u * 14 + v * 4);
    const a = Math.min(tau / 4, Math.max(0, (v - .561) / .122));
    const radius = .122 + fold;
    p.setXYZ(i, u * .451, .47 + radius * Math.cos(a) - Math.max(0, v - .561 - .122 * tau / 4),
      -.289 + Math.min(v, .561) + radius * Math.sin(a));
  }
  throwGeo.computeVertexNormals();
  part(g, throwGeo, m.brocade, .427, 0, 0);
  for (let j = 0; j <= 20; j++) {
    const u = j / 20 - .5, x = .427 + u * .451;
    const z = .394 + .009 * Math.cos(u * 31) + .006 * Math.sin(u * 14 + 4.104);
    bar(g, m.ivory, .005, [x, .204, z], [x + .003, .141, z + .012]);
    bead(g, m.gilt, x, .18, z + .004, .009);
  }
  for (const s of sides) {
    flower(g, -.817, .893, .376 * s, .071);
    hoop(g, -.817, .893, .376 * s, .071, .009);
  }
  for (let i = 0; i < 10; i++) {
    const x = -.732 + i * .147;
    bar(g, m.brass, .011, [x, .52, -.318], [x, .874 - .032 * i, -.318]);
  }
  cord(g, m.walnut, .037, [[-.83, .947, -.318], [-.536, .863, -.318], [-.184, .756, -.318], [.313, .627, -.318], [.688, .593, -.318]]);
}
