// The Moonstone Brooch (data/decor.ts): an oval silver brooch hung on a silver jewel tree. The tree grows as a
// silversmith raises one: a trunk swelling at its foot, forking into limbs that fork again into twigs, each bending as a
// branch does and tapering to a bud, small leaves along them, pearls hung on fine chains from the outer twigs; it stands
// on a turned walnut foot and a domed silver boss chased with leaves. The brooch: a moonstone
// cabochon held by eight claws in a bezel, a ring of seed pearls, a band of filigree scrolls, a rope border round its
// raised rim, its pin's hinge and catch showing at its sides, a pearl drop hung under it, and a loop over its top round
// the trunk.
// (a straight stick with four bent rods and a plain brooch on a plain foot read as "thin sticks", from Kenneth's
// review of #1076: "a finer silver tree with real branches and a detailed brooch")
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { fineMats, line, part, swept, turned } from '../decorKit';
import { rope, satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

type P3 = [number, number, number];

/** the foot: its radius and height; the trunk's radius at its foot and its length (m) */
const FOOT = { r: 0.056, high: 0.02 };
const TRUNK = { r: 0.0058, long: 0.12 };
/** how many times a limb forks before it ends in twigs */
const FORKS = 2;
/** the brooch: its plate's radius across (along x it's `long` times that), the moonstone's, its middle's height */
const PLATE = { r: 0.025, long: 1.3 };
const MOON = 0.012;
const PIN_AT = FOOT.high + 0.075;

/** What the tree's limbs leave where they end: a twig's tip, and whether a pearl hangs from it. */
interface Tip { at: Vec3; dir: Vec3 }

/** A limb from `from` along `dir`, `long` and `r` at its foot, bending as it goes, forking `forks` more times; the
 *  tips it ends in pushed to `tips`. */
function limb(g: Node, from: Vec3, dir: Vec3, long: number, r: number, forks: number, rng: () => number,
  tips: Tip[]): void {
  const silver = satinMetals().silver;
  const points: P3[] = [from.toArray() as P3];
  const radii = [r];
  const at = from.clone(), way = dir.clone();
  const steps = 4;
  for (let k = 1; k <= steps; k++) {
    // (each step bends a little, and a little up, as a branch reaches for the light)
    way.add(new Vec3((rng() - 0.5) * 0.35, 0.08, (rng() - 0.5) * 0.2)).normalize();
    at.addScaledVector(way, long / steps);
    points.push(at.toArray() as P3);
    radii.push(r * (1 - (k / steps) * 0.42));
  }
  swept(g, points, radii, silver, 8);
  const end = at.clone();
  if (forks <= 0) {
    part(g, shapes.sphere(1, 8, 6).scale(r * 0.9, r * 1.3, r * 0.9), silver, end.toArray() as P3);
    tips.push({ at: end, dir: way.clone() });
    return;
  }
  // (a leaf at the fork, then two or three limbs on, spread round the way it was going)
  leaf(g, end, way, rng);
  const count = forks === FORKS ? 3 : 2;
  for (let k = 0; k < count; k++) {
    const spread = (k / count) * Math.PI * 2 + rng() * 0.8;
    const side = new Vec3(Math.cos(spread), 0, Math.sin(spread) * 0.45);
    const next = way.clone().multiplyScalar(0.7).addScaledVector(side, 0.75).normalize();
    limb(g, end, next, long * (0.62 + rng() * 0.12), r * 0.6, forks - 1, rng, tips);
  }
}

/** A small silver leaf at `at` off a limb going `way`: a pointed oval, its midrib raised, on a short stalk. */
function leaf(g: Node, at: Vec3, way: Vec3, rng: () => number): void {
  const silver = satinMetals().silver;
  const out = new Vec3(rng() - 0.5, 0.2, rng() - 0.5).normalize().addScaledVector(way, 0.3).normalize();
  const middle = at.clone().addScaledVector(out, 0.007);
  const blade = new Node();
  blade.position.copy(middle);
  blade.lookAt(middle.clone().add(out));
  g.add(blade);
  part(blade, shapes.sphere(1, 10, 6).scale(0.0032, 0.0007, 0.0068), silver);
  part(blade, shapes.cylinder(0.0004, 0.0004, 0.012, 4).rotateX(Math.PI / 2), silver, [0, 0.0005, 0]);
}

/** The foot: turned walnut, a domed silver boss in its middle chased with a ring of leaves. */
function foot(g: Node, M: Mats): void {
  const silver = satinMetals().silver;
  part(g, turned([[0, 0], [FOOT.r, 0], [FOOT.r + 0.002, 0.004], [FOOT.r - 0.002, 0.009], [FOOT.r - 0.01, 0.012],
    [FOOT.r * 0.5, 0.014], [0, 0.014]], 40), M.panel);
  part(g, turned([[0, 0], [0.024, 0], [0.022, 0.003], [0.016, 0.006], [0.009, 0.008], [0, 0.0085]], 32), silver,
    [0, 0.0135, 0]);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    part(g, shapes.sphere(1, 8, 4).scale(0.0026, 0.0008, 0.0052), silver,
      [Math.sin(a) * 0.016, 0.0168, Math.cos(a) * 0.016], [-0.35, a, 0]);
  }
}

