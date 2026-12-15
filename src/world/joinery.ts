// Odo's commissions. The card and the delivered piece are built by the same maker, facing +z.
import { LitMaterial, Mesh, Node, Vec2, type Geometry } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, marble, pbrMaterialMaps, textureFromCanvas, wood } from '../core/textures';
import { CATALOGUE, designs, type Design } from '../data/joinery';
import { box, drum, type Build } from './rooms';
import { cabinet, movable } from './furniture';
import { chairSeat } from './seats';

// Raised twill at close range, with the warp threads catching the light on alternate rows.
function wovenVelvet() {
  const c = canvasOf(256);
  const pen = ctx2d(c);
  pen.fillStyle = '#e8e4e1';
  pen.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) {
    pen.fillStyle = i % 4 ? '#ffffff' : '#bbb5b3';
    for (let j = (i / 2) % 4; j < 256; j += 4) pen.fillRect(i, j, 1, 3);
  }
  return textureFromCanvas(c, true);
}

function materials() {
  const timber = (color: number) => new LitMaterial({ ...pbrMaterialMaps(wood(), [1, 1], .34), color, roughness: .59 });
  const cloth = (color: number) => new LitMaterial({ color, roughness: .93 });
  return {
    oak: timber(0xb07640), walnut: timber(0x583228), ebony: timber(0x302036),
    brass: new LitMaterial({ color: 0xe9b55a, metalness: .78, roughness: .32 }),
    leather: new LitMaterial({ color: 0x9a4a28, roughness: .62 }),
    velvet: new LitMaterial({ name: 'Home fabric', map: wovenVelvet(), color: 0x9d213b, roughness: .87 }),
    marble: new LitMaterial({ ...pbrMaterialMaps(marble(33, 5), 1, .5), color: 0xfff2d7, roughness: .39 }),
    linen: cloth(0xf2d299), teal: cloth(0x206369), blue: cloth(0x273552), leaf: cloth(0x497644),
    jewel: new LitMaterial({ color: 0x81eaff, emissive: 0x2287ba, emissiveIntensity: 1.5, roughness: .16, metalness: .25 }),
  };
}
type Paint = ReturnType<typeof materials>;
let paints: Paint | undefined;
const paint = () => paints ??= materials();
const sides = [-1, 1];
const tau = 2 * Math.PI;

function part(g: Node, geometry: Geometry, mat: LitMaterial, x: number, y: number, z: number): Mesh {
  const m = new Mesh(geometry, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}

function soft(g: Node, m: LitMaterial, x: number, y: number, z: number, w: number, h: number, d: number, r: number) {
  return part(g, shapes.roundedBox(w, h, d, 2, r), m, x, y, z);
}

function bead(g: Node, m: LitMaterial, x: number, y: number, z: number, r: number) {
  return part(g, shapes.sphere(r, 10, 6), m, x, y, z);
}

function hoop(g: Node, x: number, y: number, z: number, r: number, tube = .009) {
  return part(g, shapes.torus(r, tube, 6, 32), paint().brass, x, y, z);
}

function turned(g: Node, m: LitMaterial, x: number, y: number, z: number, profile: number[][]) {
  return part(g, shapes.lathe(profile.map(([r, h]) => new Vec2(r, h)), 20), m, x, y, z);
}

function leg(g: Node, x: number, z: number, height: number) {
  const { walnut, brass } = paint();
  const post = turned(g, walnut, x, 0, z, [[.046, 0], [.051, .05], [.037, .12], [.027, .47],
    [.047, .58], [.053, .63], [.045, .7], [.034, .76], [.057, .89], [.057, 1]]);
  post.scale.y = height;
  for (const h of [.05, .62, .91]) drum(g, .056, .056, .014, x, h * height, z, brass, 20);
}

function trestle(g: Node, m: Paint): void {
  for (const s of sides) {
    const x = s * .55;
    soft(g, m.walnut, x, .084, 0, .15, .092, .76, .025);
    for (const k of sides) box(g, .135, .047, .13, x, 0, .29 * k, m.oak);
    turned(g, m.oak, x, .11, 0, [[.12, 0], [.12, .05], [.08, .1], [.063, .21], [.095, .34],
      [.09, .39], [.067, .45], [.1, .51], [.095, .57]]);
    box(g, .14, .08, .74, x, .666, 0, m.walnut);
    box(g, .024, .13, .035, s * .671, .2, 0, m.walnut).rotation.z = s * .13;
    box(g, .101, .07, .84, s * .781, .744, 0, m.oak);
    for (const z of [-.32, -.15, .15, .32]) drum(g, .012, .012, .005, s * .78, .813, z, m.walnut);
  }
  box(g, 1.4, .082, .065, 0, .23, 0, m.oak);
  for (let i = -2; i <= 2; i++) box(g, 1.46, .07, .165, 0, .744, i * .168, m.oak, false);
  box(g, .46, .006, .854, 0, .814, 0, m.velvet);
  for (const s of sides) {
    // Embroidered eight-point stars at the ends leave the middle clear for a vase.
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      box(g, .018, .002, .06, .053 * Math.sin(a), .821, s * .305 + .053 * Math.cos(a), m.linen).rotation.y = a;
    }
    box(g, .042, .003, .042, 0, .821, s * .305, m.linen).rotation.y = Math.PI / 4;
  }
  for (const s of sides) {
    box(g, .46, .19, .01, 0, .63, s * .423, m.velvet);
    for (const t of sides) {
      box(g, .012, .003, .84, s * (.186 + t * .018), .82, 0, m.linen);
      box(g, .442, .009, .005, 0, .67 + t * .016, .43 * s, m.linen);
    }
    for (let i = -8; i <= 8; i++) drum(g, .004, .008, .045, i * .026, .59, s * .423, m.linen, 6);
  }
}

