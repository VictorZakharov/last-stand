// Odo's carved collection. Work in the same local frame for the shop, the gallery and a saved home.
import { LitMaterial, type Node } from '../../../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { Outline, sphere } from '../../../engine/api/shapes/index.ts';
import { bar, bead, cord, disk, flower, group, hoop, panel, part, plinth, rim, sides, soft, tau, turned, vase, type Paint } from './joineryKit';
import { carve, clover, lancetArch, outline } from './joineryCarving';
import { coral, hart, lancet, thorn, vesperBed } from './joineryManor';
import { braid, feast, fold, lily, octagon } from './joineryTables';
import { drum } from '../../../world/rooms';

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
    outline(inset, m.gilt, shield, .01, .004);
    for (const y of [.228, .671]) {
      soft(g, m.bronze, s * .468, y, .279, .114, .044, .019, .008);
      for (const t of sides) bead(g, m.gilt, s * .468 + t * .036, y, .29, .009);
    }
    for (const y of [.18, .743]) panel(g, m.inlay, x, y, .268, .416, .032);
    const flank = group(g, s * .552, 0, 0);
    flank.rotation.y = s * tau / 4;
    for (const h of [.451, 1.374]) {
      const z = h < 1 ? 0 : .055 * s;
      const w = h < 1 ? .417 : .336;
      soft(flank, m.oak, z, h, 0, w, .608, .024, .012);
      soft(flank, m.walnut, z, h, .012, w - .038, .565, .017, .008);
      hoop(flank, z, h, .023, .108, .005);
      flower(flank, z, h, .023, .096, 8);
      for (const t of sides) panel(flank, m.inlay, z, h + t * .244, .022, w - .072, .056);
    }
    flower(escutcheon, 0, .486, .033, .118, s > 0 ? 8 : 5);
    hoop(g, .055 * s, .672, .311, .034, .006);
    bead(g, m.gilt, .055 * s, .698, .299, .017);
    soft(g, m.walnut, .511 * s, 1.37, -.023, .077, 1.049, .394, .013);
    const door = group(g, x, 1.075, .094);
    const frame = lancetArch(0, 0, .252, .917);
    frame.holes.push(lancetArch(0, .044, .203, .717), clover(0, .825, .04));
    carve(door, m.oak, frame, .047);
    outline(door, m.brass, lancetArch(0, .033, .218, .744), .03);
    outline(door, m.brass, clover(0, .825, .053), .03);
    for (const t of sides) {
      const post = group(door, t * .229, .006, .035);
      turned(post, m.walnut, 0, 0, 0, [[.022, 0], [.029, .056], [.013, .089], [.014, .391], [.026, .419], [.019, .451]]);
      for (const y of [.053, .411]) rim(post, y, .025, .004);
    }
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
    disk(saint, m.bronze, 0, .54, -.014, .099);
    hoop(saint, 0, .54, -.009, .1, .006);
    for (let i = -5; i <= 5; i++) bead(saint, m.gilt, Math.sin(i * .38) * .087, .54 + Math.cos(i * .38) * .087, 0, .007);
    for (const y of [.018, .036]) rim(saint, y, .125 - y * .17, .005);
    drum(saint, .072, .063, .025, 0, .55, .034, m.brass);
    bead(saint, dye, 0, .563, .105, .012);
    for (const t of sides) {
      cord(saint, dye, .018, [[t * .033, .46, .061], [t * .085, .425, .069], [t * .081, .372, .113],
        [t * .04, .269, .107], [t * .096, .15, .087], [t * .132, .041, .026]]);
      bar(saint, m.oak, .003, [t * .011, .531, .105], [t * .029, .533, .101]);
    }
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
  for (let j = 0; j < 4; j++) soft(g, m.oak, 0, j ? .157 + j * .09 : .151, 0, 1.09, j ? .089 : .101, .55, .008);
  const arc = group(g, 0, .47, 0);
  for (let i = -6; i <= 6; i++) {
    const plank = group(arc, 0, 0, 0);
    plank.rotation.x = i * Math.PI / 13;
    soft(plank, m.oak, 0, .254, 0, 1.081, .041, .065, .006);
  }
  for (const s of sides) {
    const cap = group(arc, s * .533, 0, 0);
    cap.rotation.y = s * tau / 4;
    // A solid half-round end cap finishes at the lid seam, above the carrying ring.
    const end = new Outline().moveTo(-.261, 0);
    for (let i = 1; i <= 32; i++) end.lineTo(-.261 * Math.cos(i * Math.PI / 32), .261 * Math.sin(i * Math.PI / 32));
    carve(cap, m.walnut, end, .028);
    outline(cap, m.brass, end, .019, .008);
    flower(cap, 0, .101, .019, .082);
    for (const t of sides) bead(cap, m.gilt, t * .081, -.146, .036, .014);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 6 + .26;
      bead(cap, m.brass, .219 * Math.cos(a), .219 * Math.sin(a), .016, .011);
    }
    panel(cap, m.inlay, 0, -.05, .021, .477, .062);
    soft(cap, m.steel, 0, -.146, .021, .222, .066, .025, .012);
    hoop(cap, 0, -.195, .046, .081, .013);
    for (const x of [.326, .508]) {
      const iron = group(arc, s * x, 0, 0);
      cord(iron, m.steel, .025, Array.from({ length: 17 }, (_, i) =>
        [0, .269 * Math.sin(i * tau / 32), .269 * Math.cos(i * tau / 32)])).scale.x = 1.47;
      for (const t of sides) {
        cord(iron, m.brass, .0045, Array.from({ length: 19 }, (_, i) =>
          [t * .024, .288 * Math.sin(i * Math.PI / 18), .288 * Math.cos(i * Math.PI / 18)]));
        for (const u of sides) bar(iron, m.brass, .004, [u * .026, -.35, t * .289], [u * .026, -.003, t * .289]);
        soft(iron, m.steel, 0, -.178, t * .275, .074, .363, .027, .007);
        for (let i = 0; i < 3; i++) bead(iron, m.brass, 0, -.061 - i * .113, .29 * t, .012);
      }
      for (let k = 0; k < 7; k++) {
        const angle = (k + .5) * Math.PI / 7;
        bead(iron, m.gilt, 0, .294 * Math.sin(angle), .294 * Math.cos(angle), .009);
      }
    }
    flower(g, s * .204, .355, .279, .046, 6);
    for (const t of sides) bead(g, m.brass, s * .058, .412 + t * .084, .304, .009);
  }
  soft(g, m.walnut, 0, .458, 0, 1.1, .046, .576, .007);
  soft(g, m.bronze, 0, .413, .286, .153, .212, .033, .016);
  hoop(g, 0, .396, .308, .059, .008);
  disk(g, m.ebony, 0, .411, .306, .023);
  soft(g, m.ebony, 0, .379, .308, .016, .045, .008, .003);
  for (const s of sides) panel(g, m.inlay, .182 * s, .257, .278, .179, .078);
}

