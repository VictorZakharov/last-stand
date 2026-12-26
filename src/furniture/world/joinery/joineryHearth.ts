// Small domestic collections. All the parts of a service travel with their stand.
import { Bezier2Curve3, LitMaterial, Vec3, type Node } from '../../../engine/api/index.ts';
import { circle, plane, tube } from '../../../engine/api/shapes/index.ts';
import { streakTexture } from '../../../world/fallingStreaks';
import { box, drum, keepApart } from '../../../world/rooms';
import {
  bar, bead, cord, disk, flower, group, hoop, leg, panel, part, plinth, rim, sides, soft, tau, turned, vase, type Paint,
} from './joineryKit';

function cup(g: Node, m: Paint, x: number, y: number, z: number) {
  const c = group(g, x, y, z);
  drum(c, .102, .064, .015, 0, 0, 0, m.linen);
  rim(c, .015, .095, .004);
  turned(c, m.porcelain, 0, .016, 0, [[.038, 0], [.035, .026], [.06, .064], [.062, .098], [.057, .098], [.046, .032], [0, .014]]);
  hoop(c, .064, .081, 0, .025, .006);
  rim(c, .115, .062, .004);
  drum(c, .053, .046, .005, 0, .097, 0, m.leather);
}

export function cart(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) {
    const leg = group(g, s * .44, 0, t * .249);
    drum(leg, .024, .033, .786, 0, .083, 0, m.oak);
    for (const y of [.28, .749, .844]) rim(leg, y, .031, .005);
    bead(leg, m.brass, 0, .876, 0, .031);
    const wheel = group(leg, 0, .128, t * .041);
    hoop(wheel, 0, 0, 0, .112, .016);
    bead(wheel, m.bronze, 0, 0, 0, .031);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI / 5, x = .11 * Math.cos(a), y = .11 * Math.sin(a);
      bar(wheel, m.gilt, .006, [x, y, 0], [-x, -y, 0]);
    }
  }
  for (const y of [.271, .748]) {
    soft(g, m.walnut, 0, y, 0, 1.03, .047, .535, .022);
    box(g, .814, .006, .433, 0, y + .025, 0, m.teal);
    for (const t of sides) bar(g, m.brass, .012, [-.44, y + .074, t * .249], [.44, y + .074, t * .249]);
  }
  cord(g, m.brass, .02, [[.44, .85, -.241], [.579, .942, -.237], [.594, .951, 0], [.579, .942, .237], [.44, .85, .241]]);
  for (let i = 0; i < 5; i++) drum(g, .152, .113, .034, -.193, .301 + i * .029, 0, m.porcelain);
  disk(g, m.plate, -.193, .455, 0, .143).rotation.x = -tau / 4;
  for (const s of sides) {
    for (const y of [.27, .748]) {
      for (let i = -1; i <= 1; i++) {
        const band = panel(g, m.inlay, i * .279, y, s * .269, .279, .037);
        if (s < 0) band.rotation.y = Math.PI;
      }
    }
  }
  vase(g, m.porcelain, .179, .302, 0, .312);
  for (const s of sides) cup(g, m, s * .283, .778, .064);
  const pot = group(g, 0, .778, -.061);
  turned(pot, m.porcelain, 0, 0, 0, [[.075, 0], [.137, .051], [.152, .119], [.131, .202], [.088, .233], [.108, .25], [.043, .289], [0, .289]]);
  rim(pot, .247, .11, .006);
  bead(pot, m.brass, 0, .298, 0, .021);
  hoop(pot, .141, .154, 0, .084, .014);
  cord(pot, m.linen, .021, [[-.105, .088, 0], [-.171, .139, 0], [-.231, .241, 0], [-.26, .242, 0]]);
}

