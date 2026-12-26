// The joiner's materials and small carved parts, shared between Odo's portraits and real furniture.
import { LitMaterial, Mesh, Node, Vec2, Vec3, type Geometry } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { marble, pbrMaterialMaps, wood } from '../../../core/textures';
import { box, drum } from '../../../world/rooms';
import { textile, artwork } from './joineryArt';

function materials() {
  const prints = new Map<string, LitMaterial>();
  function print(name: Parameters<typeof artwork>[0]) {
    if (!prints.has(name)) {
      prints.set(name, artwork(name));
      madePrints.add(name);
    }
    return prints.get(name)!;
  }
  const timber = (color: number) => new LitMaterial({ ...pbrMaterialMaps(wood(), [1, 1], .34), color, roughness: .59 });
  const cloth = (color: number) => new LitMaterial({ color, roughness: .93 });
  const weave = textile('velvet');
  const foliage = textile('leaf');
  return {
    oak: timber(0xffd69b), walnut: timber(0xb57d64), ebony: timber(0x745660),
    brass: new LitMaterial({ color: 0xbb8f55, metalness: .72, roughness: .58 }),
    leather: new LitMaterial({ map: textile('hide'), color: 0xa35731, roughness: .62 }),
    get brocade() { return print('brocade'); },
    get map() { return print('map'); },
    get silk() { return print('silk'); },
    get plate() { return print('plate'); },
    get inlay() { return print('inlay'); },
    get woven() { return print('woven'); },
    get chart() { return print('chart'); },
    get sail() { return print('sail'); },
    get enamel() { return print('enamel'); },
    get score() { return print('score'); },
    get letter() { return print('letter'); },
    polish: new LitMaterial({ color: 0xbcc0c8, metalness: .75, roughness: .45, envMapIntensity: 1.2 }),
    steel: new LitMaterial({ color: 0x7c91aa, metalness: .72, roughness: .42 }),
    pearl: new LitMaterial({ color: 0xccc9c2, roughness: .78 }),
    ivory: new LitMaterial({ color: 0xbca889, roughness: .76 }),
    slate: new LitMaterial({ color: 0x455067, metalness: .48, roughness: .41 }),
    pane: new LitMaterial({ color: 0x8ad6e5, transparent: true, opacity: .074, roughness: .32, depthWrite: false }),
    get clock() { return print('clock'); },
    get landscape() { return print('landscape'); },
    get compass() { return print('compass'); },
    get plaid() { return print('plaid'); },
    get porcelain() { return print('porcelain'); },
    glass: new LitMaterial({ map: textile('silver'), color: 0xc7e0f0, roughness: .21, metalness: .38 }),
    jade: new LitMaterial({ color: 0x23736b, roughness: .28 }), terra: cloth(0xb94e29),
    bronze: new LitMaterial({ color: 0x995125, metalness: .61, roughness: .54 }),
    gilt: new LitMaterial({ color: 0xdcb070, metalness: .61, roughness: .48 }),
    sage: new LitMaterial({ color: 0xb5cc69, map: foliage }), fruit: cloth(0xff881b), berry: cloth(0x9b193a),
    peacock: new LitMaterial({ color: 0x26787a, map: weave, roughness: .9 }),
    velvet: new LitMaterial({ name: 'Home fabric', map: weave, color: 0x9d213b, roughness: .87 }),
    marble: new LitMaterial({ ...pbrMaterialMaps(marble(33, 5), 1, .5), color: 0xfff2d7, roughness: .39 }),
    linen: cloth(0xf2d299), teal: cloth(0x206369), blue: cloth(0x273552), leaf: new LitMaterial({ color: 0x689451, map: foliage }),
    jewel: new LitMaterial({ color: 0x81eaff, emissive: 0x2287ba, emissiveIntensity: .6, roughness: .24, metalness: .25 }),
  };
}
export type Paint = ReturnType<typeof materials>;
let paints: Paint | undefined;
export const paint = () => paints ??= materials();

/** each of the kit's materials made so far, by its name in `paint()` (the prints as they're asked for) */
let names: Map<LitMaterial, keyof Paint> | undefined;
/** The name in `paint()` of the kit's material `m`, if it's one: the furniture's worker sends it by that, and the
 *  page uses its own (furniture/world/furniturePack.ts). Reads only what's made: a print never asked for isn't made by this. */