// Fired glass with a lead outline around each cut. Draw one sector at a time, in wheel coordinates.
let stained: LitMaterial | undefined;
/** the glass's picture's side (px) */
const GLASS = 384;
function roseGlass() {
  if (stained) return stained;
  // (drawn in a 768 square's units at half that, `GLASS` a side: 3 MB on the GPU at 768)
  const tile = canvasOf(GLASS), c = ctx2d(tile);
  c.scale(GLASS / 768, GLASS / 768);
  c.translate(384, 384);
  c.fillStyle = '#20151d';
  c.fillRect(-384, -384, 768, 768);
  c.lineWidth = 4;
  c.strokeStyle = '#191827';
  c.lineJoin = 'round';
  function fire(dark: string, light: string, y: number, r: number) {
    const dye = c.createRadialGradient(0, y, 0, 0, y, r);
    dye.addColorStop(0, light);
    dye.addColorStop(1, dark);
    c.fillStyle = dye;
    c.closePath();
    c.fill();
    c.stroke();
  }
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    for (const [near, far] of [[108, 197], [197, 276], [276, 344], [344, 392]]) {
      c.beginPath();
      c.arc(0, 0, near, tau * 5 / 24, tau * 7 / 24);
      c.arc(0, 0, far, tau * 7 / 24, tau * 5 / 24, true);
      fire('#101f52', near === 344 ? '#df703b' : '#348bc1', (near + far) / 2, 112);
    }
    c.save();
    c.rotate(tau / 24);
    c.beginPath();
    c.arc(0, 286, 48, 0, tau);
    fire('#195557', '#66ffcf', 291, 51);
    for (const k of [1, .63]) {
      c.beginPath();
      c.moveTo(0, 286 - k * 53);
      c.bezierCurveTo(67 * k, 286 + 13 * k, 0, 286 + 63 * k, 0, 286 + k * 35);
      c.bezierCurveTo(0, 286 + k * 63, -67 * k, 286 + 13 * k, 0, 286 - k * 53);
      fire('#98351d', '#ffed82', 288, 46 * k);
    }
    c.restore();
    for (const k of [1, .78, .49]) {
      c.beginPath();
      c.moveTo(0, 226 - k * 119);
      c.bezierCurveTo(65 * k, 226 - 38 * k, 65 * k, 226 + 55 * k, 0, 226 + k * 108);
      c.bezierCurveTo(-65 * k, 226 + 55 * k, -65 * k, 226 - 38 * k, 0, 226 - k * 119);
      if (k === .78) fire('#700933', '#ff6865', 223, 92);
      else fire('#994421', '#ffdd84', 242, 120 * k);
    }
    c.beginPath();
    c.moveTo(0, 203); c.lineTo(14, 232); c.lineTo(0, 261); c.lineTo(-14, 232);
    fire('#17396c', '#83dbff', 234, 29);
    c.beginPath();
    c.arc(0, 366, 14, 0, tau);
    fire('#4e0f27', '#fa7079', 365, 15);
    c.beginPath();
    c.moveTo(0, 23); c.quadraticCurveTo(38, 67, 0, 111); c.quadraticCurveTo(-38, 67, 0, 23);
    fire('#246677', '#fff6be', 68, 44);
  }
  const pixels = c.getImageData(0, 0, GLASS, GLASS);
  // (the ripple in the old 768's units, so it lies on the glass as it did)
  const unit = 768 / GLASS;
  for (let y = 0; y < GLASS; y++) for (let x = 0; x < GLASS; x++) {
    const u = x * unit, w = y * unit;
    const v = 1 + .09 * Math.cos(u * .35 + Math.sin(w * .27)) + .08 * Math.sin(.73 * w + Math.cos(u * .87));
    for (let k = 0; k < 3; k++) pixels.data[(y * GLASS + x) * 4 + k] *= v;
  }
  c.putImageData(pixels, 0, 0);
  const map = textureFromCanvas(tile, true);
  return stained = new LitMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: .57, roughness: .28 });
}

