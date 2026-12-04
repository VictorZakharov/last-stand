// The Gem-set Crown (data/decor.ts): a small gold crown on a tasselled velvet cushion, made as a goldsmith makes one:
// a solid band with mouldings at its foot and lip and a lip turned in at its top, beaded borders, chased scrolls
// between eight stones set in bezels round it, pearls along its rim, four fleurs-de-lis and four lesser points rising
// from it, each with a ball finial and a pearl, and a crimson velvet cap inside with a gold button, on an ermine roll,
// all on a deep red cushion with gold piping and a tassel at each corner, on a low walnut tray. (From Kenneth's look at
// it in Odo's shop: "a thin glowing gold hoop with a few dark spikes", a ring of light, not a crown. Its gold is a
// worked gold of its own, rougher and less mirror-bright than the curios' polished one, so the band reads as metal and
// the bloom makes no halo of it; its points are wide enough to read from a few paces.)
import { LitMaterial, Mesh, Node, Quat, Vec3, Vec2, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, gemCut, part, ring, slab, turned } from '../decorKit';

type P3 = [number, number, number];
import type { Mats } from '../rooms';

/** the crown's band: its outer radius, height and the wall's thickness (m) */
const BAND = { r: 0.068, high: 0.036, wall: 0.006 };
/** the tray's height and the cushion's thickness over it (m) */
const TRAY = 0.012, PILLOW = 0.044;
/** the stones round the band, and the pearls along its rim */
const STONES = 8, RIM_PEARLS = 16;

/** The crown's own golds, made once: a worked gold, rougher and less bright in the room's reflections than the
 *  curios' polished one (at its 0.24 and 1.6 the band bloomed into a ring of light), and a darker one for the chasing,
 *  which reads as lines cut into it. */
let golds: { worked: LitMaterial; chased: LitMaterial } | null = null;
function crownGolds(): { worked: LitMaterial; chased: LitMaterial } {
  return (golds ??= {
    worked: new LitMaterial({ color: 0xd8a848, metalness: 1, roughness: 0.38, envMapIntensity: 0.9 }),
    chased: new LitMaterial({ color: 0x6a4818, metalness: 0.9, roughness: 0.55, envMapIntensity: 0.6 }),
  });
}

/** The band's profile, turned: a moulding at its foot, its face, a moulding at its lip, and inside a lip turned in
 *  under its top edge (the profile runs out along its foot, up its outside, in over its top and down its inside). */
function bandProfile(): [number, number][] {
  const { r, high, wall } = BAND;
  const inner = r - wall;
  return [
    [inner, 0], [r + 0.0005, 0], [r + 0.004, 0.002], [r + 0.004, 0.0075], [r + 0.001, 0.0095],
    [r + 0.001, high - 0.0095], [r + 0.004, high - 0.0075], [r + 0.004, high - 0.002], [r + 0.0005, high],
    [inner - 0.0035, high], [inner - 0.0035, high - 0.004], [inner, high - 0.0055], [inner, 0.0005],
  ];
}

/** A stone `r` across in a bezel at `at`, its table facing `normal`: a gold cup, a rim round the stone's girdle and
 *  four claws over it. */
function bezel(g: Node, r: number, at: Vec3, normal: Vec3, stone: Material, gold: Material): void {
  const out = normal.clone().normalize();
  const turn = new Quat().setFromUnitVectors(new Vec3(0, 1, 0), out);
  const placed = (geometry: Geometry, along: number, mat: Material): Mesh => {
    const mesh = new Mesh(geometry, mat);
    mesh.position.copy(at).addScaledVector(out, along);
    mesh.quaternion.copy(turn);
    g.add(mesh);
    return mesh;
  };
  placed(shapes.cylinder(r * 1.25, r * 1.05, r * 0.7, 12), r * 0.2, gold);
  placed(shapes.torus(r * 1.08, r * 0.16, 6, 16).rotateX(Math.PI / 2), r * 0.62, gold);
  placed(gemCut(r), r * 0.7, stone);
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) * Math.PI / 2;
    const claw = placed(shapes.sphere(r * 0.2, 6, 4), r * 0.95, gold);
    claw.position.add(new Vec3(Math.cos(a) * r * 0.9, 0, Math.sin(a) * r * 0.9).applyQuaternion(turn));
  }
}

/** the plate a point is cut from: its thickness, and the bevel ground round its edges (m) */
const PLATE = { thick: 0.0016, bevel: 0.0008 };

