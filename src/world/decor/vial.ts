// The Vial of Bog-Light (data/decor.ts; an artifact): a flask of the green ichor the Thornwood's bogs give up, blown as a
// glassblower blows one, its glass a wall of its own thickness inside and out (its inside lit through its outside), a
// round belly and a long neck with a folded lip. The ichor fills its belly to a meniscus, a few bubbles on it and motes
// of its light risen into the glass over it, glowing low so the glass round it reads. Stoppered with a cork under a cap
// of dark wax run down the neck in drips, a cord wound round under the lip and knotted, its ends hanging, a little
// paper tag on one. It sits in a brass stand as an instrument maker turns one: a stepped, beaded foot on a turned walnut
// round, three scrolled legs rising to a ring round its belly, a small cup under its foot.
// (a plain flask on three wires with a cork and a band, its ichor glowing so the bloom swallowed it, from Kenneth's
// review of #1076: "a finer glass vial with thickness and reflections, a stoppered neck with wax and cord, the green
// light inside without bloom swallowing it, on a detailed brass stand")
import { LitMaterial, Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { fbm, painted } from '../decorCarve';
import { fineMats, part, swept, turned } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

type P = [number, number];

/** the flask: its foot over the shelf, its belly's radius and the height of its widest, its neck's radius, its height,
 *  its glass's thickness in the belly and the neck (m) */
const VIAL = { foot: 0.034, r: 0.048, widest: 0.046, neck: 0.009, high: 0.19, wall: 0.0019, neckWall: 0.0013 };
/** the ichor's level over the flask's foot, and the air left between it and the glass (m) */
const LEVEL = 0.07;
const GAP = 0.0006;
/** the walnut round's radius and height; the brass foot's top */
const ROUND = { r: 0.064, high: 0.01 };
const BRASS_TOP = 0.02;

/** The flask's outside, from its foot's middle up to its lip: [radius, height]. */
function outside(): P[] {
  const { r, widest, neck, high } = VIAL;
  return [[0, 0], [r * 0.45, 0.0015], [r * 0.7, 0.0055], [r * 0.88, 0.017], [r, widest], [r * 0.93, 0.064], [r * 0.72, 0.086],
    [r * 0.42, 0.102], [neck * 1.25, 0.112], [neck * 1.04, 0.122], [neck, 0.135], [neck, high * 0.945], [neck * 1.12, high * 0.955],
    [neck * 1.5, high * 0.97], [neck * 1.5, high * 0.99], [neck * 1.3, high]];
}

/** The flask's whole glass: up its outside, over its lip, down its inside a wall's thickness in, closed at its foot. */
function glassProfile(): P[] {
  const { neck, high, wall, neckWall } = VIAL;
  const out = outside();
  const inside: P[] = [[neck - neckWall, high], [neck - neckWall, 0.135]];
  for (const [x, y] of out.slice(0, 10).reverse()) {
    if (x < neck * 1.3 && y > 0.11) continue;
    inside.push([Math.max(0, x - wall), y + (y < 0.02 ? wall : 0)]);
  }
  inside[inside.length - 1] = [0, wall];
  return [...out, ...inside];
}

/** The ichor: filling the inside to its level, a gap from the glass, its top a meniscus sunk a little in its middle. */
function ichorProfile(): P[] {
  const pts: P[] = [];
  for (const [x, y] of outside().slice(0, 7)) {
    const inner = Math.max(0, x - VIAL.wall - GAP);
    if (y <= LEVEL) pts.push([inner, y + (y < 0.02 ? VIAL.wall + GAP : 0)]);
  }
  pts[0] = [0, VIAL.wall + GAP];
  const atLevel = VIAL.r * 0.9 - VIAL.wall - GAP;
  pts.push([atLevel, LEVEL], [atLevel * 0.97, LEVEL + 0.0007], [atLevel * 0.6, LEVEL - 0.0004], [0, LEVEL - 0.0008]);
  return pts;
}

let own: { ichor: LitMaterial; mote: LitMaterial; wax: LitMaterial; cord: LitMaterial } | null = null;
/** its own: the ichor a deep bog green glowing low (as bright as the old, the bloom swallowed the flask), its motes a
 *  little brighter, a dark red sealing wax, a hemp cord */
const ownMats = (): NonNullable<typeof own> => (own ??= {
  ichor: new LitMaterial({ color: 0x2a8a3c, roughness: 0.12, metalness: 0.05, envMapIntensity: 1.2, emissive: 0x0b3c16 }),
  mote: new LitMaterial({ color: 0x9ae8a0, roughness: 0.3, emissive: 0x2a7034 }),
  wax: new LitMaterial({ color: 0x4a1210, roughness: 0.36, metalness: 0.02, envMapIntensity: 1.1 }),
  cord: new LitMaterial({ color: 0x8a7048, roughness: 0.95 }),
});

/** The stand: a walnut round, a stepped and beaded brass foot, three scrolled legs to a ring round the belly, a cup. */
function stand(g: Node, M: Mats): void {
  const brass = satinMetals().brass;
  part(g, turned([[0, 0], [ROUND.r, 0], [ROUND.r + 0.002, 0.003], [ROUND.r, 0.007], [ROUND.r - 0.004, ROUND.high],
    [0, ROUND.high]], 48), M.panel);
  part(g, turned([[0, ROUND.high], [0.05, ROUND.high], [0.051, 0.0125], [0.047, 0.0145], [0.044, 0.0155], [0.04, 0.017],
    [0.03, BRASS_TOP - 0.001], [0.012, BRASS_TOP], [0, BRASS_TOP]], 48), brass);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    part(g, shapes.sphere(0.0013, 8, 5), brass, [Math.sin(a) * 0.0455, 0.0153, Math.cos(a) * 0.0455]);
  }
  // (the cup under the flask's foot, on a stem)
  part(g, turned([[0.004, BRASS_TOP - 0.0005], [0.0045, BRASS_TOP + 0.004], [0.004, VIAL.foot - 0.008], [0.018, VIAL.foot - 0.003],
    [0.0215, VIAL.foot - 0.0005], [0.02, VIAL.foot], [0, VIAL.foot - 0.003]], 32), brass);
  // (three legs, each a scroll from a volute on the foot up and out to the ring, the ring round the belly)
  const holdAt = VIAL.foot + VIAL.widest;
  const ringR = VIAL.r + 0.0032;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    const at = (d: number, y: number): [number, number, number] => [Math.sin(a) * d, y, Math.cos(a) * d];
    swept(g, [at(0.04, 0.0185), at(0.048, 0.024), at(0.055, 0.034), at(0.058, 0.046), at(0.056, 0.064), at(ringR, holdAt)],
      [0.0024, 0.0022, 0.0021, 0.002, 0.0019, 0.0018], brass, 8);
    part(g, shapes.torus(0.0042, 0.0016, 6, 14, Math.PI * 1.4), brass, at(0.037, 0.0215), [0, a + Math.PI / 2, 0.6]);
    part(g, shapes.sphere(1, 10, 6).scale(0.0028, 0.0042, 0.0028), brass, at(0.0575, 0.04));
  }
  part(g, shapes.torus(ringR, 0.0022, 8, 64).rotateX(Math.PI / 2), brass, [0, holdAt, 0]);
  part(g, shapes.torus(ringR + 0.0002, 0.0011, 6, 64).rotateX(Math.PI / 2), brass, [0, holdAt + 0.0032, 0]);
}