function roseLight(g: Node, m: Paint) {
  plinth(g, 1.176, .473);
  const wheel = group(g, 0, 1.215, 0);
  for (const side of sides) {
    const pane = disk(wheel, roseGlass(), 0, 0, side * .005, .534);
    if (side < 0) pane.rotation.y = Math.PI;
    for (const r of [.55, .58]) hoop(wheel, 0, 0, side * .042, r, .006);
  }
  for (const s of sides) {
    const post = group(g, s * .524, .106, 0);
    turned(post, m.walnut, 0, 0, 0, [[.073, 0], [.061, .144], [.036, .288], [.031, .659],
      [.068, .754], [.054, .801], [.035, 1.221], [.002, 1.37]]);
    for (const h of [.12, .719, .799]) rim(post, h, .063);
    for (const [h, r] of [[.158, .06], [.618, .035]]) rim(post, h, r, .006);
    const bracket = group(g, 0, 0, 0);
    bracket.rotation.y = s < 0 ? Math.PI : 0;
    cord(bracket, m.bronze, .018, [[.497, .129, 0], [.268, .239, 0], [.073, .515, 0], [.105, .602, 0]]);
    hoop(bracket, .302, .327, 0, .071, .011);
    bar(bracket, m.brass, .009, [.243, .294, 0], [.226, .278, 0]);
    bar(g, m.brass, .024, [s * .501, .196, 0], [s * .162, .656, 0]);
  }
  for (const r of [.157, .469, .563, .591]) {
    const ring = hoop(wheel, 0, 0, 0, r, r === .563 ? .046 : .015);
    if (r === .563) ring.material = m.walnut;
  }
  for (let i = 0; i < 12; i++) {
    const spoke = group(wheel, 0, 0, 0);
    spoke.rotation.z = i * tau / 12;
    const petal = new Outline().moveTo(0, .149).bezierCurveTo(.091, .262, .091, .392, 0, .466)
      .bezierCurveTo(-.091, .392, -.091, .262, 0, .149);
    outline(spoke, m.bronze, petal, .012, .009);
    flower(spoke, 0, .555, .047, .034, 6);
    bead(spoke, m.jade, 0, .555, .062, .012);
    const link = group(spoke, 0, 0, 0);
    link.rotation.z = tau / 24;
    hoop(link, 0, .395, .01, .069, .007);
  }
  flower(wheel, 0, 0, .016, .083, 12);
  bead(wheel, m.jade, 0, 0, .039, .028);
}