export function kitKeyOf(m: LitMaterial): keyof Paint | undefined {
  if (!paints) return undefined;
  const found = names?.get(m);
  if (found) return found;
  names = new Map();
  const kit = paints as unknown as Record<string, unknown>;
  for (const key of Object.keys(kit) as (keyof Paint)[]) {
    const own = Object.getOwnPropertyDescriptor(kit, key);
    // (a print's getter is read only once its print is made: its material is in `prints` then)
    if (own?.get && !madePrints.has(key)) continue;
    names.set(kit[key] as LitMaterial, key);
  }
  return names.get(m);
}
/** the prints made so far (their names in `paint()`) */
const madePrints = new Set<string>();
export const sides = [-1, 1];
export const tau = 2 * Math.PI;

export function part(g: Node, geometry: Geometry, mat: LitMaterial, x: number, y: number, z: number): Mesh {
  const m = new Mesh(geometry, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}

/** A box with its edges rounded by `r`, `cuts` faces to a rounding: 300 triangles at 2, 108 at 1 (a trim's, whose
 *  rounding of a few millimetres shows no difference). */
export function soft(g: Node, m: LitMaterial, x: number, y: number, z: number, w: number, h: number, d: number, r: number,
  cuts = 2) {
  const face = shapes.roundedBox(w, h, d, cuts, r);
  if (m === paint().velvet || m === paint().peacock) {
    // Match the damask repeat across cushion tops, slim welts and rolled arms.
    const uv = face.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const axis = Math.floor(3 * i / uv.count);
      uv.setXY(i, .5 + (uv.getX(i) - .5) * (axis === 0 ? d : w) / .63,
        .5 + (uv.getY(i) - .5) * (axis === 1 ? d : h) / .63);
    }
  }
  return part(g, face, m, x, y, z);
}

export function bead(g: Node, m: LitMaterial, x: number, y: number, z: number, r: number) {
  return part(g, shapes.sphere(r, 12, 8), m, x, y, z);
}

export function hoop(g: Node, x: number, y: number, z: number, r: number, tube = .009) {
  return part(g, shapes.torus(r, tube, 6, 32), paint().brass, x, y, z);
}

export function turned(g: Node, m: LitMaterial, x: number, y: number, z: number, profile: number[][]) {
  return part(g, shapes.lathe(profile.map(([r, h]) => new Vec2(r, h)), 20), m, x, y, z);
}

export function leg(g: Node, x: number, z: number, height: number) {
  const { walnut, brass } = paint();
  const post = turned(g, walnut, x, 0, z, [[.046, 0], [.051, .05], [.037, .12], [.027, .47],
  [.047, .58], [.053, .63], [.045, .7], [.034, .76], [.057, .89], [.057, 1]]);
  post.scale.y = height;
  for (let i = 0; i < 8; i++) {
    const ridge = group(g, x, 0, z);
    ridge.rotation.y = i * tau / 8;
    bar(ridge, paint().oak, .004, [0, .12 * height, .036], [0, .46 * height, .027]);
  }
  for (const h of [.05, .62, .91]) drum(g, .056, .056, .014, x, h * height, z, brass, 20);
}