export function cellar(g: Node, m: Paint) {
  plinth(g, 1.206, .71);
  for (const s of sides) box(g, .058, .789, .59, s * .557, .064, 0, m.walnut);
  for (const y of [.452, .799]) box(g, 1.205, .046, .678, 0, y, 0, m.oak);
  for (const y of [.125, .505]) for (let j = -2; j <= 2; j++) {
    const x = j * .206;
    const rack = group(g, x, y, 0);
    for (const s of sides) {
      box(rack, .027, .137, .559, s * .075, .006, 0, m.oak).rotation.z = -s * .39;
      bead(rack, m.brass, s * .074, .077, .282, .012);
    }
    const bottle = group(rack, 0, .117, -.251);
    bottle.rotation.x = tau / 4;
    turned(bottle, j % 2 ? m.jade : m.blue, 0, 0, 0, [[.067, 0], [.078, .021], [.078, .287], [.073, .31], [.031, .36], [.03, .498], [.034, .509], [.034, .532]]);
    drum(bottle, .027, .024, .031, 0, .531, 0, m.oak);
    drum(bottle, .079, .08, .157, 0, .096, 0, m.linen);
    rim(bottle, .492, .033, .007);
    drum(bottle, .034, .033, .048, 0, .512, 0, j % 2 ? m.berry : m.bronze);
    for (const h of [.113, .234]) rim(bottle, h, .08, .004);
    const seal = group(bottle, 0, .171, -.081);
    seal.rotation.y = Math.PI;
    disk(seal, m.silk, 0, 0, 0, .04);
    disk(bottle, m.gilt, 0, .563, 0, .024).rotation.x = -tau / 4;
  }
  for (const y of [.475, .822]) {
    for (let i = -1; i <= 1; i++) panel(g, m.inlay, i * .39, y, .341, .39, .043);
  }
  for (const t of sides) for (const s of sides) {
    soft(g, m.walnut, s * .181, .913, t * .196, .084, .169, .074, .013).rotation.z = -s * .45;
  }
  const keg = group(g, 0, 1.13, 0);
  keg.rotation.x = tau / 4;
  turned(keg, m.oak, 0, 0, 0, [[.252, -.316], [.286, -.178], [.301, 0], [.286, .178], [.252, .316]]);
  for (const t of sides) {
    drum(keg, .253, .253, .014, 0, .296 * t, 0, m.walnut, 32);
    for (const [y, r] of [[.29, .266], [.16, .293]]) drum(keg, r, r, .037, 0, y * t - .018, 0, m.bronze, 32);
  }
  for (let j = 0; j < 18; j++) {
    const stave = group(keg, 0, 0, 0);
    stave.rotation.y = j * tau / 18;
    cord(stave, m.walnut, .004, [[0, -.314, .254], [0, -.17, .287], [0, 0, .301], [0, .17, .287], [0, .314, .254]]);
  }
  hoop(g, 0, 1.13, .314, .223, .009);
  disk(g, m.inlay, 0, 1.13, .313, .216);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - j; i++) {
    const grape = bead(g, m.berry, (i - 2 + .5 * j) * .045, 1.233 - .039 * j, .328, .024);
    grape.scale.y = 1.07;
  }
  for (const s of sides) bead(g, m.leaf, .061 * s, 1.272, .327, .033).scale.set(1.81, .73, .42);
  bar(g, m.brass, .024, [0, 1.031, .298], [0, 1.031, .386]);
  bar(g, m.brass, .016, [0, .971, .383], [0, 1.085, .383]);
  bar(g, m.gilt, .013, [-.044, 1.086, .383], [.044, 1.086, .383]);
}