/** The brooch, in its own frame (its face along +y), hung from the trunk at `PIN_AT`. */
function brooch(g: Node): void {
  const F = fineMats();
  const silver = satinMetals().silver;
  part(g, shapes.torus(0.0058, 0.0013, 6, 16), silver, [0, PIN_AT + PLATE.r + 0.004, 0.0068]);
  const pin = new Node();
  pin.position.set(0, PIN_AT, 0.0068);
  pin.rotation.x = Math.PI / 2;
  g.add(pin);
  // (the plate: an oval with a raised moulded rim, the rope border laid round it)
  part(pin, turned([[0, 0], [PLATE.r, 0], [PLATE.r * 1.03, 0.0018], [PLATE.r, 0.0036], [PLATE.r * 0.92, 0.003],
    [PLATE.r * 0.88, 0.0026], [0, 0.0026]], 48).scale(PLATE.long, 1, 1), silver);
  part(pin, rope(PLATE.r * 1.02, 0.0026).scale(PLATE.long, 1, -1), silver, [0, 0.0036, 0]);
  // (the filigree: a ring of small scrolls between the rim and the pearls, each a wire curled on itself)
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const turn = new Node();
    turn.position.set(Math.sin(a) * PLATE.r * 0.82 * PLATE.long, 0.003, Math.cos(a) * PLATE.r * 0.82);
    turn.rotation.y = a;
    pin.add(turn);
    const curl: P3[] = [];
    for (let s = 0; s <= 7; s++) {
      const t = (s / 7) * Math.PI * 1.6;
      const r = 0.0034 * (1 - s / 10);
      curl.push([Math.cos(t) * r, 0, Math.sin(t) * r]);
    }
    swept(turn, curl, curl.map(() => 0.0006), silver, 4);
  }
  // (the seed pearls round the bezel, each in a little cup)
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const at: P3 = [Math.sin(a) * PLATE.r * 0.6 * PLATE.long, 0.0048, Math.cos(a) * PLATE.r * 0.6];
    part(pin, turned([[0, 0], [0.0028, 0], [0.003, 0.0014], [0, 0.0014]], 10), silver, [at[0], 0.0026, at[2]]);
    part(pin, shapes.sphere(0.0024, 10, 8), F.pearl, at);
  }
  // (the moonstone: an oval cabochon in a bezel, eight claws over its edge)
  const sx = PLATE.long * 0.9;
  part(pin, turned([[0, 0], [MOON * 1.1, 0], [MOON * 1.1, 0.003], [MOON * 1.02, 0.0042], [MOON * 0.96, 0.0026], [0, 0.0026]],
    40).scale(sx, 1, 1), silver, [0, 0.0026, 0]);
  part(pin, shapes.sphere(MOON, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(sx, 0.55, 1), F.moonstone, [0, 0.0052, 0]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.sin(a) * MOON * sx, z = Math.cos(a) * MOON;
    line(pin, [x * 1.08, 0.0042, z * 1.08], [x * 0.9, 0.0082, z * 0.9], 0.0007, silver, 4);
  }
  // (the pin behind: its hinge's knuckle at one side, its catch's hook at the other, each showing past the rim)
  const edge = PLATE.r * PLATE.long;
  part(pin, shapes.cylinder(0.0016, 0.0016, 0.004, 10), silver, [-edge * 0.86, -0.0016, 0]);
  part(pin, shapes.torus(0.0018, 0.0006, 4, 10, Math.PI * 1.4), silver, [edge * 0.86, -0.0016, 0], [Math.PI / 2, 0, 0]);
  line(pin, [-edge * 0.86, -0.0028, 0], [edge * 0.9, -0.0028, 0.0004], 0.00045, F.steel, 4);
  // (the pearl drop under it: a little cap and a long pearl on a loop)
  part(g, shapes.torus(0.0018, 0.0005, 4, 10), silver, [0, PIN_AT - PLATE.r - 0.0022, 0.0068]);
  part(g, turned([[0, 0], [0.0026, 0], [0.002, 0.002], [0, 0.0026]], 10).rotateX(Math.PI), silver,
    [0, PIN_AT - PLATE.r - 0.004, 0.0068]);
  part(g, shapes.sphere(1, 14, 10).scale(0.0042, 0.0062, 0.0042), F.pearl, [0, PIN_AT - PLATE.r - 0.0096, 0.0068]);
}

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  const silver = satinMetals().silver;
  const rng = mulberry(61);
  foot(g, M);
  // (the trunk: swelling at its foot, a little crooked, two low limbs off it and its crown of three)
  const trunkFoot = new Vec3(0, FOOT.high - 0.002, 0);
  const tips: Tip[] = [];
  const trunk: P3[] = [[0, trunkFoot.y, 0], [0.002, trunkFoot.y + 0.03, 0.001], [-0.002, trunkFoot.y + 0.07, -0.001],
    [0.001, trunkFoot.y + TRUNK.long, 0]];
  swept(g, trunk, [TRUNK.r * 1.5, TRUNK.r, TRUNK.r * 0.85, TRUNK.r * 0.7], silver, 10);
  const crown = new Vec3(...trunk[3]);
  limb(g, crown, new Vec3(0, 1, 0), 0.05, TRUNK.r * 0.62, FORKS, rng, tips);
  for (const side of [-1, 1]) {
    limb(g, new Vec3(...trunk[2]).setY(trunkFoot.y + 0.1), new Vec3(side, 0.7, side * 0.2).normalize(), 0.048,
      TRUNK.r * 0.5, FORKS - 1, rng, tips);
  }
  // (pearls hung on fine chains from the outer twigs that lean out most)
  const outer = [...tips].sort((a, b) => Math.abs(b.at.x) - Math.abs(a.at.x)).slice(0, 6);
  for (const tip of outer) {
    const drop = 0.012 + rng() * 0.012;
    line(g, tip.at.toArray() as P3, [tip.at.x, tip.at.y - drop, tip.at.z], 0.00035, silver, 3);
    part(g, shapes.sphere(1, 12, 10).scale(0.0042, 0.005, 0.0042), F.pearl, [tip.at.x, tip.at.y - drop - 0.0046, tip.at.z]);
  }
  brooch(g);
}
