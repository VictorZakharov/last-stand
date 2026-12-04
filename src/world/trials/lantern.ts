// An old iron lantern as the chamber's keepers hung them (world/houses/trials.ts on the rim's posts, world/trials/tunnel.ts
// on brackets in the tunnel's rock): a square cage of iron on a base plate, four corner posts, a pyramid hood with a ring
// at its top to hang it by, its panes of horn glowing amber with the flame inside. From Kenneth's round 5: the warm
// lights were plain glowing boxes, "random orange lights in distance..?" with nothing holding them. Built in its own
// frame, its ring's top at 0 and hanging down from it, as two geometries: its iron and its glowing panes; a bracket to
// hang one from a wall, or an arm off a post, is `bracket`.
import { Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';

/** the lantern's sizes (m): its cage's width and height, the hood's height, the ring's radius, a post's and a bar's
 *  thickness */
export const LANTERN = { wide: 0.24, tall: 0.32, hood: 0.13, ring: 0.045, post: 0.022, bar: 0.012 };

/** `parts` as one flat-shaded geometry (each face its own: forged iron). */
function joined(parts: Geometry[]): Geometry {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
}

/** A lantern hanging from 0 (its ring's top): its iron and its panes. */
export function lantern(): { iron: Geometry; panes: Geometry } {
  const { wide, tall, hood, ring, post, bar } = LANTERN;
  const top = -ring * 2 - hood, foot = top - tall, half = wide / 2;
  const iron: Geometry[] = [];
  // (its ring, and the hood: a four-sided pyramid with a lip over the cage)
  iron.push(shapes.torus(ring, 0.008, 6, 10).translate(0, -ring, 0));
  iron.push(shapes.cylinder(0.02, half * 1.45, hood, 4).rotateY(Math.PI / 4).translate(0, top + hood / 2, 0));
  iron.push(shapes.box(wide * 1.08, 0.018, wide * 1.08).translate(0, top, 0));
  // (its corner posts and the bars across its panes, top, middle and foot)
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    iron.push(shapes.box(post, tall, post).translate(sx * half, foot + tall / 2, sz * half));
  }
  for (const y of [top - 0.02, foot + tall * 0.5, foot + 0.02]) {
    for (const turn of [0, Math.PI / 2]) {
      iron.push(shapes.box(wide, bar, bar).translate(0, y, half).rotateY(turn));
      iron.push(shapes.box(wide, bar, bar).translate(0, y, -half).rotateY(turn));
    }
  }
  // (its base plate and the short foot under it)
  iron.push(shapes.box(wide * 1.12, 0.03, wide * 1.12).translate(0, foot - 0.015, 0));
  iron.push(shapes.cylinder(wide * 0.3, wide * 0.4, 0.04, 8).translate(0, foot - 0.05, 0));
  // (its panes, a hair inside the posts, and the flame's brighter core is their middle: one glowing block)
  const panes = shapes.box(wide * 0.9, tall * 0.92, wide * 0.9).translate(0, foot + tall / 2, 0);
  return { iron: joined(iron), panes: joined([panes]) };
}

/** A wall bracket a lantern hangs from, out of a wall at 0 facing +z: a plate on the wall pinned to it, an arm out
 *  `reach` m with a scroll under it, a hook at its end (where the lantern's ring hangs, `reach` out and 0.02 under). */
export function bracket(reach: number): Geometry {
  const parts: Geometry[] = [];
  parts.push(shapes.box(0.14, 0.26, 0.025).translate(0, -0.06, 0.012));
  for (const y of [0.03, -0.15]) parts.push(shapes.cylinder(0.014, 0.014, 0.03, 6).rotateX(Math.PI / 2).translate(0, y, 0.03));
  parts.push(shapes.box(0.026, 0.026, reach).translate(0, 0, reach / 2));
  // (the brace under it, from the plate's foot up to the arm's middle)
  const brace = Math.hypot(reach * 0.55, 0.16);
  parts.push(shapes.box(0.02, 0.02, brace).rotateX(Math.atan2(0.16, reach * 0.55)).translate(0, -0.08, reach * 0.28));
  parts.push(shapes.torus(0.02, 0.006, 5, 8).rotateY(Math.PI / 2).translate(0, -0.02, reach - 0.01));
  return joined(parts);
}