export function hutch(g: Node, m: Paint) {
  plinth(g, 1.411, .574);
  box(g, 1.31, .749, .433, 0, .098, 0, m.walnut);
  plinth(g, 1.415, .572, .795);
  for (const s of sides) {
    const door = group(g, s * .318, .449, .239);
    soft(door, m.oak, 0, 0, 0, .615, .644, .045, .011);
    soft(door, m.walnut, 0, 0, .026, .516, .553, .035, .015);
    panel(door, m.plate, 0, 0, .047, .429, .475);
    for (const t of sides) {
      box(door, .449, .009, .008, 0, t * .241, .046, m.brass);
      box(door, .009, .495, .008, .22 * t, -.247, .046, m.brass);
      box(door, .12, .032, .012, .274 * s, t * .202, .043, m.bronze);
    }
    bead(door, m.gilt, -s * .246, 0, .061, .024);
    box(g, .052, .936, .327, s * .622, .89, -.086, m.oak);
  }
  box(g, 1.24, .915, .042, 0, .879, -.227, m.walnut);
  plinth(group(g, 0, 1.82, -.09), 1.397, .412);
  box(g, 1.254, .041, .352, 0, 1.298, -.073, m.oak);
  for (let i = -1; i <= 1; i++) {
    const plate = group(g, i * .388, 1.527, -.081);
    plate.rotation.x = -.215;
    disk(plate, m.linen, 0, 0, 0, .184);
    disk(plate, m.plate, 0, 0, .003, .153);
    hoop(plate, 0, 0, 0, .173, .007);
    for (const s of sides) cup(g, m, i * .388 + s * .097, 1.34, .034);
  }
  for (let j = -2; j <= 2; j++) vase(g, m.porcelain, j * .251, .902, -.07, .337 - Math.abs(j) * .047);
}

function lotus(g: Node, m: Paint, pink: boolean) {
  part(g, circle(.105, 30, .25, tau - .49), m.leaf, 0, 0, 0).rotation.x = -tau / 4;
  for (let i = 0; i < 14; i++) {
    const inner = i >= 7;
    const petal = group(g, 0, .006, 0);
    petal.rotation.y = i * tau / 7 + (inner ? .44 : 0);
    const blade = plane(1, 1, 4, 7);
    const p = blade.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) + .5, u = p.getX(j);
      p.setXYZ(j, u * .055 * Math.sin(t * Math.PI), (inner ? .072 : .04) * t * t + u * u * .022,
        -(inner ? .042 : .079) * t);
    }
    blade.computeVertexNormals();
    part(petal, blade, pink && !inner ? m.berry : m.linen, 0, 0, 0);
  }
  bead(g, m.gilt, 0, .033, 0, .019);
}