/** The stopper: a cork in the neck, a cap of wax over it run down in drips, a cord wound under the lip and knotted,
 *  its ends hanging, a tag on one. */
function stopper(g: Node): void {
  const F = fineMats();
  const { wax, cord } = ownMats();
  const { neck, high, foot } = { ...VIAL, foot: VIAL.foot };
  const lip = foot + high;
  const cork = painted(shapes.cylinder(neck * 0.98, neck * 0.86, 0.022, 16, 4), (at) => {
    const pore = fbm(at.x * 2200, at.y * 2200, at.z * 2200);
    const k = 0.55 + 0.6 * pore;
    return [0.42 * k, 0.28 * k, 0.15 * k];
  });
  part(g, cork, F.paintedMatte, [0, lip + 0.002, 0]);
  part(g, turned([[0, -0.007], [neck * 1.5, -0.007], [neck * 1.62, -0.006], [neck * 1.72, 0], [neck * 1.68, 0.004], [neck * 1.5, 0.008],
    [neck * 1.1, 0.0115], [0, 0.012]], 24), wax, [0, lip + 0.006, 0]);
  const rng = mulberry(17);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rng() * 0.6;
    const long = 0.006 + rng() * 0.012;
    // (each run down the neck under the lip, pressed into the glass: alongside the lip they lay on its face)
    const d = neck + 0.0004;
    part(g, shapes.capsule(0.0015, long, 3, 8), wax, [Math.sin(a) * d, foot + high * 0.945 - long / 2, Math.cos(a) * d]);
  }
  // (the cord: four turns down the neck under the lip, a knot at its front, two ends hanging, a tag on the longer)
  for (let k = 0; k < 4; k++) {
    part(g, shapes.torus(neck + 0.0011, 0.0009, 6, 24).rotateX(Math.PI / 2), cord, [0, lip - 0.016 - k * 0.0019, 0]);
  }
  const knot: [number, number, number] = [0, lip - 0.019, neck + 0.0022];
  part(g, shapes.sphere(1, 10, 8).scale(0.0026, 0.0022, 0.0018), cord, knot);
  for (const [side, long] of [[-1, 0.026], [1, 0.016]] as const) {
    swept(g, [knot, [side * 0.004, knot[1] - long * 0.4, knot[2] + 0.004], [side * 0.006, knot[1] - long, knot[2] + 0.006]],
      [0.0009, 0.0008, 0.0007], cord, 6);
    part(g, shapes.cone(0.0012, 0.004, 6).rotateX(Math.PI), cord, [side * 0.006, knot[1] - long - 0.002, knot[2] + 0.006]);
  }
  part(g, shapes.roundedBox(0.012, 0.017, 0.0007, 1, 0.0008), F.parchment, [-0.006, knot[1] - 0.026 - 0.011, knot[2] + 0.0068],
    [0.1, 0.3, 0.12]);
}

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  const { ichor, mote } = ownMats();
  stand(g, M);
  // (the glass, its two walls one turned profile; the ichor inside it)
  part(g, shapes.lathe(glassProfile().map(([x, y]) => new Vec2(x, y)), 40), F.glass, [0, VIAL.foot, 0]);
  part(g, shapes.lathe(ichorProfile().map(([x, y]) => new Vec2(x, y)), 36), ichor, [0, VIAL.foot, 0]);
  // (bubbles on the meniscus, and motes of its light risen into the glass over it)
  const rng = mulberry(5);
  for (let k = 0; k < 7; k++) {
    const a = rng() * Math.PI * 2, d = rng() * 0.03;
    part(g, shapes.sphere(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.0018, 0.0012, 0.0018), ichor,
      [Math.sin(a) * d, VIAL.foot + LEVEL - 0.0008, Math.cos(a) * d]);
  }
  for (let k = 0; k < 9; k++) {
    const a = rng() * Math.PI * 2, d = rng() * 0.026, y = VIAL.foot + LEVEL + 0.004 + rng() * 0.022;
    part(g, shapes.sphere(0.0007 + rng() * 0.0007, 8, 6), mote, [Math.sin(a) * d, y, Math.cos(a) * d]);
  }
  stopper(g);
}
