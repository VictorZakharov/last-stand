// The cavern's walls where they're cut away: their foot, round the floor's height, drawn as a ghost of the rock, so
// what stops him still shows from above (from play: "I should see obstacles too, otherwise why I cannot move there,
// they should be semi transparent"). Cut whole, the front's rock left the floor running on under it to a bare edge.
import { Attribute, DoubleSide, Geometry, LitMaterial, Mesh } from '../../engine/api/index.ts';
import { inLayers } from '../../core/inLayers';

/** the ghost's band of height (m about the floor: a body's height and a little over, where the rock stops him; its
 *  top cut level, as the roof's cut reads from above) and how much of the rock it shows */
export const WALL_GHOST = { from: -1.5, to: 3, opacity: 0.5 } as const;

/** how much of the portal's stone its ghost from above shows: as the hall of heroes' walls thin from above, the floor
 *  past and under the arch shows through it, and its stones still read as the way out */
export const ARCH_GHOST = { opacity: 0.55 } as const;

/** The rock's material as a ghost: blended, writing no depth (what stands past it shows through), both its sides
 *  drawn: a slice is cut as the eye stands outside it, where its faces turn away from the eye. */
export function ghostMaterial(rock: LitMaterial, opacity: number = WALL_GHOST.opacity, bothSides = true): LitMaterial {
  const ghost = inLayers(rock.clone());
  ghost.transparent = true;
  ghost.opacity = opacity;
  ghost.depthWrite = false;
  if (bothSides) ghost.side = DoubleSide;
  return ghost;
}

/** A vertex as every attribute's numbers, one list a name. */
type Corner = Map<string, number[]>;

/** The corner `t` of the way from `a` to `b`, every attribute eased alike. */
function between(a: Corner, b: Corner, t: number): Corner {
  const made: Corner = new Map();
  for (const [name, from] of a) {
    const to = b.get(name) ?? from;
    made.set(name, from.map((value, k) => value + (to[k] - value) * t));
  }
  return made;
}

/** The height of corner `c`. */
const heightOf = (c: Corner): number => (c.get('position') ?? [0, 0, 0])[1];

/** The polygon `corners` kept on one side of a level plane `y` (`below`: under it), its cut edges' corners on it. */
function clipLevel(corners: Corner[], y: number, below: boolean): Corner[] {
  const inside = (c: Corner): boolean => (below ? heightOf(c) <= y : heightOf(c) >= y);
  const kept: Corner[] = [];
  for (const [i, here] of corners.entries()) {
    const next = corners[(i + 1) % corners.length];
    if (inside(here)) kept.push(here);
    if (inside(here) !== inside(next)) {
      const t = (y - heightOf(here)) / (heightOf(next) - heightOf(here));
      kept.push(between(here, next, t));
    }
  }
  return kept;
}

/** The corner `v` of `laid`, read from every attribute. */
function cornerOf(laid: Geometry, v: number): Corner {
  const corner: Corner = new Map();
  for (const [name, attribute] of Object.entries(laid.attributes)) {
    const values: number[] = [];
    for (let k = 0; k < attribute.itemSize; k++) values.push(attribute.getComponent(v, k));
    corner.set(name, values);
  }
  return corner;
}

/** A slice's rock `rock` cut to the ghost's band: each triangle clipped to it, every attribute kept. */
export function wallFoot(rock: Geometry): Geometry {
  const laid = rock.toNonIndexed();
  const kept: Corner[] = [];
  for (let v = 0; v + 2 < laid.getAttribute('position').count; v += 3) {
    const triangle = [cornerOf(laid, v), cornerOf(laid, v + 1), cornerOf(laid, v + 2)];
    const clipped = clipLevel(clipLevel(triangle, WALL_GHOST.to, true), WALL_GHOST.from, false);
    // (a fan over what's left of it, wound as it was)
    for (let k = 1; k + 1 < clipped.length; k++) kept.push(clipped[0], clipped[k], clipped[k + 1]);
  }
  const foot = new Geometry();
  for (const [name, attribute] of Object.entries(laid.attributes)) {
    const size = attribute.itemSize;
    const values = new Float32Array(kept.length * size);
    for (const [at, corner] of kept.entries()) values.set(corner.get(name) ?? [], at * size);
    foot.setAttribute(name, new Attribute(values, size, false));
  }
  return foot;
}

/** A slice's ghost: its foot in the ghost's material, shown as built so the room's warm-up makes its pipeline (a
 *  hidden mesh compiles nothing), hidden by the room's cut till its slice is cut away. */
export function wallGhost(rock: Geometry, material: LitMaterial, name: string): Mesh {
  const ghost = new Mesh(wallFoot(rock), material);
  ghost.name = `${name} ghost`;
  ghost.castShadow = false;
  ghost.receiveShadow = false;
  return ghost;
}