export function fountain(g: Node, m: Paint) {
  turned(g, m.marble, 0, 0, 0, [[.372, 0], [.387, .051], [.311, .102], [.199, .131], [.19, .185], [.256, .253], [.471, .279],
  [.548, .358], [.577, .442], [.574, .478], [.514, .478], [.487, .374], [.21, .306]]);
  const pool = new LitMaterial({
    color: 0x468896, roughness: .12, metalness: .09, transparent: true, depthWrite: false,
  });
  pool.userData.fountain = 'pool';
  pool.userData.litMost = .84;
  const floor = new LitMaterial({ color: 0x477974, roughness: .74 });
  floor.userData.fountain = 'floor';
  const flow = new LitMaterial({
    color: 0xb7dfe9, roughness: .21, transparent: true, depthWrite: false, alphaMap: streakTexture(),
    emissive: 0x51889e, emissiveIntensity: .52, opacity: .91,
  });
  flow.userData.fountain = 'flow';
  const froth = new LitMaterial({ color: 0xb2dadd, roughness: .23, emissive: 0x355c6a, transparent: true,
    depthWrite: false, opacity: .58 });
  // Author in the outdoor pool's units and scale the mesh, so a ripple is sized for a tabletop basin.
  function fill(y: number, r: number, bottom: number) {
    for (const mat of [floor, pool]) {
      const surface = part(g, circle(r * 6, 64).rotateX(-tau / 4), mat, 0, mat === pool ? y : bottom, 0);
      surface.scale.setScalar(1 / 6);
      surface.castShadow = false;
      surface.userData.moving = true;
    }
  }
  fill(.436, .512, .383);
  const splashes: Node[] = [], ripples: Node[] = [], lilies: Node[] = [];
  for (const [y, r] of [[.067, .376], [.256, .264], [.441, .581], [.482, .545]]) rim(g, y, r);
  turned(g, m.marble, 0, .423, 0, [[.117, 0], [.086, .067], [.063, .218], [.154, .273], [.243, .301], [.285, .383], [.261, .383], [.226, .331], [0, .299]]);
  fill(.784, .256, .755);
  rim(g, .802, .28);
  for (let j = 0; j < 16; j++) {
    const stem = group(g, 0, 0, 0);
    stem.rotation.y = j * tau / 16;
    const relief = group(stem, 0, .384, .558);
    relief.rotation.x = .34;
    flower(relief, 0, 0, .002, .042, 6);
    if (j % 2 === 0) {
      const pad = group(stem, 0, .437, .327 + .062 * Math.sin(j * 4));
      lotus(pad, m, j % 4 === 0);
      keepApart(pad, true);
      lilies.push(pad);
    }
    if (j % 4 === 1) {
      const path = new Bezier2Curve3(new Vec3(0, .818, .276), new Vec3(0, .952, .354), new Vec3(0, .433, .432));
      const stream = tube(path, 28, .014, 9, false);
      const uv = stream.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), -uv.getX(i) * 1.29);
      const pour = part(stem, stream, flow, 0, 0, 0);
      pour.castShadow = false;
      pour.renderOrder = 2;
      bead(stem, m.brass, 0, .804, .277, .024);
      const splash = group(stem, 0, .438, .432);
      for (let i = 0; i < 2; i++) {
        const wave = group(splash, 0, 0, 0);
        wave.name = 'Lily ripple';
        const crest = rim(wave, 0, .071, .0019);
        crest.material = froth;
        crest.castShadow = false;
        crest.renderOrder = 1;
        keepApart(wave, true);
        ripples.push(wave);
      }
      const spray = group(splash, 0, 0, 0);
      for (let i = 0; i < 17; i++) {
        const a = tau * i / 17, r = .009 + .035 * ((i * 7) % 17) / 17;
        const drop = bead(spray, froth, r * Math.cos(a), .006 + .036 * Math.sin(r * 69), r * Math.sin(a), .0034 + i % 3 * .001);
        drop.scale.y = 1.68;
        drop.castShadow = false;
        drop.renderOrder = 3;
      }
      keepApart(spray, true);
      splashes.push(spray);
    }
  }
  vase(g, m.brass, 0, .772, 0, .23);
  bead(g, m.jewel, 0, 1.027, 0, .048);
  const animate = (t: number) => {
    ripples.forEach((wave, i) => {
      const u = (t * 1.52 + Math.floor(i / 2) * .216 + i * .5) % 1;
      wave.scale.set(.19 + .98 * u, 1, .19 + .98 * u);
      wave.position.y = .003 * Math.sin(u * Math.PI) - .003;
    });
    splashes.forEach((spray, i) => {
      spray.rotation.y = t * (2.87 + i * .3);
      spray.scale.y = .82 + .23 * Math.sin(t * 19 + i) + .15 * Math.sin(t * 31 + i);
    });
    lilies.forEach((pad, i) => {
      pad.position.y = .441 + .003 * Math.sin(3.1 * t + i);
      pad.rotation.z = .047 * Math.cos(t * 2.63 + i);
    });
  };
  animate(.31);
  return animate;
}

