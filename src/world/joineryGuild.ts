// Odo's carved collection. Work in the same local frame for the shop, the gallery and a saved home.
import { LitMaterial, type Node } from '../engine/api/index.ts';
import { Outline } from '../engine/api/shapes/index.ts';
import { bar, bead, cord, disk, flower, group, hoop, panel, plinth, rim, sides, soft, tau, turned, vase, type Paint } from './joineryKit';
import { carve, clover, lancetArch } from './joineryCarving';
import { coral, hart, lancet, thorn, vesperBed } from './joineryManor';
import { braid, feast, fold, lily, octagon } from './joineryTables';
import { drum } from './rooms';

function wardens(g: Node, m: Paint) {
  plinth(g, 1.15, .566);
  soft(g, m.walnut, 0, .45, 0, 1.1, .685, .488, .026);
  soft(g, m.oak, 0, .809, 0, 1.166, .083, .579, .018);
  soft(g, m.walnut, 0, 1.339, -.196, 1.082, .997, .097, .019);
  soft(g, m.ebony, 0, 1.448, -.055, 1.061, .775, .26, .025);
  for (const s of sides) {
    const x = .262 * s, dye = s < 0 ? m.velvet : m.peacock;
    soft(g, m.oak, x, .46, .243, .497, .587, .038, .016);
    soft(g, m.walnut, x, .46, .266, .432, .524, .025, .01);
    const shield = new Outline().moveTo(-.152, .602).lineTo(0, .648).lineTo(.152, .602)
      .quadraticCurveTo(.173, .341, 0, .279).quadraticCurveTo(-.173, .341, -.152, .602);
    const escutcheon = group(g, x, 0, .285);
    carve(escutcheon, m.brass, shield, .018);
    const inset = group(escutcheon, 0, .043, .021);
    inset.scale.set(.89, .91, 1);
    carve(inset, dye, shield, .009);
    flower(escutcheon, 0, .486, .033, .118, s > 0 ? 8 : 5);
    hoop(g, .055 * s, .672, .311, .034, .006);
    bead(g, m.gilt, .055 * s, .698, .299, .017);
    soft(g, m.walnut, .511 * s, 1.37, -.023, .077, 1.049, .394, .013);
    const door = group(g, x, 1.075, .094);
    const frame = lancetArch(0, 0, .252, .917);
    frame.holes.push(lancetArch(0, .044, .203, .717), clover(0, .825, .04));
    carve(door, m.oak, frame, .047);
    // Carved figures wear fluted robes and carry a star or a sun.
    const saint = group(door, 0, .061, .003);
    drum(saint, .062, .127, .339, 0, 0, 0, dye, 14);
    for (let i = -3; i <= 3; i++) {
      const a = i * .39;
      bar(saint, m.brass, .006, [.125 * Math.sin(a), .011, .125 * Math.cos(a)],
        [.062 * Math.sin(a), .331, .062 * Math.cos(a)]);
    }
    bead(saint, m.walnut, 0, .386, 0, .107).scale.y = 1.18;
    bead(saint, m.oak, 0, .515, .016, .071).scale.y = 1.27;
    bead(saint, m.ivory, 0, .512, .055, .054).scale.y = 1.16;
    bead(saint, m.oak, 0, .53, .048, .069).scale.set(1, 1, .73);
    bead(saint, m.ivory, 0, .505, .108, .008).scale.y = 1.64;
    bar(saint, m.bronze, .003, [-.011, .49, .102], [.011, .49, .102]);
    hoop(saint, 0, .54, -.027, .1, .009);
    for (const t of sides) {
      bead(saint, m.oak, t * .055, .506, .079, .019).scale.y = 2.6;
      bead(saint, m.ivory, t * .043, .347, .13, .018);
      bar(saint, m.oak, .034, [.087 * t, .428, 0], [.112 * t, .324, .07]);
      bar(saint, m.oak, .026, [.112 * t, .324, .07], [.039 * t, .345, .131]);
      bead(saint, m.ebony, t * .02, .52, .105, .006);
    }
    flower(saint, 0, .361, .142, .067, s > 0 ? 6 : 10);
    vase(g, s > 0 ? m.jade : m.porcelain, s * .375, .851, .103, .2);
  }
  for (let i = -5; i <= 5; i++) carve(g, m.walnut, lancetArch(i * .096, 1.803, .045, .149), .068, -.16);
  vase(g, m.porcelain, 0, .851, .107, .158);
}