export function orrery(g: Node, size: number, y: number): void {
  const m = paint(), dial = new Node();
  dial.position.y = y;
  dial.scale.setScalar(size);
  g.add(dial);
  turned(dial, m.brass, 0, 0, 0, [[.15, 0], [.15, .022], [.11, .032], [.055, .048], [.024, .105], [.032, .122], [0, .122]]);
  bead(dial, m.map, 0, .29, 0, .102);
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

export function bouquet(g: Node, m: Paint): void {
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

export function notes(g: Node, m: Paint): void {
  for (let i = 0; i < 3; i++) {
    const book = new Node();
    g.add(book);
    book.position.y = i * .061;
    book.rotation.y = .29 - i * .22;
    const cover = [m.leather, m.teal, m.blue][i];
    for (const y of [0, .054]) box(book, .334, .007, .235, 0, y, 0, cover);
    box(book, .316, .047, .214, 0, .007, 0, m.linen);
    soft(book, cover, 0, .03, .11, .331, .061, .021, .009);
    for (const s of sides) box(book, .012, .0622, .024, .132 * s, -.0006, .11, m.brass);
    box(book, .023, .013, .086, -.062, .012, -.129, m.velvet);
  }
}


export function group(g: Node, x: number, y: number, z: number) {
  const node = new Node();
  g.add(node);
  node.position.set(x, y, z);
  return node;
}

export function panel(g: Node, m: LitMaterial, x: number, y: number, z: number, w: number, h: number) {
  return part(g, shapes.plane(w, h), m, x, y, z);
}

export function disk(g: Node, m: LitMaterial, x: number, y: number, z: number, r: number) {
  return part(g, shapes.circle(r, 48), m, x, y, z);
}

export function cord(g: Node, m: LitMaterial, radius: number, points: number[][], closed = false) {
  const path = new shapes.CatmullRom3(points.map(p => new Vec3(p[0], p[1], p[2])), closed);
  return part(g, shapes.tube(path, Math.max(12, points.length * 3), radius, 6, closed), m, 0, 0, 0);
}

export function bar(g: Node, m: LitMaterial, r: number, a: number[], b: number[]) {
  const dir = new Vec3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const post = part(g, shapes.cylinder(r, r, dir.length(), 8), m,
    (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  post.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), dir.normalize());
  return post;
}

export function flower(g: Node, x: number, y: number, z: number, r: number, petals = 8) {
  const { gilt, bronze } = paint();
  for (let i = 0; i < petals; i++) {
    const a = tau * i / petals;
    const leaf = part(g, shapes.sphere(r, 8, 6), gilt, x + .56 * r * Math.sin(a), y + .56 * r * Math.cos(a), z);
    leaf.scale.set(.19, .51, .14);
    leaf.rotation.z = -a;
  }
  bead(g, bronze, x, y, z, r * .26);
}

export function rim(g: Node, y: number, radius: number, thickness = .009) {
  const ring = hoop(g, 0, y, 0, radius, thickness);
  ring.rotation.x = tau / 4;
  return ring;
}

export function plinth(g: Node, w: number, d: number, y = 0) {
  const { walnut, oak, brass } = paint();
  soft(g, walnut, 0, y + .032, 0, w, .064, d, .015);
  box(g, w - .036, .009, d - .036, 0, y + .064, 0, brass);
  soft(g, oak, 0, y + .089, 0, w - .055, .035, d - .055, .01);
}

export function drawer(g: Node, x: number, y: number, z: number, w: number, h: number) {
  const { walnut, oak, brass, gilt } = paint();
  soft(g, oak, x, y, z, w, h, .04, .009);
  soft(g, walnut, x, y, z + .022, w - .04, h - .035, .016, .007);
  for (const s of sides) {
    box(g, w - .066, .004, .004, x, y + s * (h / 2 - .032), z + .03, brass);
    bead(g, brass, x + s * (w / 2 - .035), y, z + .03, .008);
  }
  if (w > .32) {
    for (const s of sides) {
      const face = panel(g, paint().inlay, x + s * w * .245, y, z + .031, w * .283, h - .077);
      face.rotation.z = s < 0 ? Math.PI : 0;
    }
  }
  const handle = Math.min(.035, h * .2);
  hoop(g, x, y - .007, z + .061, handle, .006);
  bead(g, gilt, x, y + handle - .007, z + .045, .02);
}

export function vase(g: Node, m: LitMaterial, x: number, y: number, z: number, size: number) {
  const v = group(g, x, y, z);
  v.scale.setScalar(size);
  turned(v, m, 0, 0, 0, [[0, 0], [.27, 0], [.27, .08], [.18, .12], [.33, .24], [.38, .43], [.34, .61],
  [.17, .78], [.16, .91], [.22, .97], [.22, 1], [.17, 1], [.13, .83], [0, .71]]);
  for (const [r, h] of [[.27, .06], [.35, .28], [.345, .59], [.22, .98]]) rim(v, h, r, .018);
  return v;
}
