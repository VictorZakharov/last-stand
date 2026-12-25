// The Sunscour's gate: two battered sandstone pylons under a lintel and a flared cornice, a sun disc over the way, its
// portal's amber membrane between them. The battleground's four (world/desert.ts) and the one standing in the village
// for now (world/places/desertPortal.ts) are one build.
import { Color, floats, Geometry, LitMaterial, Material, mergeGeometries, Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { limestone, pbrMaterialMaps } from '../core/textures';
import { valueNoise3 } from '../core/patterns';
import { boulderGeo, boxUVs, GATE_W, placeGate, portalMembrane, type GatePlace, type Portal, type RGB, type Updater } from './props';
import type { Wall } from './wall';

/** its portal's colours: the vortex's dark, its rim and its heart */
export const DESERT_GLOW: { a: RGB; b: RGB; core: RGB } = { a: [0.62, 0.2, 0.03], b: [1.0, 0.55, 0.1], core: [1.0, 0.86, 0.5] };
/** how far round the village's gate its drifted sand lies bare of grass (m) */
export const DESERT_GATE_BARE = 3.6;

/** a pylon's height, its half width and half depth at its foot and at its top (m) */
const PYLON = { high: 5.1, foot: [1.05, 1.1], top: [0.74, 0.8] };
/** the pylons' middles either side of the way (m) */
const PYLON_AT = GATE_W / 2 + 0.95;

/** The sandstone's beds up a rock (sRGB): each a colour of its own, the next one's edge wandering into it. */
const BEDS = [0xd9b184, 0xc98f5e, 0xe3c39a, 0xb8764a, 0xd3a173, 0xc08455].map((hex) => new Color(hex));
/** a bed's thickness (m) */
const BED = 0.55;

/** `g`'s vertices coloured by the sandstone's beds, as they lie at their heights (`scale`: how much taller it's drawn). */
export function bedded(g: Geometry, salt: number, scale = 1): Geometry {
  const p = g.attributes.position, colour = new Color(), out: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) * scale, z = p.getZ(i);
    const at = (y + (valueNoise3(x * 0.5, y * 0.5, z * 0.5, salt) - 0.5) * 0.9) / BED + 60 + salt;
    const k = Math.floor(at), f = at - k;
    colour.copy(BEDS[k % BEDS.length]).lerp(BEDS[(k + 1) % BEDS.length], Math.max(0, (f - 0.75) / 0.25));
    out.push(colour.r, colour.g, colour.b);
  }
  g.setAttribute('color', floats(out, 3));
  return g;
}

/** Weathered sandstone, a tile a metre on box-mapped faces: carved (one colour), or in its beds (`bedded` shapes). */
export function sandstoneMats(): { carved: LitMaterial; beds: LitMaterial } {
  // (the limestone's weathering, no moss on it as the rock's has)
  const maps = pbrMaterialMaps(limestone(11), 1, 1.4);
  return {
    carved: seeThrough(new LitMaterial({ ...maps, color: new Color().setRGB(1.05, 0.7, 0.41), roughness: 0.92 }), 'prop'),
    beds: seeThrough(new LitMaterial({ ...maps, color: new Color().setRGB(1.35, 1.25, 1.12), roughness: 0.95, vertexColors: true }), 'prop'),
  };
}

/** A block narrowing from its foot to its top (half sizes, m), box-mapped. */
export function battered(foot: readonly number[], top: readonly number[], high: number): Geometry {
  const g = shapes.box(2, high, 2).translate(0, high / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / high;
    p.setX(i, p.getX(i) * (foot[0] + (top[0] - foot[0]) * t));
    p.setZ(i, p.getZ(i) * (foot[1] + (top[1] - foot[1]) * t));
  }
  boxUVs(g);
  g.computeVertexNormals();
  return g;
}

/** A gate of the Sunscour's on the arena's edge at `angle` (`place`: stood there instead, the village's). */
export function buildDesertGate(scene: Node, wall: Wall, angle: number, mats: { carved: Material; beds: Material }, updaters: Updater[],
  place?: GatePlace): Portal {
  const g = new Node();
  const block = (w: number, h: number, d: number, y: number): Geometry => {
    const b = shapes.box(w, h, d).translate(0, y + h / 2, 0);
    boxUVs(b);
    return b;
  };
  const span = PYLON_AT * 2;
  const parts: Geometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(battered(PYLON.foot, PYLON.top, PYLON.high).translate(s * PYLON_AT, 0, 0));
    // (a plinth, and two raised bands round it)
    parts.push(battered([1.22, 1.27], [1.16, 1.21], 0.5).translate(s * PYLON_AT, 0, 0));
    for (const y of [1.9, 4.2]) {
      const t = y / PYLON.high, w = PYLON.foot[0] + (PYLON.top[0] - PYLON.foot[0]) * t, d = PYLON.foot[1] + (PYLON.top[1] - PYLON.foot[1]) * t;
      parts.push(block((w + 0.07) * 2, 0.22, (d + 0.07) * 2, y).translate(s * PYLON_AT, 0, 0));
    }
  }
  // the lintel over the way, and the cornice flaring out over it
  parts.push(block(span + 1.2, 0.75, 1.5, 4.4), battered([PYLON_AT + 0.72, 0.84], [PYLON_AT + 1.05, 1.18], 0.5).translate(0, 5.12, 0));
  parts.push(block(span + 2.1, 0.16, 2.36, 5.62));
  // the sun over the way: a disc and its ring, standing proud of the lintel's face
  parts.push(shapes.cylinder(0.3, 0.3, 0.16, 20).rotateX(Math.PI / 2).translate(0, 4.78, 0.78));
  parts.push(shapes.torus(0.46, 0.05, 6, 24).translate(0, 4.78, 0.77));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) parts.push(block(0.85 - k * 0.13, 0.055, 0.1, 4.6 + k * 0.12).translate(s * (1.05 - k * 0.05), 0, 0.76));
  }
  const stone = new Mesh(mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part))), mats.carved);
  stone.name = 'gate';
  stone.castShadow = stone.receiveShadow = true;
  // blocks fallen from it, and the rock it's cut from, at its feet
  const rocks: Geometry[] = [];
  for (const [x, z, r, seed] of [[-3.9, 0.2, 1.15, 3], [3.95, -0.1, 1.25, 4], [-4.3, 1.1, 0.55, 5], [4.35, 1.2, 0.5, 6]]) {
    rocks.push(boulderGeo(seed + Math.round(angle * 10), r).translate(x, r * 0.25, z));
  }
  const fallen = new Mesh(bedded(mergeGeometries(rocks), 2), mats.beds);
  fallen.name = 'gate rocks';
  fallen.castShadow = fallen.receiveShadow = true;
  g.add(stone, fallen);
  const { portal } = portalMembrane(g, angle, DESERT_GLOW, updaters, false, place);
  placeGate(g, angle, place);
  scene.add(g);
  wall.add(g, true);
  return portal;
}