function vigil(g: Node, m: Paint) {
  const amber = new LitMaterial({ color: 0xffb452, emissive: 0xff8b28, emissiveIntensity: .52, roughness: .26 });
  turned(g, m.ebony, 0, 0, 0, [[0, 0], [.244, .013], [.251, .043], [.114, .112], [.068, .17],
    [.102, .231], [.045, .294], [.025, .809], [.074, .87], [.059, .966], [.024, 1.12], [.027, 1.31]]);
  for (const [r, y] of [[.25, .042], [.098, .23], [.073, .874], [.047, 1]]) rim(g, y, r);
  for (let i = 0; i < 9; i++) {
    const scroll = group(g, 0, 0, 0);
    scroll.rotation.y = i * tau / 9;
    cord(scroll, m.brass, .007, [[0, .049, .224], [0, .093, .137], [.027, .159, .08], [0, .229, .109]]);
    const drop = bead(scroll, m.jade, 0, .065, .181, .019);
    drop.scale.set(.76, .52, 2.06);
    drop.rotation.x = .47;
    bar(scroll, m.bronze, .004, [0, .296, .046], [0, .794, .027]);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * .127, y = 1.313 - Math.abs(i) * .092;
    const lamp = group(g, x, y, 0);
    if (i) {
      cord(g, m.bronze, .017, [[0, y - .44, 0], [x * .71, y - .271, 0], [x, y - .065, 0], [x, y, 0]]);
      const s = Math.sign(i);
      cord(lamp, m.brass, .008, [[0, -.034, 0], [-s * .097, -.106, 0], [-s * .109, -.189, 0],
        [-s * .05, -.215, 0], [-s * .034, -.17, 0], [-s * .058, -.153, 0]]);
      bead(lamp, m.jade, -s * .058, -.153, 0, .014);
      for (let j = 0; j < 3; j++) hoop(lamp, s * .043, -.021 - j * .026, 0, .016, .004).rotation.y = j % 2;
      const crystal = bead(lamp, m.glass, s * .043, -.119, 0, .019);
      crystal.scale.y = 1.96;
    }
    turned(lamp, m.brass, 0, 0, 0, [[.018, -.053], [.032, -.018], [.067, 0], [.066, .017], [.029, .047]]);
    turned(lamp, amber, 0, 0, 0, [[.024, .036], [.045, .078], [.048, .108], [.04, .168], [.017, .203]]);
    turned(lamp, m.brass, 0, 0, 0, [[.041, .178], [.049, .185], [.037, .192], [.016, .211], [.006, .227]]);
    rim(lamp, .072, .044, .005);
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
    const pot = vase(g, m.jade, .583 * s, 0, 0, .515);
    for (let j = 0; j < 10; j++) {
      const rib = group(pot, 0, 0, 0);
      rib.rotation.y = j * tau / 10;
      cord(rib, m.brass, .009, [[0, .132, .19], [.06, .305, .355], [0, .437, .381], [0, .57, .355]]);
      flower(rib, 0, .431, .383, .071, 5);
    }
    for (let i = 0; i < 12; i++) {
      // (each grows from the climbing stem below, not from between the posts)
      const k = 3 + 2 * i;
      const sprig = group(g, s * .583 + .052 * Math.sin(.67 * k), .473 + k * .036, .155 * Math.cos(.67 * k));
      sprig.rotation.y = i * 1.941;
      cord(sprig, m.leaf, .008, [[0, 0, 0], [.033, .038, .135], [.051, .102, .194]]);
      for (const t of sides) {
        const l = bead(sprig, t < 0 ? m.sage : m.leaf, .044 + t * .046, .085, .179, .036);
        l.scale.set(.85, .24, 2.01);
        l.rotation.set(-.5 + .35 * Math.sin(i), t * .89, .55);
      }
    }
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
    const n = 13 + i * 7 % 11, bend = .045 * Math.sin(5 * i);
    cord(spray, m.leaf, .005, [[0, 0, 0], [bend * .25, -.009 * n, .012], [bend, -.018 * n, 0]]);
    for (let k = 0; k < n; k++) {
      const f = k / n, a = k * 2.4, r = .053 - .037 * f;
      const bud = group(spray, bend * f * f, -.018 * k, .012 * Math.sin(Math.PI * f));
      bud.rotation.y = a;
      for (const t of sides) {
        const petal = part(bud, sphere(r, 7, 5), lilacs[Math.floor(f * 2.47 + (t > 0 ? .49 : 0))],
          t * .26 * r, 0, .67 * r);
        petal.scale.set(.46, .276, .783);
        petal.rotation.set(.58 + f * .63, t * .354, t * .32);
      }
    }
  }
}

export const guildPieces = { lancet, hart, thorn, coral, vesperBed, feast, octagon, braid, fold, lily,
  wardens, coffer, roseLight, vigil, bower };