function wing(g: Node, m: Paint): void {
  soft(g, m.walnut, 0, .373, 0, .79, .105, .78, .026);
  for (const s of sides) {
    for (const t of sides) leg(g, .31 * s, .298 * t, .34);
    soft(g, m.velvet, s * .347, .889, -.25, .128, .82, .27, .06).rotation.x = -.096;
    soft(g, m.walnut, s * .355, .593, .244, .075, .37, .078, .023);
    soft(g, m.velvet, s * .35, .774, .048, .155, .155, .68, .074);
    hoop(g, s * .35, .774, .326, .052);
    for (let j = 0; j < 9; j++) bead(g, m.brass, s * .353, .47 + .033 * j, .289, .012);
  }
  soft(g, m.walnut, 0, .9, -.336, .75, 1.055, .105, .05).rotation.x = -.06;
  soft(g, m.velvet, 0, .955, -.254, .68, .878, .174, .085).rotation.x = -.06;
  // A lozenge of padded cloth between studs. Each slopes with the raked back rail.
  for (let j = 0; j < 4; j++) {
    const y = .75 + j * .14;
    for (let i = 0; i < 3; i++) {
      const pad = soft(g, m.velvet, (i - 1) * .144, y, -.173 - (y - .955) * .06, .104, .104, .043, .02);
      pad.rotation.set(-.06, 0, Math.PI / 4);
    }
  }
  for (let j = 0; j < 5; j++) {
    const y = .68 + j * .14;
    for (let i = 0; i < 4 - j % 2; i++) {
      const x = (i - 1.5 + .5 * (j % 2)) * .143;
      bead(g, m.brass, x, y, -.165 - (y - .955) * .06, .014);
    }
  }
  for (let j = -6; j <= 6; j++) bead(g, m.brass, .05 * j, .37, .393, .012);
  for (const s of sides) bead(g, m.brass, s * .322, 1.427, -.36, .038);
}

function orrery(g: Node, size: number, y: number): void {
  const m = paint(), dial = new Node();
  dial.position.y = y;
  dial.scale.setScalar(size);
  g.add(dial);
  turned(dial, m.brass, 0, 0, 0, [[.15, 0], [.15, .022], [.11, .032], [.055, .048], [.024, .105], [.032, .122]]);
  bead(dial, m.teal, 0, .29, 0, .102);
  for (let i = 0; i < 3; i++) {
    const r = .142 + .026 * i;
    const ring = hoop(dial, 0, .29, 0, r);
    ring.rotation.x = i * .74;
    ring.rotation.z = .56;
    bead(dial, i === 1 ? m.jewel : m.brass, i === 1 ? -r : r, .29, 0, .021);
  }
  drum(dial, .009, .009, .409, 0, .09, 0, m.brass);
  bead(dial, m.brass, 0, .51, 0, .023);
}

function atlas(g: Node, m: Paint): void {
  box(g, 1.15, 1.42, .042, 0, .08, -.21, m.walnut);
  for (const s of sides) {
    box(g, .081, 1.47, .445, s * .57, .06, 0, m.walnut);
    for (const t of sides) box(g, .009, 1.37, .01, s * .57 + .022 * t, .12, .223, m.brass);
    box(g, .516, .218, .415, s * .264, .115, 0, m.oak);
    box(g, .468, .17, .019, s * .264, .14, .214, m.walnut);
    hoop(g, s * .264, .218, .25, .041);
    bead(g, m.brass, s * .264, .26, .241, .021);
  }
  for (const y of [0, 1.48]) {
    box(g, 1.248, .063, .474, 0, y, 0, m.walnut);
    box(g, 1.264, .014, .49, 0, y + .063, 0, m.brass);
    soft(g, m.oak, 0, y + .092, 0, 1.312, .04, .522, .013);
  }
  const skins = [m.teal, m.leather, m.blue, m.velvet, m.walnut];
  for (let j = 0; j < 3; j++) {
    const y = .34 + j * .377;
    box(g, 1.09, .038, .45, 0, y, 0, m.oak);
    for (let i = 0; i < 12; i++) {
      const x = -.47 + .085 * i, h = .212 + (i * 5 + j * 3) % 7 * .015;
      const z = .023 + .009 * Math.sin(i + j);
      soft(g, skins[(i * 3 + j) % 5], x, y + .038 + h / 2, z, .081, h, .301, .011);
      for (const band of [.19, .78]) box(g, .069, .01, .007, x, y + .038 + band * h, z + .149, m.brass);
      if (i % 3) box(g, .045, .036, .008, x, y + .038 + .49 * h, z + .15, m.linen);
    }
  }
  orrery(g, .85, 1.592);
}