function coffer(g: Node, m: Paint) {
  plinth(g, 1.117, .572);
  for (let j = 0; j < 4; j++) soft(g, m.oak, 0, .157 + j * .09, 0, 1.09, .089, .55, .008);
  const arc = group(g, 0, .47, 0);
  for (let i = -6; i <= 6; i++) {
    const plank = group(arc, 0, 0, 0);
    plank.rotation.x = i * Math.PI / 13;
    soft(plank, m.oak, 0, .254, 0, 1.081, .041, .065, .006);
  }
  for (const s of sides) {
    const cap = group(arc, s * .533, 0, 0);
    cap.rotation.y = s * tau / 4;
    disk(cap, m.walnut, 0, 0, .01, .261);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 6 + .26;
      bead(cap, m.brass, .219 * Math.cos(a), .219 * Math.sin(a), .016, .011);
    }
    hoop(cap, 0, 0, .012, .254, .014);
    soft(cap, m.steel, 0, -.146, .021, .222, .066, .025, .012);
    hoop(cap, 0, -.195, .046, .081, .013);
    for (const x of [.326, .508]) {
      const iron = group(arc, s * x, 0, 0);
      cord(iron, m.steel, .025, Array.from({ length: 17 }, (_, i) =>
        [0, .269 * Math.sin(i * tau / 32), .269 * Math.cos(i * tau / 32)])).scale.x = 1.47;
      for (const t of sides) {
        soft(iron, m.steel, 0, -.178, t * .275, .074, .363, .027, .007);
        for (let i = 0; i < 3; i++) bead(iron, m.brass, 0, -.061 - i * .113, .29 * t, .012);
      }
    }
  }
  soft(g, m.walnut, 0, .458, 0, 1.1, .046, .576, .007);
  soft(g, m.bronze, 0, .413, .286, .153, .212, .033, .016);
  hoop(g, 0, .396, .308, .059, .008);
  disk(g, m.ebony, 0, .411, .306, .023);
  soft(g, m.ebony, 0, .379, .308, .016, .045, .008, .003);
  for (const s of sides) panel(g, m.inlay, .182 * s, .257, .278, .179, .078);
}

function roseLight(g: Node, m: Paint) {
  plinth(g, 1.176, .473);
  const wheel = group(g, 0, 1.215, 0);
  const glass = [0x9d1939, 0x154890, 0x167d78, 0xd79024].map(color =>
    new LitMaterial({ color, emissive: color, emissiveIntensity: .46, roughness: .23 }));
  for (const s of sides) {
    const post = group(g, s * .524, .106, 0);
    turned(post, m.walnut, 0, 0, 0, [[.073, 0], [.061, .144], [.036, .288], [.031, .659],
      [.068, .754], [.054, .801], [.035, 1.221], [.002, 1.37]]);
    for (const h of [.12, .719, .799]) rim(post, h, .063);
    bar(g, m.brass, .024, [s * .501, .196, 0], [s * .162, .656, 0]);
  }
  for (const r of [.157, .469, .563, .591]) {
    const ring = hoop(wheel, 0, 0, 0, r, r === .563 ? .046 : .015);
    if (r === .563) ring.material = m.walnut;
  }
  for (let i = 0; i < 12; i++) {
    const spoke = group(wheel, 0, 0, 0);
    spoke.rotation.z = (i + .5) * tau / 12;
    const petal = new Outline().moveTo(0, .132).quadraticCurveTo(.133, .343, 0, .46)
      .quadraticCurveTo(-.133, .343, 0, .132);
    carve(spoke, glass[i % 3], petal, .024, 0, .003);
    for (const s of sides) cord(spoke, m.bronze, .008, [[0, .133, 0], [.049 * s, .23, 0],
      [.067 * s, .327, 0], [.046 * s, .408, 0], [0, .46, 0]]);
    bead(spoke, glass[3], 0, .318, .013, .032).scale.y = 2.2;
    flower(spoke, 0, .555, .044, .036, 6);
    const link = group(spoke, 0, 0, 0);
    link.rotation.z = tau / 24;
    hoop(link, 0, .395, 0, .069, .009);
    disk(link, glass[3], 0, .395, 0, .064);
  }
  disk(wheel, glass[1], 0, 0, 0, .157);
  flower(wheel, 0, 0, .018, .148, 12);
}