/** A flat plate of gold cut to the outline whose right half is `half` (x, y from its foot's middle, up the right side
 *  to its tip), mirrored for its left, extruded and bevelled round its edges, standing in `g`'s xy plane. */
function plate(g: Node, half: readonly (readonly [number, number])[], gold: Material): void {
  const right = half.map(([x, y]) => new Vec2(x, y));
  const left = [...half].reverse().filter(([x]) => x > 0).map(([x, y]) => new Vec2(-x, y));
  const outline = new shapes.Outline([...right, ...left]);
  const geometry = shapes.extrude(outline, { depth: PLATE.thick, bevelEnabled: true, bevelThickness: PLATE.bevel,
    bevelSize: PLATE.bevel, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -PLATE.thick / 2);
  part(g, geometry, gold, [0, 0, 0]);
}

/** a fleur-de-lis's right half (m): its foot, a waist under its collar, a side petal sweeping out and up to a tip
 *  curled out, and the middle petal swelling and drawn up to its point */
const FLEUR: readonly (readonly [number, number])[] = [
  [0, 0], [0.0065, 0], [0.0065, 0.005], [0.0038, 0.0085], [0.0058, 0.0115], [0.011, 0.0118], [0.0158, 0.0152],
  [0.0186, 0.0205], [0.0192, 0.0262], [0.0172, 0.0292], [0.0158, 0.0238], [0.0128, 0.0192], [0.0088, 0.0172],
  [0.0062, 0.0185], [0.0074, 0.0245], [0.0068, 0.0312], [0.0042, 0.0378], [0, 0.0438],
];
/** a lesser point's right half (m): a foot, sides swelling a little and drawn in to a pointed arch */
const LESSER: readonly (readonly [number, number])[] = [
  [0, 0], [0.0062, 0], [0.0062, 0.004], [0.0068, 0.011], [0.0055, 0.018], [0.003, 0.0235], [0, 0.0272],
];

/** A fleur-de-lis rising from the band's lip into `g` (its frame: y up, z out of the band): its plate, a collar
 *  binding its petals, a ball on each side petal's tip, and a ball finial and a pearl on its point. */
function fleur(g: Node, gold: Material, pearl: Material): void {
  plate(g, FLEUR, gold);
  const top = FLEUR[FLEUR.length - 1][1];
  slab(g, 0.0142, 0.0034, PLATE.thick + PLATE.bevel * 2 + 0.002, [0, 0.0094, 0], gold);
  for (const s of [-1, 1]) part(g, shapes.sphere(0.0021, 8, 6), gold, [s * 0.0176, 0.0298, 0]);
  part(g, shapes.sphere(0.0032, 10, 8), gold, [0, top + 0.0016, 0]);
  part(g, shapes.sphere(0.0042, 10, 8), pearl, [0, top + 0.0082, 0]);
}

/** A lesser point between the fleurs: a pointed arch of gold, its ball finial and a pearl. */
function lesserPoint(g: Node, gold: Material, pearl: Material): void {
  plate(g, LESSER, gold);
  const top = LESSER[LESSER.length - 1][1];
  part(g, shapes.sphere(0.0027, 10, 8), gold, [0, top + 0.0012, 0]);
  part(g, shapes.sphere(0.0034, 10, 8), pearl, [0, top + 0.0068, 0]);
}

/** A node at angle `a` round the crown, `r` out and `y` up, its z pointing out of the band. */
function roundAt(g: Node, a: number, r: number, y: number): Node {
  const at = new Node();
  at.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
  at.rotation.y = a;
  g.add(at);
  return at;
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const { worked: gold, chased } = crownGolds();
  // (the tray: a walnut slab with a brass edge, under a plump cushion with piping and four tassels)
  slab(g, 0.29, TRAY, 0.25, [0, 0, 0], F.walnut);
  // (its brass edge a hair under its top, showing round its side alone: level with it, the two tops flickered)
  slab(g, 0.294, 0.004, 0.254, [0, TRAY - 0.0055, 0], F.brass);
  part(g, shapes.box(0.25, PILLOW * 0.7, 0.21), F.velvetRed, [0, TRAY + PILLOW * 0.35, 0]);
  part(g, shapes.sphere(1, 20, 10).scale(0.125, PILLOW * 0.55, 0.105), F.velvetRed, [0, TRAY + PILLOW * 0.62, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 0.122, z = sz * 0.1;
    part(g, shapes.sphere(0.012, 8, 6), F.gold, [x, TRAY + PILLOW * 0.5, z]);
    part(g, shapes.cone(0.011, 0.034, 8), F.gold, [x + sx * 0.012, TRAY + 0.02, z + sz * 0.012], [sz * 0.5, 0, -sx * 0.5]);
    for (let k = 0; k < 4; k++) {
      part(g, shapes.cylinder(0.0014, 0.0014, 0.028, 4), F.gold,
        [x + sx * (0.016 + k * 0.003), TRAY + 0.0142, z + sz * (0.016 + (k % 2) * 0.003)]);
    }
  }
  const base = TRAY + PILLOW * 0.95;
  const { r: R, high: H } = BAND;
  // (the band: solid gold, its mouldings and its lip turned in)
  part(g, turned(bandProfile(), 48), gold, [0, base, 0]);
  // (an ermine roll round its foot: white fur, black tails dotted round it)
  ring(g, R + 0.0075, 0.0068, F.fur, [0, base + 0.0035], [0, 0], 48);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2, r = R + 0.014;
    part(g, shapes.cone(0.0022, 0.008, 5), F.ebony, [Math.sin(a) * r, base + 0.002, Math.cos(a) * r], [Math.PI, 0, 0]);
  }
  // (a beaded border along the lip's moulding)
  for (let k = 0; k < 48; k++) {
    const a = ((k + 0.5) / 48) * Math.PI * 2;
    part(g, shapes.sphere(0.0017, 6, 4), gold, [Math.sin(a) * (R + 0.0042), base + H - 0.0048, Math.cos(a) * (R + 0.0042)]);
  }
  // (the stones round the band's face in their bezels, rubies, sapphires and emeralds, and between each two a chased
  // scroll: two curls of the darker gold standing a hair proud of the face)
  const stones = [F.ruby, F.sapphire, F.ruby, F.emerald];
  for (let k = 0; k < STONES; k++) {
    const a = (k / STONES) * Math.PI * 2;
    const out = new Vec3(Math.sin(a), 0, Math.cos(a));
    bezel(g, 0.0072, out.clone().multiplyScalar(R + 0.001).setY(base + H / 2), out, stones[k % stones.length], gold);
    const between = roundAt(g, a + Math.PI / STONES, R + 0.0016, base + H / 2);
    for (const s of [-1, 1]) {
      const curl = shapes.torus(0.0042, 0.0007, 4, 12, Math.PI * 1.3);
      part(between, curl, chased, [s * 0.0045, 0, 0], [0, s > 0 ? 0 : Math.PI, s * 0.4]);
    }
    part(between, shapes.sphere(0.0013, 6, 4), chased, [0, 0, 0]);
  }
  // (pearls along the rim, sitting on its top between the points)
  for (let k = 0; k < RIM_PEARLS; k++) {
    const a = ((k + 0.5) / RIM_PEARLS) * Math.PI * 2 + Math.PI / RIM_PEARLS;
    part(g, shapes.sphere(0.0034, 10, 8), F.pearl, [Math.sin(a) * (R - 0.0012), base + H + 0.003, Math.cos(a) * (R - 0.0012)]);
  }
  // (the points: a fleur over every other stone, a lesser point over the rest, rising from the band's lip)
  for (let k = 0; k < STONES; k++) {
    const a = (k / STONES) * Math.PI * 2;
    const at = roundAt(g, a, R - BAND.wall / 2, base + H - 0.001);
    if (k % 2 === 0) fleur(at, gold, F.pearl);
    else lesserPoint(at, gold, F.pearl);
  }
  // (the cap of crimson velvet filling the band, rising in a low dome under the points, and its gold button)
  part(g, shapes.sphere((R - BAND.wall) * 0.98, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), F.velvetRed,
    [0, base + H - 0.008, 0]);
  const crest = base + H - 0.008 + (R - BAND.wall) * 0.98 * 0.62;
  part(g, shapes.sphere(0.0062, 12, 8), gold, [0, crest + 0.004, 0]);
  part(g, shapes.cylinder(0.0022, 0.0034, 0.008, 10), gold, [0, crest + 0.0125, 0]);
  part(g, shapes.sphere(0.0034, 10, 8), F.pearl, [0, crest + 0.019, 0]);
}