function lodge(g: Node, m: Paint): void {
  soft(g, m.walnut, 0, .28, 0, 1.105, .51, .59, .048);
  for (let i = -2; i <= 2; i++) box(g, 1.065, .087, .61, 0, .052 + (i + 2) * .093, 0, m.leather);
  soft(g, m.leather, 0, .55, 0, 1.122, .122, .627, .034);
  box(g, 1.115, .019, .627, 0, .49, 0, m.brass);
  for (const s of sides) {
    box(g, .083, .606, .637, .343 * s, .014, 0, m.walnut);
    for (const k of sides) {
      for (let i = 0; i < 5; i++) bead(g, m.brass, s * .341, .096 + .112 * i, .318 * k, .011);
      box(g, .078, .56, .076, s * .512, 0, .268 * k, m.brass);
    }
    const roll = drum(g, .126, .126, .04, s * .28, .715, -.056, m.leather, 24);
    roll.rotation.z = Math.PI / 2;
    const rim = hoop(g, s * .436, .735, -.056, .069, .012);
    rim.rotation.y = Math.PI / 2;
  }
  drum(g, .12, .12, .867, 0, .301, -.056, m.teal, 24).rotation.z = Math.PI / 2;
  for (let i = -4; i <= 4; i++) {
    const stripe = drum(g, .122, .122, .018, .09 * i, .726, -.056, i % 2 ? m.linen : m.blue, 24);
    stripe.rotation.z = Math.PI / 2;
  }
  soft(g, m.brass, 0, .466, .317, .14, .162, .026, .012);
  hoop(g, 0, .437, .345, .048);
  bead(g, m.walnut, 0, .486, .342, .02);
}

function beacon(g: Node, m: Paint): void {
  turned(g, m.ebony, 0, 0, 0, [[.25, 0], [.25, .048], [.22, .079], [.2, .122], [.086, .194],
    [.063, .302], [.05, .624], [.066, .75], [.12, .81], [.163, .852], [.185, .88], [.17, .91], [0, .914]]);
  for (const [y, r] of [[.052, .25], [.125, .199], [.3, .073], [.733, .078], [.885, .19]]) {
    drum(g, r, r, .023, 0, y, 0, m.brass, 24);
  }
  turned(g, m.jewel, 0, .926, 0, [[0, 0], [.112, .144], [.103, .363], [0, .498]]);
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4;
    const cage = hoop(g, 0, 1.167, 0, .255, .012);
    cage.scale.y = 1.23;
    cage.rotation.y = a * .5;
    bead(g, m.jewel, .255 * Math.cos(a), 1.17, .255 * Math.sin(a), .029);
  }
  hoop(g, 0, 1.17, 0, .263, .012).rotation.x = Math.PI / 2;
  bead(g, m.brass, 0, 1.485, 0, .046);
  turned(g, m.brass, 0, 1.512, 0, [[.034, 0], [.022, .032], [0, .121]]);
}

function consoleTable(g: Node, m: Paint): void {
  for (const s of sides) {
    for (const k of sides) leg(g, .576 * s, k * .192, .77);
    box(g, 1.255, .16, .056, 0, .666, s * .19, m.ebony);
    box(g, .062, .16, .4, s * .58, .666, 0, m.walnut);
    for (const z of sides) {
      // A raised panel on each side of the fan, edged in gold leaf.
      soft(g, m.walnut, s * .383, .737, z * .224, .392, .103, .02, .008);
      for (const t of sides) box(g, .36, .006, .007, .383 * s, .734 + t * .039, z * .238, m.brass);
    }
    for (const y of [.665, .8]) box(g, 1.26, .013, .012, 0, y, s * .221, m.brass);
    for (let i = -4; i <= 4; i++) {
      const a = i * .296;
      box(g, .016, .138, .017, Math.sin(a) * .145, .723 - Math.cos(a) * .131, .242 * s, m.brass).rotation.z = a;
    }
    hoop(g, 0, .726, s * .247, .085);
    bead(g, m.brass, 0, .726, s * .251, .068).scale.z = .36;
    for (let k = 0; k < 6; k++) {
      box(g, .034, .034, .012, s * (.224 + .06 * k), .722, .24, m.brass).rotation.z = Math.PI / 4;
    }
  }
  soft(g, m.walnut, 0, .839, 0, 1.31, .047, .49, .014);
  box(g, 1.351, .017, .532, 0, .862, 0, m.brass);
  soft(g, m.marble, 0, .909, 0, 1.41, .062, .59, .022);
  for (const s of sides) {
    box(g, 1.308, .002, .008, 0, .94, s * .25, m.brass);
    box(g, .008, .002, .502, s * .65, .94, 0, m.brass);
  }
}