function vigil(g: Node, m: Paint) {
  const amber = new LitMaterial({ color: 0xffb452, emissive: 0xff8b28, emissiveIntensity: .89 });
  turned(g, m.ebony, 0, 0, 0, [[0, 0], [.244, .013], [.251, .043], [.114, .112], [.068, .17],
    [.102, .231], [.045, .294], [.025, .809], [.074, .87], [.059, .966], [.024, 1.12], [.027, 1.31]]);
  for (const [r, y] of [[.25, .042], [.098, .23], [.073, .874], [.047, 1]]) rim(g, y, r);
  for (let i = -3; i <= 3; i++) {
    const x = i * .127, y = 1.313 - Math.abs(i) * .092;
    const lamp = group(g, x, y, 0);
    if (i) {
      cord(g, m.bronze, .017, [[0, y - .44, 0], [x * .71, y - .271, 0], [x, y - .065, 0], [x, y, 0]]);
      hoop(g, x * .728, y - .15, 0, .068, .008);
    }
    turned(lamp, m.brass, 0, 0, 0, [[.018, -.053], [.032, -.018], [.067, 0], [.066, .017], [.029, .047]]);
    bead(lamp, amber, 0, .119, 0, .046).scale.y = 1.96;
    rim(lamp, .11, .05, .005);
    for (let k = 0; k < 4; k++) {
      const rib = group(lamp, 0, 0, 0);
      rib.rotation.y = k * tau / 4;
      cord(rib, m.bronze, .004, [[0, .031, .025], [0, .117, .051], [0, .197, .03], [0, .219, 0]]);
    }
    bead(lamp, m.gilt, 0, .223, 0, .014);
  }
}

function bower(g: Node, m: Paint) {
  const lilacs = [0x7440ad, 0xbc79e6, 0xf5cbfd].map(color => new LitMaterial({ color, roughness: .81 }));
  for (const s of sides) {
    vase(g, m.jade, .583 * s, 0, 0, .515);
    for (const t of sides) {
      cord(g, m.walnut, .029, [[s * .583, .42, t * .051], [s * .583, 1.28, t * .153],
        [s * .495, 1.623, t * .155], [s * .301, 1.836, t * .155], [0, 1.914, t * .155]]);
      for (let i = 0; i < 5; i++) bar(g, m.brass, .009, [.583 * s, .584 + i * .146, -.14 * t],
        [.583 * s, .73 + i * .146, .14 * t]);
    }
    cord(g, m.leaf, .022, Array.from({ length: 30 }, (_, i) =>
      [s * .583 + .052 * Math.sin(.67 * i), .473 + i * .036, .155 * Math.cos(.67 * i)]));
  }
  for (let i = 0; i < 23; i++) {
    const a = i * Math.PI / 22, x = .581 * Math.cos(a), y = 1.333 + .583 * Math.sin(a);
    bar(g, m.oak, .012, [x, y, -.22], [x, y, .22]);
    const spray = group(g, x, y, .168 * Math.sin(4 * i));
    for (let k = 0; k < 5; k++) {
      const leaf = group(spray, 0, 0, 0);
      leaf.rotation.y = k * 2.4 + i;
      const l = bead(leaf, k % 2 ? m.sage : m.leaf, 0, .033, .079, .059);
      l.scale.set(.614, .257, 1.663);
      l.rotation.x = Math.sin(i + k) * .63;
    }
    const n = 10 + i * 7 % 11;
    for (let k = 0; k < n; k++) {
      const r = .056 - .033 * k / n;
      const bud = bead(spray, lilacs[Math.floor(k * 3 / n)], .55 * r * Math.cos(k * 2.4),
        -.018 - k * .023, .55 * r * Math.sin(k * 2.4), r);
      bud.scale.set(.96, .46, .68);
      bud.rotation.set(.45, k * 2.4, .62);
    }
  }
}

export const guildPieces = { lancet, hart, thorn, coral, vesperBed, feast, octagon, braid, fold, lily,
  wardens, coffer, roseLight, vigil, bower };