export function music(g: Node, m: Paint, live = false) {
  for (const s of sides) for (const t of sides) leg(g, s * .34, t * .196, .687);
  plinth(g, .89, .568, .675);
  soft(g, m.walnut, 0, .884, 0, .733, .228, .441, .022);
  drawerFront(g, m);
  const lid = group(g, 0, .985, -.212);
  lid.rotation.x = -.289;
  soft(lid, m.walnut, 0, .202, 0, .731, .444, .054, .018);
  panel(lid, m.brocade, 0, .202, .031, .668, .386);
  hoop(lid, 0, .22, .033, .136, .01);
  disk(lid, m.silk, 0, .22, .037, .134);
  flower(lid, 0, .22, .044, .052, 12);
  for (const s of sides) {
    cord(g, m.brass, .006, [[s * .32, .975, .019], [s * .32, 1.113, -.107], [s * .32, 1.194, -.243]]);
    const cog = group(g, s > 0 ? .04 : -.286, 1.043, .075);
    cog.rotation.y = tau / 4;
    hoop(cog, 0, 0, 0, .072);
    for (let j = 0; j < 16; j++) {
      const tooth = group(cog, 0, 0, 0);
      tooth.rotation.z = j * tau / 16;
      box(tooth, .012, .019, .013, 0, .067, 0, m.bronze);
    }
  }
  bar(g, m.brass, .073, [-.282, 1.043, .075], [.031, 1.043, .075]);
  for (let i = 0; i < 20; i++) {
    const x = -.261 + i * .014;
    box(g, .007, .029, .132, x, 1.018, -.058, m.gilt);
    bead(g, m.bronze, x, 1.099, .06 + .022 * (i % 3), .009);
  }
  const bird = group(g, .188, 1.037, .038);
  drum(g, .056, .087, .083, .188, .99, .038, m.brass);
  bird.name = 'Gold lark';
  bead(bird, m.gilt, 0, .084, 0, .076).scale.x = 1.29;
  bead(bird, m.gilt, -.064, .155, 0, .049);
  bead(bird, m.ebony, -.084, .169, .04, .008);
  bar(bird, m.bronze, .011, [-.098, .157, 0], [-.149, .147, 0]);
  for (const s of sides) bead(bird, m.bronze, .047, .107, s * .062, .046).scale.set(1.65, 1, .43);
  bead(bird, m.gilt, .114, .089, 0, .022).scale.x = 3;
  for (const s of sides) {
    const wing = group(bird, .027, .11, .051 * s);
    wing.rotation.z = .48;
    for (let i = 0; i < 4; i++) {
      const plume = bead(wing, i % 2 ? m.jade : m.teal, .018 * i, .037 - .019 * i, .034 * s, .012);
      plume.scale.set(4, 1, .7);
    }
    wing.name = 'Feathers ' + s;
    if (live) keepApart(wing, true);
  }
  if (live) keepApart(bird, true);
}

function drawerFront(g: Node, m: Paint) {
  for (const y of [.811, .964]) box(g, .71, .009, .457, 0, y, 0, m.brass);
  for (const s of sides) panel(g, m.inlay, .181 * s, .89, .223, .302, .107);
  hoop(g, 0, .89, .231, .046, .007);
  flower(g, 0, .89, .237, .038);
  hoop(g, .396, .895, 0, .049, .009).rotation.y = tau / 4;
  bar(g, m.brass, .012, [.356, .894, 0], [.424, .894, 0]);
  for (const [y, z] of [[.049, 0], [0, .049]]) bar(g, m.brass, .005, [.396, .895 - y, -z], [.396, .895 + y, z]);
}

export function mosaic(g: Node, m: Paint) {
  turned(g, m.walnut, 0, 0, 0, [[.221, 0], [.229, .061], [.127, .126], [.063, .21], [.092, .282], [.069, .328], [.048, .506], [.104, .627], [.267, .707]]);
  for (let i = 0; i < 4; i++) {
    const foot = group(g, 0, 0, 0);
    foot.rotation.y = i * tau / 4;
    cord(foot, m.oak, .041, [[0, .043, .411], [0, .071, .376], [0, .081, .208], [0, .192, .074]]);
    bead(foot, m.brass, 0, .05, .414, .043);
  }
  for (let i = 0; i < 8; i++) {
    const bracket = group(g, 0, 0, 0);
    bracket.rotation.y = tau * i / 8;
    cord(bracket, m.brass, .012, [[0, .389, .06], [0, .56, .126], [0, .661, .298], [0, .705, .395]]);
    cord(bracket, m.bronze, .016, [[0, .51, .104], [0, .626, .261], [0, .597, .359], [0, .555, .307]]);
  }
  drum(g, .539, .503, .08, 0, .704, 0, m.oak, 64);
  disk(g, m.compass, 0, .787, 0, .499).rotation.x = -tau / 4;
  for (const [y, r] of [[.077, .207], [.284, .092], [.623, .109], [.716, .513], [.773, .54], [.787, .49]]) rim(g, y, r);
  for (let i = 0; i < 40; i++) {
    const band = group(g, 0, .743, 0);
    band.rotation.y = i * tau / 40;
    box(band, .036, .036, .01, 0, -.018, .526, i % 2 ? m.jade : m.linen).rotation.z = tau / 8;
  }
}