function bouquet(g: Node, m: Paint): void {
  turned(g, m.teal, 0, 0, 0, [[.074, 0], [.063, .03], [.112, .093], [.11, .154],
    [.046, .202], [.044, .26], [.064, .275], [.048, .275], [.034, .205]]);
  for (const [r, y] of [[.062, .026], [.111, .128], [.06, .276]]) hoop(g, 0, y, 0, r, .005).rotation.x = Math.PI / 2;
  for (let i = 0; i < 9; i++) {
    const stem = new Node();
    g.add(stem);
    stem.position.y = .236;
    stem.rotation.order = 'YXZ';
    stem.rotation.y = i * 2.4;
    stem.rotation.x = i * .105;
    const h = .296 - .009 * i;
    drum(stem, .004, .005, h, 0, 0, 0, m.leaf, 6);
    bead(stem, m.leaf, 0, .121, .033, .028).scale.set(.73, .29, 1.81);
    for (let k = 0; k < 5; k++) {
      const a = k * tau / 5;
      bead(stem, i % 2 ? m.velvet : m.linen, .024 * Math.cos(a), h, .024 * Math.sin(a), .02);
    }
    bead(stem, m.brass, 0, h + .012, 0, .016);
  }
}

function notes(g: Node, m: Paint): void {
  for (let i = 0; i < 3; i++) {
    const book = new Node();
    g.add(book);
    book.position.y = i * .061;
    book.rotation.y = .29 - i * .22;
    const cover = [m.leather, m.teal, m.blue][i];
    for (const y of [0, .054]) box(book, .334, .007, .235, 0, y, 0, cover);
    box(book, .316, .047, .214, 0, .007, 0, m.linen);
    soft(book, cover, 0, .03, .11, .331, .061, .021, .009);
    for (const s of sides) box(book, .012, .061, .024, .132 * s, 0, .11, m.brass);
    box(book, .023, .013, .086, -.062, .012, -.129, m.velvet);
  }
}

const makers = { trestle, wing, atlas, lodge, beacon, marble: consoleTable };
function make(root: Node, id: Design) {
  const base = new Node();
  root.add(base);
  base.userData.mergeWithin = true;
  makers[id](base, paint());
  if (id === 'wing') return soft(root, paint().velvet, 0, .473, .046, .626, .137, .684, .065);
}

/** A fresh build, since the portrait discards its geometry. */
export function showroomPiece(id: Design): Node {
  const root = new Node();
  make(root, id);
  root.rotation.y = -.12;
  root.rotation.x = id === 'trestle' || id === 'marble' ? .39 : .17;
  // On the dark card a little bounced light keeps the carved feet and grain readable.
  const copies = new Map<LitMaterial, LitMaterial>();
  root.traverse(part => {
    if (!(part instanceof Mesh) || !(part.material instanceof LitMaterial)) return;
    const m = part.material;
    if (m.metalness > .5 || m === paint().jewel) return;
    let copy = copies.get(m);
    if (!copy) {
      copy = m.clone();
      copy.emissive.copy(m.color).multiplyScalar(.14);
      copies.set(m, copy);
    }
    part.material = copy;
  });
  return root;
}

export function* furnishOrders(b: Build): Generator<void> {
  for (const id of designs) {
    movable(b, 'home', id, root => {
      const cushion = make(root, id);
      if (cushion) {
        const circle = { x: 0, z: 0, r: .4, h: 1.42 };
        b.obstacles.push(circle);
        b.seats.push(chairSeat(circle, 0, .54, .18, [cushion], [{ root }]));
      } else cabinet(b, id);
      const y = CATALOGUE[id].top;
      if (y) for (const [index, build] of [notes, bouquet, (g: Node) => orrery(g, 1, 0)].entries()) {
        const top = new Node();
        root.add(top);
        top.userData.mergeWithin = true;
        top.userData.tabletop = index + 1;
        top.position.y = y;
        build(top, paint());
      }
      root.visible = false;
      root.userData.stored = true;
    });
    yield;
  }
}
