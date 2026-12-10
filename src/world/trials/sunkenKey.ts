// The Sunken Key Hollis gives for the ruins (round 23, Kenneth: "the model of the key needs improvement"; it was a
// ring, a box and two boxes in a flat unlit glow, a bright slab): an old ornate key as a smith forges one, 25 cm
// long, in worn bronze lit as metal is. Its bow a ring with a trefoil inside it round a boss and three knobs on its
// rim; its shaft turned, tapering from the bow to its tip, a collar at the bow, another along it and a third before
// the bit, a knob at its tip; its bit a plate cut in steps into five teeth of different depths. Faint runes glow cold
// in the trefoil's three lobes, both faces. Laid along +x from its bow (x 0) to its tip (`KEY_SIZE.long`), flat in the xy
// plane, its bit hanging under it (-y), as `lookWake` turns it: lying flat on his palm it's rolled a quarter turn
// about its shaft, and turned in the lock about it.
import { Geometry, LitMaterial, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { Outline } from '../../engine/api/shapes/path.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';

/** its sizes (m): its length, its bow's ring (its middle's reach and its tube's), where its shaft starts (inside the
 *  ring's tube, so they join), the trefoil's lobes (their reach from the bow's middle, their ring's and tube's), the
 *  bit's thickness and the teeth's depths under the shaft's middle */
export const KEY_SIZE = {
  long: 0.25, ring: 0.042, tube: 0.0085, shaftFrom: 0.08,
  lobe: { out: 0.0175, ring: 0.0125, tube: 0.0035 },
  bit: { from: 0.192, to: 0.242, thick: 0.0065, teeth: [0.04, 0.03, 0.045, 0.026, 0.037] },
} as const;

/** the shaft's turned profile (r, along the shaft from its start, m): a collar at the bow, a taper, a collar along it,
 *  one before the bit, a knob at its tip */
const SHAFT: readonly (readonly [number, number])[] = [
  [0, 0], [0.0105, 0], [0.012, 0.004], [0.012, 0.010], [0.0095, 0.013], [0.0085, 0.02],
  [0.0076, 0.064], [0.0104, 0.067], [0.0104, 0.073], [0.0074, 0.076],
  [0.007, 0.098], [0.0098, 0.1], [0.0098, 0.105], [0.0067, 0.108],
  [0.0064, 0.158], [0.0086, 0.161], [0.0076, 0.168], [0, 0.17],
];

/** The bit's outline (the xy plane): a plate under the shaft, its foot cut in steps into the teeth. */
function bitOutline(): Outline {
  const { from, to, teeth } = KEY_SIZE.bit, width = (to - from) / teeth.length;
  const outline = new Outline();
  outline.moveTo(from, 0.004);
  outline.lineTo(to, 0.004);
  for (let k = teeth.length - 1; k >= 0; k--) {
    const right = from + (k + 1) * width, left = from + k * width;
    outline.lineTo(right, -teeth[k]);
    outline.lineTo(left + width * 0.15, -teeth[k]);
  }
  outline.lineTo(from, -teeth[0] + 0.006);
  outline.lineTo(from, 0.004);
  return outline;
}

/** The key's metal: its bow, trefoil, boss and knobs, its shaft and its bit, merged. */
export function keyGeometry(): Geometry {
  const parts: Geometry[] = [];
  const ring = KEY_SIZE.ring, add = (part: Geometry): void => { parts.push(part.toNonIndexed()); };
  add(shapes.torus(ring, KEY_SIZE.tube, 8, 28).translate(ring, 0, 0));
  for (let k = 0; k < 3; k++) {
    // (the trefoil's lobes, one toward the shaft's far end left out: they open toward the bow's top and sides)
    const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
    const x = ring + Math.cos(a) * KEY_SIZE.lobe.out, y = Math.sin(a) * KEY_SIZE.lobe.out;
    add(shapes.torus(KEY_SIZE.lobe.ring, KEY_SIZE.lobe.tube, 6, 18).translate(x, y, 0));
    // (a knob on the ring's rim past each lobe)
    const rim = ring + KEY_SIZE.tube * 0.4;
    add(shapes.sphere(0.0062, 10, 8).translate(ring + Math.cos(a) * rim, Math.sin(a) * rim, 0));
  }
  add(shapes.sphere(0.0068, 10, 8).scale(1, 1, 0.7).translate(ring, 0, 0));
  const profile = SHAFT.map(([r, along]) => new Vec2(r, along));
  add(shapes.lathe(profile, 14).rotateZ(-Math.PI / 2).translate(KEY_SIZE.shaftFrom, 0, 0));
  const thick = KEY_SIZE.bit.thick;
  const bit = shapes.extrude(bitOutline(), {
    depth: thick, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0009, bevelSegments: 1, curveSegments: 1,
  });
  add(bit.translate(0, 0, -thick / 2));
  return mergeGeometries(parts);
}

/** The runes in the trefoil's lobes, both faces: a disc in each, to glow cold. */
export function keyRunes(): Geometry {
  const parts: Geometry[] = [];
  const face = KEY_SIZE.lobe.tube + 0.0006;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
    const x = KEY_SIZE.ring + Math.cos(a) * KEY_SIZE.lobe.out, y = Math.sin(a) * KEY_SIZE.lobe.out;
    parts.push(shapes.circle(KEY_SIZE.lobe.ring * 0.62, 14).translate(x, y, face).toNonIndexed());
    parts.push(shapes.circle(KEY_SIZE.lobe.ring * 0.62, 14).rotateY(Math.PI).translate(x, y, -face).toNonIndexed());
  }
  return mergeGeometries(parts);
}

/** Worn bronze, gold where it's handled: metal, a little rough, a faint warmth of its own so it never reads black in
 *  the ruins' night. */
export function keyMetal(): LitMaterial {
  return new LitMaterial({
    color: 0xb58d48, metalness: 0.82, roughness: 0.4, emissive: 0x2a1a08, emissiveIntensity: 1,
  });
}
